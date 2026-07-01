// src/controllers/kotController.js
const { query, transaction } = require('../config/database');
const { success, created, paginated, NotFoundError, BadRequestError } = require('../utils/response');

function generateKotNumber() {
  const d = new Date();
  return `KOT${d.getFullYear().toString().slice(2)}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}-${String(d.getHours()).padStart(2,'0')}${String(d.getMinutes()).padStart(2,'0')}-${Math.random().toString(36).slice(2,5).toUpperCase()}`;
}

/**
 * GET /api/v1/kot
 */
async function getKotOrders(req, res, next) {
  try {
    const { status, table_id, date, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    const where  = ['1=1'];
    const params = [];

    if (status)   { where.push('ko.status = ?');              params.push(status); }
    if (table_id) { where.push('ko.table_id = ?');             params.push(table_id); }
    if (date)     { where.push('DATE(ko.created_at) = ?');     params.push(date); }
    else          { where.push('DATE(ko.created_at) = CURDATE()'); }

    const baseSQL = `FROM kot_orders ko
      LEFT JOIN restaurant_tables rt ON ko.table_id = rt.id
      LEFT JOIN users w ON ko.waiter_id = w.id
      WHERE ${where.join(' AND ')}`;

    const [{ total }] = await query(`SELECT COUNT(*) AS total ${baseSQL}`, params);
    const orders = await query(
      `SELECT ko.id, ko.kot_number, ko.status, ko.order_type, ko.priority, ko.notes,
              ko.created_at, ko.accepted_at, ko.ready_at, ko.served_at,
              rt.table_number, w.name AS waiter_name
       ${baseSQL}
       ORDER BY ko.priority DESC, ko.created_at ASC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );

    // Attach items for each order
    const ids = orders.map(o => o.id);
    if (ids.length) {
      const items = await query(
        `SELECT ki.kot_id, ki.id, ki.quantity, ki.unit_price, ki.notes, ki.status,
                mi.name AS item_name, mv.name AS variant_name
         FROM kot_items ki
         JOIN menu_items mi ON ki.menu_item_id = mi.id
         LEFT JOIN menu_variants mv ON ki.variant_id = mv.id
         WHERE ki.kot_id IN (${ids.map(() => '?').join(',')})`,
        ids
      );
      const itemMap = {};
      items.forEach(i => { if (!itemMap[i.kot_id]) itemMap[i.kot_id] = []; itemMap[i.kot_id].push(i); });
      orders.forEach(o => { o.items = itemMap[o.id] || []; });
    }

    return paginated(res, orders, total, page, limit);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/kot/live
 * Kitchen display: active orders sorted by priority
 */
async function getLiveOrders(req, res, next) {
  try {
    const orders = await query(
      `SELECT ko.id, ko.kot_number, ko.status, ko.order_type, ko.priority,
              ko.created_at, TIMESTAMPDIFF(MINUTE, ko.created_at, NOW()) AS age_minutes,
              rt.table_number, w.name AS waiter_name, ko.notes
       FROM kot_orders ko
       LEFT JOIN restaurant_tables rt ON ko.table_id = rt.id
       LEFT JOIN users w ON ko.waiter_id = w.id
       WHERE ko.status IN ('new','accepted','preparing')
         AND DATE(ko.created_at) = CURDATE()
       ORDER BY FIELD(ko.status,'new','accepted','preparing'), ko.created_at ASC`
    );

    const ids = orders.map(o => o.id);
    if (ids.length) {
      const items = await query(
        `SELECT ki.kot_id, mi.name AS item_name, ki.quantity, ki.notes
         FROM kot_items ki JOIN menu_items mi ON ki.menu_item_id = mi.id
         WHERE ki.kot_id IN (${ids.map(() => '?').join(',')})`,
        ids
      );
      const itemMap = {};
      items.forEach(i => { if (!itemMap[i.kot_id]) itemMap[i.kot_id] = []; itemMap[i.kot_id].push(i); });
      orders.forEach(o => { o.items = itemMap[o.id] || []; });
    }

    return success(res, orders);
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/kot
 */
async function createKot(req, res, next) {
  try {
    const {
      order_type = 'dine_in', table_id, booking_id,
      priority = 'normal', notes, items,
    } = req.body;

    if (!items || !items.length)
      throw new BadRequestError('At least one item required');

    if (order_type === 'dine_in' && !table_id)
      throw new BadRequestError('table_id required for dine-in orders');

    if (order_type === 'room_service' && !booking_id)
      throw new BadRequestError('booking_id required for room service');

    // Validate items and prices
    const menuIds = items.map(i => i.menu_item_id);
    const menuItems = await query(
      `SELECT id, name, price, is_available FROM menu_items WHERE id IN (${menuIds.map(() => '?').join(',')})`,
      menuIds
    );
    const menuMap = Object.fromEntries(menuItems.map(m => [m.id, m]));

    for (const item of items) {
      const m = menuMap[item.menu_item_id];
      if (!m) throw new BadRequestError(`Menu item ${item.menu_item_id} not found`);
      if (!m.is_available) throw new BadRequestError(`${m.name} is not available`);
    }

    const kotNumber = generateKotNumber();

    const kotId = await transaction(async (conn) => {
      const [res_] = await conn.execute(
        `INSERT INTO kot_orders
           (kot_number, order_type, table_id, booking_id, waiter_id, priority, notes, status)
         VALUES (?,?,?,?,?,?,?,'new')`,
        [kotNumber, order_type, table_id || null, booking_id || null,
         req.user.id, priority, notes || null]
      );
      const id = res_.insertId;

      for (const item of items) {
        const m = menuMap[item.menu_item_id];
        await conn.execute(
          `INSERT INTO kot_items
             (kot_id, menu_item_id, variant_id, quantity, unit_price, notes)
           VALUES (?,?,?,?,?,?)`,
          [id, item.menu_item_id, item.variant_id || null,
           item.quantity || 1, m.price, item.notes || null]
        );
      }

      // Mark table as occupied
      if (table_id) {
        await conn.execute(
          "UPDATE restaurant_tables SET status = 'occupied' WHERE id = ?", [table_id]
        );
      }

      return id;
    });

    return created(res, { id: kotId, kot_number: kotNumber }, 'KOT created');
  } catch (err) { next(err); }
}

/**
 * PATCH /api/v1/kot/:id/status
 */
async function updateKotStatus(req, res, next) {
  try {
    const { status } = req.body;
    const valid = ['accepted','preparing','ready','served','cancelled'];
    if (!valid.includes(status)) throw new BadRequestError('Invalid status');

    const [kot] = await query('SELECT id, status, table_id FROM kot_orders WHERE id = ?', [req.params.id]);
    if (!kot) throw new NotFoundError('KOT not found');

    const timeField = { accepted: 'accepted_at', ready: 'ready_at', served: 'served_at' }[status];
    const extra = timeField ? `, ${timeField} = NOW()` : '';

    await transaction(async (conn) => {
      await conn.execute(
        `UPDATE kot_orders SET status = ? ${extra} WHERE id = ?`,
        [status, kot.id]
      );

      // Auto-deduct inventory on 'preparing'
      if (status === 'preparing') {
        const kotItems = await query(
          `SELECT ki.menu_item_id, ki.quantity, mii.inventory_item_id, mii.quantity_used
           FROM kot_items ki
           JOIN menu_item_ingredients mii ON ki.menu_item_id = mii.menu_item_id
           WHERE ki.kot_id = ?`,
          [kot.id]
        );

        for (const ki of kotItems) {
          const deduct = ki.quantity * ki.quantity_used;
          await conn.execute(
            `UPDATE inventory_items
             SET current_qty = GREATEST(0, current_qty - ?)
             WHERE id = ?`,
            [deduct, ki.inventory_item_id]
          );
          await conn.execute(
            `INSERT INTO stock_transactions
               (item_id, transaction_type, quantity, reference_id, reference_type, performed_by)
             VALUES (?, 'consumption', ?, ?, 'kot', ?)`,
            [ki.inventory_item_id, deduct, kot.id, req.user.id]
          );
        }
      }

      // Free table when all orders served
      if (status === 'served' && kot.table_id) {
        const [active] = await query(
          `SELECT COUNT(*) AS cnt FROM kot_orders
           WHERE table_id = ? AND status NOT IN ('served','cancelled')`,
          [kot.table_id]
        );
        if (active.cnt === 0) {
          await conn.execute(
            "UPDATE restaurant_tables SET status = 'available' WHERE id = ?",
            [kot.table_id]
          );
        }
      }
    });

    return success(res, { id: kot.id, status }, 'KOT status updated');
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/kot/stats/today
 */
async function getTodayStats(req, res, next) {
  try {
    const [stats] = await query(
      `SELECT
         COUNT(*) AS total_orders,
         SUM(CASE WHEN status = 'served' THEN 1 ELSE 0 END) AS served,
         SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled,
         SUM(CASE WHEN status IN ('new','accepted','preparing','ready') THEN 1 ELSE 0 END) AS active,
         AVG(CASE WHEN status = 'served'
               THEN TIMESTAMPDIFF(MINUTE, created_at, served_at)
             END) AS avg_prep_minutes
       FROM kot_orders WHERE DATE(created_at) = CURDATE()`
    );

    const [revenue] = await query(
      `SELECT COALESCE(SUM(ki.unit_price * ki.quantity),0) AS total
       FROM kot_orders ko
       JOIN kot_items ki ON ko.id = ki.kot_id
       WHERE DATE(ko.created_at) = CURDATE() AND ko.status = 'served'`
    );

    return success(res, { ...stats, today_revenue: revenue.total });
  } catch (err) { next(err); }
}

module.exports = { getKotOrders, getLiveOrders, createKot, updateKotStatus, getTodayStats };
