// src/controllers/restaurantController.js
const { query }   = require('../config/database');
const { success, created, NotFoundError, BadRequestError } = require('../utils/response');

async function getTables(req, res, next) {
  try {
    const tables = await query(
      `SELECT rt.*, COALESCE(SUM(ki.unit_price*ki.quantity),0) AS current_bill
       FROM restaurant_tables rt
       LEFT JOIN kot_orders ko ON ko.table_id=rt.id AND ko.status NOT IN ('served','cancelled')
         AND DATE(ko.created_at)=CURDATE()
       LEFT JOIN kot_items ki ON ki.kot_id=ko.id
       WHERE rt.is_active=1 GROUP BY rt.id ORDER BY rt.table_number`
    );
    return success(res, tables);
  } catch (err) { next(err); }
}

async function updateTable(req, res, next) {
  try {
    const { status, capacity, section } = req.body;
    const [t] = await query('SELECT id FROM restaurant_tables WHERE id=?', [req.params.id]);
    if (!t) throw new NotFoundError('Table not found');
    await query(
      `UPDATE restaurant_tables SET status=COALESCE(?,status), capacity=COALESCE(?,capacity),
       section=COALESCE(?,section) WHERE id=?`,
      [status, capacity, section, req.params.id]
    );
    return success(res, {}, 'Table updated');
  } catch (err) { next(err); }
}

async function getMenu(req, res, next) {
  try {
    const { category_id, available_only } = req.query;
    const where = ['1=1']; const params = [];
    if (category_id)    { where.push('mi.category_id=?'); params.push(category_id); }
    if (available_only === '1') { where.push('mi.is_available=1'); }
    const items = await query(
      `SELECT mi.*, fc.name AS category_name
       FROM menu_items mi JOIN food_categories fc ON mi.category_id=fc.id
       WHERE ${where.join(' AND ')} ORDER BY fc.sort_order, mi.name`,
      params
    );
    return success(res, items);
  } catch (err) { next(err); }
}

async function createMenuItem(req, res, next) {
  try {
    const { category_id, name, price, description, prep_time_mins, is_veg, tax_rate } = req.body;
    if (!category_id || !name || !price) throw new BadRequestError('category_id, name, price required');
    const result = await query(
      `INSERT INTO menu_items (category_id,name,description,price,prep_time_mins,is_veg,tax_rate)
       VALUES (?,?,?,?,?,?,?)`,
      [category_id, name, description||null, price, prep_time_mins||15, is_veg!==undefined?is_veg:1, tax_rate||5]
    );
    return created(res, { id: result.insertId }, 'Menu item created');
  } catch (err) { next(err); }
}

async function updateMenuItem(req, res, next) {
  try {
    const { name, price, description, is_available, category_id } = req.body;
    const [item] = await query('SELECT id FROM menu_items WHERE id=?', [req.params.id]);
    if (!item) throw new NotFoundError('Menu item not found');
    await query(
      `UPDATE menu_items SET name=COALESCE(?,name), price=COALESCE(?,price),
       description=COALESCE(?,description), is_available=COALESCE(?,is_available),
       category_id=COALESCE(?,category_id) WHERE id=?`,
      [
        name ?? null,
        price ?? null,
        description ?? null,
        is_available ?? null,
        category_id ?? null,
        req.params.id
      ]
    );
    return success(res, {}, 'Menu item updated');
  } catch (err) { next(err); }
}

async function deleteMenuItem(req, res, next) {
  try {
    await query('UPDATE menu_items SET is_available=0 WHERE id=?', [req.params.id]);
    return success(res, {}, 'Item deactivated');
  } catch (err) { next(err); }
}

async function getFoodCategories(req, res, next) {
  try {
    const rows = await query('SELECT id, name FROM food_categories ORDER BY sort_order, name');
    return success(res, rows);
  } catch (err) { next(err); }
}

module.exports = { getTables, updateTable, getMenu, createMenuItem, updateMenuItem, deleteMenuItem, getFoodCategories };

// ─────────────────────────────────────────────────────────────
// src/controllers/housekeepingController.js
// ─────────────────────────────────────────────────────────────
const { query: q2, transaction: tx2 } = require('../config/database');
const { success: s2, created: c2, NotFoundError: NFE2, BadRequestError: BRE2 } = require('../utils/response');

async function getTasks(req_, res_, next_) {
  try {
    const { status, date, room_id } = req_.query;
    const where = ['1=1']; const params = [];
    if (status)  { where.push('ht.status=?');                  params.push(status); }
    if (date)    { where.push('ht.scheduled_for=?');            params.push(date); }
    else         { where.push('ht.scheduled_for=CURDATE()'); }
    if (room_id) { where.push('ht.room_id=?');                  params.push(room_id); }
    const tasks = await q2(
      `SELECT ht.*, r.room_number, rt.name AS room_type,
              u.name AS assigned_to_name
       FROM housekeeping_tasks ht
       JOIN rooms r ON ht.room_id=r.id JOIN room_types rt ON r.room_type_id=rt.id
       LEFT JOIN users u ON ht.assigned_to=u.id
       WHERE ${where.join(' AND ')} ORDER BY ht.priority DESC, ht.room_id`,
      params
    );
    return s2(res_, tasks);
  } catch (err) { next_(err); }
}

async function createTask(req_, res_, next_) {
  try {
    const { room_id, assigned_to, task_type, priority, scheduled_for, checklist, notes } = req_.body;
    if (!room_id || !scheduled_for) throw new BRE2('room_id and scheduled_for required');
    const result = await q2(
      `INSERT INTO housekeeping_tasks (room_id,assigned_to,task_type,priority,scheduled_for,checklist,notes)
       VALUES (?,?,?,?,?,?,?)`,
      [room_id, assigned_to||null, task_type||'daily_clean', priority||'normal',
       scheduled_for, checklist?JSON.stringify(checklist):null, notes||null]
    );
    return c2(res_, { id: result.insertId }, 'Task created');
  } catch (err) { next_(err); }
}

async function updateTask(req_, res_, next_) {
  try {
    const { status, notes } = req_.body;
    const [t] = await q2('SELECT id, room_id FROM housekeeping_tasks WHERE id=?', [req_.params.id]);
    if (!t) throw new NFE2('Task not found');
    const extra = status === 'in_progress' ? ', started_at=NOW()' : status === 'completed' ? ', completed_at=NOW()' : '';
    await q2(`UPDATE housekeeping_tasks SET status=?, notes=COALESCE(?,notes) ${extra} WHERE id=?`,
      [status, notes||null, t.id]);
    if (status === 'completed') {
      await q2("UPDATE rooms SET status='available' WHERE id=? AND status='cleaning'", [t.room_id]);
    }
    return s2(res_, {}, 'Task updated');
  } catch (err) { next_(err); }
}

module.exports.housekeepingController = { getTasks, createTask, updateTask };
