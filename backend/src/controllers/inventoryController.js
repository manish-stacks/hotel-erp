// src/controllers/inventoryController.js
const { query, transaction } = require('../config/database');
const { success, created, NotFoundError, BadRequestError } = require('../utils/response');

async function getItems(req, res, next) {
  try {
    const { category } = req.query;
    const where  = ['ii.is_active = 1'];
    const params = [];
    if (category) { where.push('ic.name = ?'); params.push(category); }
    const items = await query(
      `SELECT ii.*, ic.name AS category_name
       FROM inventory_items ii JOIN inventory_categories ic ON ii.category_id = ic.id
       WHERE ${where.join(' AND ')} ORDER BY ic.name, ii.name`,
      params
    );
    return success(res, items);
  } catch (err) { next(err); }
}

async function getLowStock(req, res, next) {
  try {
    const items = await query(
      `SELECT ii.*, ic.name AS category_name
       FROM inventory_items ii JOIN inventory_categories ic ON ii.category_id = ic.id
       WHERE ii.current_qty <= ii.min_qty AND ii.is_active = 1 ORDER BY (ii.current_qty/ii.min_qty)`
    );
    return success(res, items);
  } catch (err) { next(err); }
}

async function getTransactions(req, res, next) {
  try {
    const rows = await query(
      `SELECT st.*, ii.name AS item_name, ii.unit, u.name AS performed_by_name
       FROM stock_transactions st
       JOIN inventory_items ii ON st.item_id = ii.id
       LEFT JOIN users u ON st.performed_by = u.id
       ORDER BY st.created_at DESC LIMIT 100`
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

async function createItem(req, res, next) {
  try {
    const { category_id, name, sku, unit, min_qty, max_qty, unit_cost } = req.body;
    if (!category_id || !name || !unit) throw new BadRequestError('category_id, name, unit required');
    const result = await query(
      `INSERT INTO inventory_items (category_id,name,sku,unit,min_qty,max_qty,unit_cost)
       VALUES (?,?,?,?,?,?,?)`,
      [category_id, name, sku||null, unit, min_qty||0, max_qty||null, unit_cost||0]
    );
    return created(res, { id: result.insertId }, 'Item created');
  } catch (err) { next(err); }
}

async function updateItem(req, res, next) {
  try {
    const { name, min_qty, max_qty, unit_cost } = req.body;
    await query(
      `UPDATE inventory_items SET name=COALESCE(?,name), min_qty=COALESCE(?,min_qty),
       max_qty=COALESCE(?,max_qty), unit_cost=COALESCE(?,unit_cost) WHERE id=?`,
      [name, min_qty, max_qty, unit_cost, req.params.id]
    );
    return success(res, {}, 'Item updated');
  } catch (err) { next(err); }
}

async function stockIn(req, res, next) {
  try {
    const { quantity, unit_cost, supplier_id, notes } = req.body;
    if (!quantity || quantity <= 0) throw new BadRequestError('quantity must be > 0');
    const [item] = await query('SELECT id, current_qty FROM inventory_items WHERE id=?', [req.params.id]);
    if (!item) throw new NotFoundError('Item not found');
    await transaction(async (conn) => {
      await conn.execute(
        'UPDATE inventory_items SET current_qty = current_qty + ? WHERE id = ?',
        [quantity, req.params.id]
      );
      await conn.execute(
        `INSERT INTO stock_transactions (item_id,transaction_type,quantity,unit_cost,total_cost,supplier_id,notes,performed_by)
         VALUES (?,'purchase',?,?,?,?,?,?)`,
        [req.params.id, quantity, unit_cost||null, unit_cost ? quantity*unit_cost : null,
         supplier_id||null, notes||null, req.user.id]
      );
    });
    return success(res, {}, 'Stock updated');
  } catch (err) { next(err); }
}

async function getSuppliers(req, res, next) {
  try {
    const rows = await query('SELECT * FROM suppliers WHERE is_active=1 ORDER BY name');
    return success(res, rows);
  } catch (err) { next(err); }
}

async function createSupplier(req, res, next) {
  try {
    const { name, contact, phone, email, address, gstin } = req.body;
    if (!name) throw new BadRequestError('Supplier name required');
    const result = await query(
      'INSERT INTO suppliers (name,contact,phone,email,address,gstin) VALUES (?,?,?,?,?,?)',
      [name, contact||null, phone||null, email||null, address||null, gstin||null]
    );
    return created(res, { id: result.insertId }, 'Supplier created');
  } catch (err) { next(err); }
}

async function getCategories(req, res, next) {
  try {
    const rows = await query('SELECT id, name FROM inventory_categories ORDER BY name');
    return success(res, rows);
  } catch (err) { next(err); }
}

module.exports = { getItems, getLowStock, getTransactions, createItem, updateItem, stockIn, getSuppliers, createSupplier, getCategories };
