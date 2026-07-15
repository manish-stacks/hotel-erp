// src/controllers/laundryController.js
const { query } = require('../config/database');
const { success, created, NotFoundError, BadRequestError } = require('../utils/response');

function genOrderNum() {
  return 'LY' + Date.now().toString(36).toUpperCase().slice(-6);
}

async function getOrders(req, res, next) {
  try {
    const { status, booking_id } = req.query;
    const where = ['1=1']; const params = [];
    if (status)     { where.push('lo.status=?');      params.push(status); }
    if (booking_id) { where.push('lo.booking_id=?');  params.push(booking_id); }
    const rows = await query(
      `SELECT lo.*, g.name AS guest_name, r.room_number
       FROM laundry_orders lo
       LEFT JOIN guests   g ON lo.guest_id=g.id
       LEFT JOIN bookings b ON lo.booking_id=b.id
       LEFT JOIN rooms    r ON b.room_id=r.id
       WHERE ${where.join(' AND ')} ORDER BY lo.created_at DESC LIMIT 100`,
      params
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

async function createOrder(req, res, next) {
  try {
    const { booking_id, guest_id, items_detail, item_count, amount, pickup_time, delivery_time, notes } = req.body;
    if (!items_detail) throw new BadRequestError('items_detail required');
    const orderNum = genOrderNum();
    const result = await query(
      `INSERT INTO laundry_orders
         (order_number,booking_id,guest_id,items_detail,item_count,amount,pickup_time,delivery_time,notes,created_by)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [orderNum, booking_id||null, guest_id||null, items_detail, item_count||1,
       amount||0, pickup_time||null, delivery_time||null, notes||null, req.user.id]
    );
    return created(res, { id: result.insertId, order_number: orderNum }, 'Laundry order created');
  } catch (err) { next(err); }
}

async function updateOrder(req, res, next) {
  try {
    const { status, amount, actual_delivery } = req.body;
    const [o] = await query('SELECT id FROM laundry_orders WHERE id=?', [req.params.id]);
    if (!o) throw new NotFoundError('Order not found');
    await query(
      `UPDATE laundry_orders SET status=COALESCE(?,status), amount=COALESCE(?,amount),
       actual_delivery=COALESCE(?,actual_delivery) WHERE id=?`,
      [status ?? null, amount ?? null, actual_delivery ?? null, req.params.id]
    );
    return success(res, {}, 'Order updated');
  } catch (err) { next(err); }
}

module.exports = { getOrders, createOrder, updateOrder };

// ─────────────────────────────────────────────────────────────
// src/controllers/whatsappController.js (appended below)
// ─────────────────────────────────────────────────────────────
