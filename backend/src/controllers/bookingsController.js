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
/**
 * Compute the live folio (running bill) for a booking.
 * F&B counts every non-cancelled KOT tied to the booking, so any food
 * a receptionist/waiter posts to the room shows up immediately.
 */
async function computeFolio(bookingId) {
  const [b] = await query(
    `SELECT b.id, b.status, b.room_id, b.guest_id, b.booking_ref, b.nights,
            b.total_room_amount, b.advance_paid,
            g.name AS guest_name, r.room_number
     FROM bookings b
     JOIN guests g ON b.guest_id = g.id
     JOIN rooms  r ON b.room_id  = r.id
     WHERE b.id = ?`,
    [bookingId]
  );
  if (!b) return null;

  const [fnbTotal] = await query(
    `SELECT COALESCE(SUM(ki.unit_price * ki.quantity),0) AS total
     FROM kot_orders ko JOIN kot_items ki ON ko.id = ki.kot_id
     WHERE ko.booking_id = ? AND ko.status <> 'cancelled'`,
    [bookingId]
  );
  const [laundryTotal] = await query(
    `SELECT COALESCE(SUM(amount),0) AS total FROM laundry_orders
     WHERE booking_id = ? AND status <> 'cancelled'`,
    [bookingId]
  );

  const roomAmt    = parseFloat(b.total_room_amount) || 0;
  const fnbAmt     = parseFloat(fnbTotal.total)      || 0;
  const laundryAmt = parseFloat(laundryTotal.total)  || 0;
  const advance    = parseFloat(b.advance_paid)      || 0;
  const subtotal   = +(roomAmt + fnbAmt + laundryAmt).toFixed(2);
  const cgst       = +(subtotal * 0.06).toFixed(2);
  const sgst       = +(subtotal * 0.06).toFixed(2);
  const total      = +(subtotal + cgst + sgst).toFixed(2);
  const balance    = +(total - advance).toFixed(2);

  return { booking: b, roomAmt, fnbAmt, laundryAmt, subtotal, cgst, sgst, total, advance, balance };
}

/**
 * GET /api/v1/bookings/:id/folio
 * Live bill breakdown — used for the checkout screen and pre-bill print.
 */
