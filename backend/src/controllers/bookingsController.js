// src/controllers/bookingsController.js
const { query, transaction } = require('../config/database');
const { v4: uuidv4 }         = require('uuid');
const { success, created, paginated, NotFoundError, BadRequestError, ConflictError } = require('../utils/response');

function generateRef() {
  return 'BK' + Date.now().toString(36).toUpperCase().slice(-6) + Math.random().toString(36).slice(2,5).toUpperCase();
}

/**
 * GET /api/v1/bookings
 */
async function getBookings(req, res, next) {
  try {
    const { status, guest_id, room_id, from, to, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const where  = ['1=1'];
    const params = [];

    if (status)   { where.push('b.status = ?');           params.push(status); }
    if (guest_id) { where.push('b.guest_id = ?');          params.push(guest_id); }
    if (room_id)  { where.push('b.room_id = ?');           params.push(room_id); }
    if (from)     { where.push('b.checkin_date >= ?');      params.push(from); }
    if (to)       { where.push('b.checkout_date <= ?');     params.push(to); }

    const baseSQL = `
      FROM bookings b
      JOIN guests   g  ON b.guest_id = g.id
      JOIN rooms    r  ON b.room_id  = r.id
      JOIN room_types rt ON r.room_type_id = rt.id
      WHERE ${where.join(' AND ')}`;

    const [{ total }] = await query(`SELECT COUNT(*) AS total ${baseSQL}`, params);
    const bookings = await query(
      `SELECT b.id, b.booking_ref, b.status, b.booking_type,
              b.checkin_date, b.checkout_date, b.actual_checkin, b.actual_checkout,
              b.adults, b.children, b.nights, b.room_rate, b.total_room_amount,
              b.advance_paid, b.special_requests, b.created_at,
              g.id AS guest_id, g.name AS guest_name, g.phone AS guest_phone, g.tier,
              r.room_number, rt.name AS room_type
       ${baseSQL}
       ORDER BY b.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    return paginated(res, bookings, total, page, limit);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/bookings/today
 */
async function getTodayActivity(req, res, next) {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const [checkins, checkouts, inhouse] = await Promise.all([
      query(
        `SELECT b.booking_ref, g.name, r.room_number, rt.name AS room_type, b.checkin_date, b.status
         FROM bookings b JOIN guests g ON b.guest_id = g.id JOIN rooms r ON b.room_id = r.id JOIN room_types rt ON r.room_type_id = rt.id
         WHERE b.checkin_date = ? AND b.status IN ('confirmed','pending')`, [today]
      ),
      query(
        `SELECT b.booking_ref, g.name, r.room_number, b.checkout_date, b.total_room_amount
         FROM bookings b JOIN guests g ON b.guest_id = g.id JOIN rooms r ON b.room_id = r.id
         WHERE b.checkout_date = ? AND b.status = 'checked_in'`, [today]
      ),
      query(
        `SELECT COUNT(*) AS count FROM bookings WHERE status = 'checked_in'`
      ),
    ]);
    return success(res, { checkins, checkouts, inhouse_count: inhouse[0].count });
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/bookings/:id
 */
async function getBooking(req, res, next) {
  try {
    const [b] = await query(
      `SELECT b.*, g.name AS guest_name, g.phone AS guest_phone, g.email AS guest_email,
              g.id_type, g.id_number, g.tier, g.loyalty_points,
              r.room_number, rt.name AS room_type, rt.amenities
       FROM bookings b
       JOIN guests   g  ON b.guest_id = g.id
       JOIN rooms    r  ON b.room_id  = r.id
       JOIN room_types rt ON r.room_type_id = rt.id
       WHERE b.id = ?`,
      [req.params.id]
    );
    if (!b) throw new NotFoundError('Booking not found');

    const invoices = await query(
      'SELECT id, invoice_number, total_amount, paid_amount, status FROM invoices WHERE booking_id = ?',
      [b.id]
    );
    return success(res, { ...b, amenities: b.amenities ? JSON.parse(b.amenities) : [], invoices });
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/bookings
 */
async function createBooking(req, res, next) {
  try {
    const {
      guest_id, room_id, booking_type = 'walkin',
      checkin_date, checkout_date, adults = 1, children = 0,
      advance_paid = 0, special_requests,
    } = req.body;

    if (!guest_id || !room_id || !checkin_date || !checkout_date)
      throw new BadRequestError('guest_id, room_id, checkin_date, checkout_date required');

    if (checkin_date >= checkout_date)
      throw new BadRequestError('checkout_date must be after checkin_date');

    // Room availability check
    const [conflict] = await query(
      `SELECT id FROM bookings
       WHERE room_id = ? AND status NOT IN ('cancelled','checked_out','no_show')
         AND checkin_date < ? AND checkout_date > ?`,
      [room_id, checkout_date, checkin_date]
    );
    if (conflict) throw new ConflictError('Room is not available for selected dates');

    const [room] = await query(
      `SELECT r.id, r.room_number, r.current_rate, rt.base_rate
       FROM rooms r JOIN room_types rt ON r.room_type_id = rt.id WHERE r.id = ?`,
      [room_id]
    );
    if (!room) throw new NotFoundError('Room not found');

    const rate = room.current_rate || room.base_rate;
    const booking_ref = generateRef();

    const result = await transaction(async (conn) => {
      const [bResult] = await conn.execute(
        `INSERT INTO bookings
           (booking_ref, guest_id, room_id, booking_type, status,
            checkin_date, checkout_date, adults, children, room_rate, advance_paid, special_requests, created_by)
         VALUES (?,?,?,?,'confirmed',?,?,?,?,?,?,?,?)`,
        [booking_ref, guest_id, room_id, booking_type,
         checkin_date, checkout_date, adults, children, rate, advance_paid,
         special_requests || null, req.user.id]
      );

      // Reserve the room if it's a confirmed advance booking
      if (booking_type !== 'walkin') {
        await conn.execute("UPDATE rooms SET status = 'reserved' WHERE id = ?", [room_id]);
      }

      return bResult.insertId;
    });

    return created(res, { id: result, booking_ref, room_rate: rate }, 'Booking created');
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/bookings/:id/checkin
 */
async function checkIn(req, res, next) {
  try {
    const [b] = await query(
      'SELECT id, status, room_id, guest_id, booking_ref FROM bookings WHERE id = ?',
      [req.params.id]
    );
    if (!b) throw new NotFoundError('Booking not found');
    if (!['confirmed','pending'].includes(b.status))
      throw new BadRequestError(`Cannot check in a booking with status: ${b.status}`);

    await transaction(async (conn) => {
      await conn.execute(
        "UPDATE bookings SET status = 'checked_in', actual_checkin = NOW() WHERE id = ?",
        [b.id]
      );
      await conn.execute(
        "UPDATE rooms SET status = 'occupied' WHERE id = ?",
        [b.room_id]
      );
    });

    return success(res, { booking_ref: b.booking_ref }, 'Check-in successful');
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/bookings/:id/checkout
 */
async function checkOut(req, res, next) {
  try {
    const [b] = await query(
      `SELECT b.id, b.status, b.room_id, b.guest_id, b.booking_ref,
              b.total_room_amount, b.advance_paid
       FROM bookings b WHERE b.id = ?`,
      [req.params.id]
    );
    if (!b) throw new NotFoundError('Booking not found');
    if (b.status !== 'checked_in')
      throw new BadRequestError('Guest must be checked in first');

    // Aggregate all charges
    const [fnbTotal] = await query(
      `SELECT COALESCE(SUM(ki.unit_price * ki.quantity),0) AS total
       FROM kot_orders ko JOIN kot_items ki ON ko.id = ki.kot_id
       WHERE ko.booking_id = ? AND ko.status = 'served'`,
      [b.id]
    );
    const [laundryTotal] = await query(
      `SELECT COALESCE(SUM(amount),0) AS total FROM laundry_orders WHERE booking_id = ?`,
      [b.id]
    );

    const roomAmt    = parseFloat(b.total_room_amount)   || 0;
    const fnbAmt     = parseFloat(fnbTotal.total)         || 0;
    const laundryAmt = parseFloat(laundryTotal.total)     || 0;
    const subtotal   = roomAmt + fnbAmt + laundryAmt;
    const cgst       = +(subtotal * 0.06).toFixed(2);
    const sgst       = +(subtotal * 0.06).toFixed(2);
    const total      = +(subtotal + cgst + sgst).toFixed(2);
    const balance    = +(total - parseFloat(b.advance_paid)).toFixed(2);

    await transaction(async (conn) => {
      await conn.execute(
        "UPDATE bookings SET status = 'checked_out', actual_checkout = NOW() WHERE id = ?",
        [b.id]
      );
      await conn.execute(
        "UPDATE rooms SET status = 'cleaning' WHERE id = ?",
        [b.room_id]
      );

      // Create final invoice
      const invNumber = 'INV-' + new Date().getFullYear() + '-' + String(b.id).padStart(4, '0');
      const [invResult] = await conn.execute(
        `INSERT INTO invoices
           (invoice_number, invoice_type, booking_id, guest_id,
            subtotal, cgst_amount, sgst_amount, total_amount, paid_amount, status, created_by)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        [invNumber, 'combined', b.id, b.guest_id,
         subtotal, cgst, sgst, total, parseFloat(b.advance_paid),
         balance <= 0 ? 'paid' : 'partial', req.user.id]
      );

      // Line items
      const items = [
        ['Room Charges', 'room', b.nights || 1, roomAmt / (b.nights || 1), roomAmt],
        ['F&B Charges',  'food', 1, fnbAmt, fnbAmt],
        ['Laundry',      'laundry', 1, laundryAmt, laundryAmt],
        ['CGST (6%)',    'tax', 1, cgst, cgst],
        ['SGST (6%)',    'tax', 1, sgst, sgst],
      ].filter(i => i[4] > 0);

      for (const [desc, type, qty, price, total_] of items) {
        await conn.execute(
          'INSERT INTO invoice_items (invoice_id, description, item_type, quantity, unit_price, total) VALUES (?,?,?,?,?,?)',
          [invResult.insertId, desc, type, qty, price, total_]
        );
      }
    });

    return success(res, {
      booking_ref: b.booking_ref,
      room_amount: roomAmt, fnb_amount: fnbAmt,
      laundry_amount: laundryAmt, subtotal,
      cgst, sgst, total_amount: total,
      advance_paid: parseFloat(b.advance_paid),
      balance_due: balance,
    }, 'Check-out successful');
  } catch (err) { next(err); }
}

/**
 * PATCH /api/v1/bookings/:id/cancel
 */
async function cancelBooking(req, res, next) {
  try {
    const { reason } = req.body;
    const [b] = await query(
      'SELECT id, status, room_id FROM bookings WHERE id = ?', [req.params.id]
    );
    if (!b) throw new NotFoundError('Booking not found');
    if (['checked_out','cancelled'].includes(b.status))
      throw new BadRequestError(`Cannot cancel booking in status: ${b.status}`);

    await transaction(async (conn) => {
      await conn.execute(
        "UPDATE bookings SET status = 'cancelled' WHERE id = ?", [b.id]
      );
      await conn.execute(
        "UPDATE rooms SET status = 'available' WHERE id = ? AND status = 'reserved'",
        [b.room_id]
      );
    });

    return success(res, {}, 'Booking cancelled');
  } catch (err) { next(err); }
}

module.exports = {
  getBookings, getTodayActivity, getBooking,
  createBooking, checkIn, checkOut, cancelBooking,
};
