// src/controllers/guestsController.js
const { query }   = require('../config/database');
const { success, created, paginated, NotFoundError, BadRequestError } = require('../utils/response');

async function getGuests(req, res, next) {
  try {
    const { search, tier, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const where  = ['1=1'];
    const params = [];
    if (tier)   { where.push('tier = ?');          params.push(tier); }
    if (search) { where.push('(name LIKE ? OR phone LIKE ? OR email LIKE ?)');
                  params.push(`%${search}%`, `%${search}%`, `%${search}%`); }

    const baseSQL = `FROM guests WHERE ${where.join(' AND ')}`;
    const [{ total }] = await query(`SELECT COUNT(*) AS total ${baseSQL}`, params);
    const guests = await query(
      `SELECT g.*,
              COUNT(b.id) AS total_bookings,
              COALESCE(SUM(b.total_room_amount),0) AS total_spent
       ${baseSQL}
       LEFT JOIN bookings b ON b.guest_id = g.id AND b.status IN ('checked_in','checked_out')
       GROUP BY g.id ORDER BY g.created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    return paginated(res, guests, total, page, limit);
  } catch (err) { next(err); }
}

async function getGuest(req, res, next) {
  try {
    const [g] = await query('SELECT * FROM guests WHERE id = ?', [req.params.id]);
    if (!g) throw new NotFoundError('Guest not found');
    const bookings = await query(
      `SELECT b.id, b.booking_ref, r.room_number, rt.name AS room_type,
              b.checkin_date, b.checkout_date, b.nights, b.total_room_amount, b.status
       FROM bookings b JOIN rooms r ON b.room_id = r.id JOIN room_types rt ON r.room_type_id = rt.id
       WHERE b.guest_id = ? ORDER BY b.created_at DESC`,
      [g.id]
    );
    return success(res, { ...g, booking_history: bookings });
  } catch (err) { next(err); }
}

async function createGuest(req, res, next) {
  try {
    const { name, phone, email, address, city, country, nationality, id_type, id_number, date_of_birth, gender } = req.body;
    if (!name || !phone) throw new BadRequestError('name and phone required');
    const [ex] = await query('SELECT id FROM guests WHERE phone = ?', [phone]);
    if (ex) throw new BadRequestError('Guest with this phone already exists');
    const result = await query(
      `INSERT INTO guests (name,phone,email,address,city,country,nationality,id_type,id_number,date_of_birth,gender)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [name, phone, email||null, address||null, city||null, country||'India', nationality||null,
       id_type||null, id_number||null, date_of_birth||null, gender||null]
    );
    return created(res, { id: result.insertId }, 'Guest created');
  } catch (err) { next(err); }
}

async function updateGuest(req, res, next) {
  try {
    const { name, email, address, city, nationality, id_type, id_number } = req.body;
    const [g] = await query('SELECT id FROM guests WHERE id = ?', [req.params.id]);
    if (!g) throw new NotFoundError('Guest not found');
    await query(
      `UPDATE guests SET name=COALESCE(?,name), email=COALESCE(?,email),
       address=COALESCE(?,address), city=COALESCE(?,city),
       nationality=COALESCE(?,nationality), id_type=COALESCE(?,id_type), id_number=COALESCE(?,id_number)
       WHERE id=?`,
      [name, email, address, city, nationality, id_type, id_number, req.params.id]
    );
    return success(res, {}, 'Guest updated');
  } catch (err) { next(err); }
}

module.exports = { getGuests, getGuest, createGuest, updateGuest };