async function getFolio(req, res, next) {
  try {
    const f = await computeFolio(req.params.id);
    if (!f) throw new NotFoundError('Booking not found');
    return success(res, {
      booking_id:   f.booking.id,
      booking_ref:  f.booking.booking_ref,
      guest_name:   f.booking.guest_name,
      room_number:  f.booking.room_number,
      nights:       f.booking.nights,
      status:       f.booking.status,
      room_amount:  f.roomAmt,
      fnb_amount:   f.fnbAmt,
      laundry_amount: f.laundryAmt,
      subtotal:     f.subtotal,
      cgst: f.cgst, sgst: f.sgst,
      total_amount: f.total,
      advance_paid: f.advance,
      balance_due:  f.balance,
    });
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/bookings/:id/payment  { amount, payment_mode, transaction_ref?, notes? }
 * Collect an advance / partial payment DURING the stay. Bumps advance_paid
 * and logs the payment. Can be called any number of times before checkout.
 */
async function recordBookingPayment(req, res, next) {
  try {
    const { amount, payment_mode, transaction_ref, notes } = req.body;
    const amt = parseFloat(amount);
    if (!amt || amt <= 0)   throw new BadRequestError('A positive amount is required');
    if (!payment_mode)      throw new BadRequestError('payment_mode is required');

    const [b] = await query('SELECT id, status, advance_paid FROM bookings WHERE id = ?', [req.params.id]);
    if (!b) throw new NotFoundError('Booking not found');
    if (!['pending', 'confirmed', 'checked_in'].includes(b.status))
      throw new BadRequestError('Cannot collect payment for this booking');

    await transaction(async (conn) => {
      await conn.execute('UPDATE bookings SET advance_paid = advance_paid + ? WHERE id = ?', [amt, b.id]);
      await conn.execute(
        `INSERT INTO payments (invoice_id, booking_id, amount, payment_mode, transaction_ref, received_by, notes)
         VALUES (NULL,?,?,?,?,?,?)`,
        [b.id, amt, payment_mode, transaction_ref || null, req.user.id, notes || null]
      );
    });

    const newPaid = +(parseFloat(b.advance_paid) + amt).toFixed(2);
    return success(res, { advance_paid: newPaid }, 'Payment recorded');
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/bookings/:id/checkout  { settle_amount?, payment_mode? }
 * Guest can ONLY be checked out once the full bill is settled. Any remaining
 * balance can be collected in the same call via settle_amount. Generates the
 * final paid invoice and returns invoice_id (for the printable bill).
 */
async function checkOut(req, res, next) {
  try {
    const f = await computeFolio(req.params.id);
    if (!f) throw new NotFoundError('Booking not found');
    if (f.booking.status !== 'checked_in')
      throw new BadRequestError('Guest must be checked in first');

    const settle = parseFloat(req.body.settle_amount) || 0;
    const mode   = req.body.payment_mode;
    if (settle > 0 && !mode) throw new BadRequestError('payment_mode required to collect payment');

    const paidAfter = +(f.advance + settle).toFixed(2);
    if (paidAfter + 0.01 < f.total) {
      const stillDue = +(f.total - paidAfter).toFixed(2);
      throw new BadRequestError(
        `Outstanding balance ₹${stillDue.toFixed(2)}. Collect full payment before checkout.`
      );
    }

    const b = f.booking;
    let invoiceId;
    await transaction(async (conn) => {
      if (settle > 0) {
        await conn.execute('UPDATE bookings SET advance_paid = advance_paid + ? WHERE id = ?', [settle, b.id]);
      }
      await conn.execute(
        "UPDATE bookings SET status = 'checked_out', actual_checkout = NOW() WHERE id = ?", [b.id]);
      await conn.execute(
        "UPDATE rooms SET status = 'cleaning' WHERE id = ?", [b.room_id]);

      const invNumber = 'INV-' + new Date().getFullYear() + '-' + String(b.id).padStart(4, '0');
      const [invResult] = await conn.execute(
        `INSERT INTO invoices
           (invoice_number, invoice_type, booking_id, guest_id,
            subtotal, cgst_amount, sgst_amount, total_amount, paid_amount, status, created_by)
         VALUES (?,?,?,?,?,?,?,?,?,'paid',?)`,
        [invNumber, 'combined', b.id, b.guest_id,
         f.subtotal, f.cgst, f.sgst, f.total, f.total, req.user.id]
      );
      invoiceId = invResult.insertId;

      // Fetch each dish ordered to the room so the bill is fully itemised
      const foodLines = await query(
        `SELECT mi.name AS name, SUM(ki.quantity) AS qty, ki.unit_price AS price,
                SUM(ki.quantity * ki.unit_price) AS total
         FROM kot_orders ko
         JOIN kot_items ki ON ko.id = ki.kot_id
         JOIN menu_items mi ON ki.menu_item_id = mi.id
         WHERE ko.booking_id = ? AND ko.status <> 'cancelled'
         GROUP BY ki.menu_item_id, ki.unit_price, mi.name
         ORDER BY mi.name`,
        [b.id]
      );

      const items = [
        ['Room Charges (' + (b.nights || 1) + ' night' + ((b.nights || 1) > 1 ? 's' : '') + ')', 'room', b.nights || 1, f.roomAmt / (b.nights || 1), f.roomAmt],
      ];
      // One line per dish
      for (const fl of foodLines) {
        items.push([fl.name, 'food', Number(fl.qty), parseFloat(fl.price), parseFloat(fl.total)]);
      }
      items.push(
        ['Laundry',   'laundry', 1, f.laundryAmt, f.laundryAmt],
        ['CGST (6%)', 'tax', 1, f.cgst, f.cgst],
        ['SGST (6%)', 'tax', 1, f.sgst, f.sgst],
      );
      for (const [desc, type, qty, price, tot] of items.filter(i => Number(i[4]) > 0)) {
        await conn.execute(
          'INSERT INTO invoice_items (invoice_id, description, item_type, quantity, unit_price, total) VALUES (?,?,?,?,?,?)',
          [invoiceId, desc, type, qty, price, tot]
        );
      }

      // Record the final settlement payment and link earlier advance payments
      if (settle > 0) {
        await conn.execute(
          `INSERT INTO payments (invoice_id, booking_id, amount, payment_mode, received_by, notes)
           VALUES (?,?,?,?,?,?)`,
          [invoiceId, b.id, settle, mode, req.user.id, 'Checkout settlement']
        );
      }
      await conn.execute(
        'UPDATE payments SET invoice_id = ? WHERE booking_id = ? AND invoice_id IS NULL', [invoiceId, b.id]);
    });

    return success(res, {
      booking_ref: b.booking_ref,
      invoice_id: invoiceId,
      room_amount: f.roomAmt, fnb_amount: f.fnbAmt, laundry_amount: f.laundryAmt,
      subtotal: f.subtotal, cgst: f.cgst, sgst: f.sgst,
      total_amount: f.total, advance_paid: paidAfter, balance_due: 0,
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
  getFolio, recordBookingPayment,
};
