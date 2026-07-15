// src/controllers/roomsController.js
const { query, transaction } = require('../config/database');
const { saveDataUrl } = require('../utils/upload');
const { success, created, paginated, NotFoundError, BadRequestError } = require('../utils/response');

/**
 * GET /api/v1/rooms
 */
async function getRooms(req, res, next) {
  try {
    const { floor, status, type, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const where  = ['r.is_active = 1'];
    const params = [];

    if (floor)  { where.push('r.floor = ?');          params.push(floor); }
    if (status) { where.push('r.status = ?');          params.push(status); }
    if (type)   { where.push('rt.name LIKE ?');        params.push(`%${type}%`); }

    const baseSQL = `
      FROM rooms r
      JOIN room_types rt ON r.room_type_id = rt.id
      LEFT JOIN bookings b ON b.room_id = r.id AND b.status = 'checked_in'
      LEFT JOIN guests   g ON g.id = b.guest_id
      WHERE ${where.join(' AND ')}`;

    const [{ total }] = await query(`SELECT COUNT(*) AS total ${baseSQL}`, params);
    const rows = await query(
      `SELECT r.id, r.room_number, r.floor, r.status, r.current_rate,
              rt.id AS type_id, rt.name AS type_name, rt.base_rate, rt.max_adults,
              rt.amenities,
              g.id AS guest_id, g.name AS guest_name, g.phone AS guest_phone,
              b.id AS booking_id, b.booking_ref, b.checkin_date, b.checkout_date
       ${baseSQL}
       ORDER BY r.floor, r.room_number
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    const rooms = rows.map(r => ({
      ...r,
      amenities: r.amenities ? JSON.parse(r.amenities) : [],
      current_guest: r.guest_id ? {
        id: r.guest_id, name: r.guest_name, phone: r.guest_phone,
        booking_id: r.booking_id, booking_ref: r.booking_ref,
        checkin_date: r.checkin_date, checkout_date: r.checkout_date,
      } : null,
    }));

    return paginated(res, rooms, total, page, limit);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/rooms/availability
 */
async function checkAvailability(req, res, next) {
  try {
    const { checkin, checkout, type_id } = req.query;
    if (!checkin || !checkout) throw new BadRequestError('checkin and checkout dates required');

    const where  = ["r.status NOT IN ('maintenance','out_of_service')", 'r.is_active = 1'];
    const params = [checkin, checkout];
    if (type_id) { where.push('r.room_type_id = ?'); params.push(type_id); }

    const rooms = await query(
      `SELECT r.id, r.room_number, r.floor, r.status, r.current_rate,
              rt.name AS type_name, rt.base_rate, rt.amenities
       FROM rooms r
       JOIN room_types rt ON r.room_type_id = rt.id
       WHERE ${where.join(' AND ')}
         AND r.id NOT IN (
           SELECT room_id FROM bookings
           WHERE status NOT IN ('cancelled','checked_out','no_show')
             AND checkin_date < ? AND checkout_date > ?
         )
       ORDER BY rt.base_rate`,
      [...params, checkout, checkin]
    );

    return success(res, rooms.map(r => ({ ...r, amenities: r.amenities ? JSON.parse(r.amenities) : [] })));
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/rooms/:id
 */
async function getRoom(req, res, next) {
  try {
    const [room] = await query(
      `SELECT r.*, rt.name AS type_name, rt.base_rate, rt.amenities, rt.max_adults, rt.max_children
       FROM rooms r JOIN room_types rt ON r.room_type_id = rt.id
       WHERE r.id = ?`,
      [req.params.id]
    );
    if (!room) throw new NotFoundError('Room not found');

    const images = await query('SELECT * FROM room_images WHERE room_id = ? ORDER BY sort_order', [room.id]);
    const history = await query(
      `SELECT b.id, b.booking_ref, g.name AS guest_name, b.checkin_date, b.checkout_date,
              b.total_room_amount, b.status
       FROM bookings b JOIN guests g ON b.guest_id = g.id
       WHERE b.room_id = ? ORDER BY b.created_at DESC LIMIT 10`,
      [room.id]
    );

    return success(res, {
      ...room,
      amenities: room.amenities ? JSON.parse(room.amenities) : [],
      images,
      recent_history: history,
    });
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/rooms
 */
async function createRoom(req, res, next) {
  try {
    const { room_number, room_type_id, floor, current_rate, description } = req.body;
    if (!room_number || !room_type_id || !floor)
      throw new BadRequestError('room_number, room_type_id, floor required');

    const [existing] = await query('SELECT id FROM rooms WHERE room_number = ?', [room_number]);
    if (existing) throw new BadRequestError(`Room ${room_number} already exists`);

    const result = await query(
      'INSERT INTO rooms (room_number, room_type_id, floor, current_rate, description) VALUES (?, ?, ?, ?, ?)',
      [room_number, room_type_id, floor, current_rate || null, description || null]
    );
    return created(res, { id: result.insertId, room_number }, 'Room created');
  } catch (err) { next(err); }
}

/**
 * PUT /api/v1/rooms/:id
 */
async function updateRoom(req, res, next) {
  try {
    const { room_type_id, floor, current_rate, description, is_active } = req.body;
    const [room] = await query('SELECT id FROM rooms WHERE id = ?', [req.params.id]);
    if (!room) throw new NotFoundError('Room not found');

    await query(
      `UPDATE rooms SET
        room_type_id  = COALESCE(?, room_type_id),
        floor         = COALESCE(?, floor),
        current_rate  = COALESCE(?, current_rate),
        description   = COALESCE(?, description),
        is_active     = COALESCE(?, is_active)
       WHERE id = ?`,
      [
        room_type_id ?? null,
        floor ?? null,
        current_rate ?? null,
        description ?? null,
        is_active ?? null,
        req.params.id
      ]
    );
    return success(res, {}, 'Room updated');
  } catch (err) { next(err); }
}

/**
 * PATCH /api/v1/rooms/:id/status
 */
async function updateStatus(req, res, next) {
  try {
    const { status } = req.body;
    const valid = ['available','occupied','reserved','cleaning','maintenance','out_of_service'];
    if (!valid.includes(status)) throw new BadRequestError('Invalid status');

    const [room] = await query('SELECT id, status FROM rooms WHERE id = ?', [req.params.id]);
    if (!room) throw new NotFoundError('Room not found');

    await query('UPDATE rooms SET status = ? WHERE id = ?', [status, req.params.id]);
    return success(res, { id: req.params.id, status }, 'Room status updated');
  } catch (err) { next(err); }
}

/**
 * DELETE /api/v1/rooms/:id  (soft delete)
 */
async function deleteRoom(req, res, next) {
  try {
    const [room] = await query('SELECT id FROM rooms WHERE id = ?', [req.params.id]);
    if (!room) throw new NotFoundError('Room not found');
    await query('UPDATE rooms SET is_active = 0 WHERE id = ?', [req.params.id]);
    return success(res, {}, 'Room deactivated');
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/rooms/types
 */
async function getRoomTypes(req, res, next) {
  try {
    const types = await query('SELECT * FROM room_types ORDER BY base_rate');
    return success(res, types.map(t => ({ ...t, amenities: t.amenities ? JSON.parse(t.amenities) : [] })));
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/rooms/floor-plan
 */
async function getFloorPlan(req, res, next) {
  try {
    const rooms = await query(
      `SELECT r.room_number, r.floor, r.status,
              rt.name AS type_name,
              g.name  AS guest_name,
              b.checkout_date
       FROM rooms r
       JOIN room_types rt ON r.room_type_id = rt.id
       LEFT JOIN bookings b ON b.room_id = r.id AND b.status = 'checked_in'
       LEFT JOIN guests   g ON g.id = b.guest_id
       WHERE r.is_active = 1
       ORDER BY r.floor, r.room_number`
    );

    const floors = {};
    rooms.forEach(r => {
      if (!floors[r.floor]) floors[r.floor] = [];
      floors[r.floor].push(r);
    });

    return success(res, floors);
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/rooms/:id/images  { image (base64/url), caption?, is_primary? }
 */
async function addRoomImage(req, res, next) {
  try {
    const [room] = await query('SELECT id FROM rooms WHERE id = ?', [req.params.id]);
    if (!room) throw new NotFoundError('Room not found');
    const { image, caption, is_primary } = req.body;
    if (!image) throw new BadRequestError('image required');
    const url = await saveDataUrl(image, 'room-images');
    if (!url) throw new BadRequestError('Invalid image');

    await transaction(async (conn) => {
      if (is_primary) await conn.execute('UPDATE room_images SET is_primary = 0 WHERE room_id = ?', [room.id]);
      await conn.execute(
        'INSERT INTO room_images (room_id, url, caption, is_primary) VALUES (?,?,?,?)',
        [room.id, url, caption || null, is_primary ? 1 : 0]
      );
    });
    return created(res, { url }, 'Image added');
  } catch (err) { next(err); }
}

/**
 * DELETE /api/v1/rooms/:id/images/:imageId
 */
async function deleteRoomImage(req, res, next) {
  try {
    await query('DELETE FROM room_images WHERE id = ? AND room_id = ?', [req.params.imageId, req.params.id]);
    return success(res, {}, 'Image removed');
  } catch (err) { next(err); }
}

/**
 * PATCH /api/v1/rooms/:id/images/:imageId/primary
 */
async function setPrimaryImage(req, res, next) {
  try {
    await transaction(async (conn) => {
      await conn.execute('UPDATE room_images SET is_primary = 0 WHERE room_id = ?', [req.params.id]);
      await conn.execute('UPDATE room_images SET is_primary = 1 WHERE id = ? AND room_id = ?', [req.params.imageId, req.params.id]);
    });
    return success(res, {}, 'Primary image set');
  } catch (err) { next(err); }
}

module.exports = {
  getRooms, getRoom, createRoom, updateRoom, updateStatus,
  deleteRoom, getRoomTypes, checkAvailability, getFloorPlan,
  addRoomImage, deleteRoomImage, setPrimaryImage,
};
