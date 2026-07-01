// src/controllers/housekeepingController.js
const { query, transaction } = require('../config/database');
const { success, created, NotFoundError, BadRequestError } = require('../utils/response');

async function getTasks(req, res, next) {
  try {
    const { status, date, room_id } = req.query;
    const where = ['1=1']; const params = [];
    if (status)  { where.push('ht.status=?');          params.push(status); }
    if (date)    { where.push('ht.scheduled_for=?');    params.push(date); }
    else         { where.push('ht.scheduled_for=CURDATE()'); }
    if (room_id) { where.push('ht.room_id=?');          params.push(room_id); }
    const tasks = await query(
      `SELECT ht.*, r.room_number, rt.name AS room_type, u.name AS assigned_to_name
       FROM housekeeping_tasks ht
       JOIN rooms r ON ht.room_id=r.id JOIN room_types rt ON r.room_type_id=rt.id
       LEFT JOIN users u ON ht.assigned_to=u.id
       WHERE ${where.join(' AND ')} ORDER BY ht.priority DESC`,
      params
    );
    return success(res, tasks);
  } catch (err) { next(err); }
}

async function createTask(req, res, next) {
  try {
    const { room_id, assigned_to, task_type, priority, scheduled_for, checklist, notes } = req.body;
    if (!room_id || !scheduled_for) throw new BadRequestError('room_id and scheduled_for required');
    const result = await query(
      `INSERT INTO housekeeping_tasks (room_id,assigned_to,task_type,priority,scheduled_for,checklist,notes)
       VALUES (?,?,?,?,?,?,?)`,
      [room_id, assigned_to||null, task_type||'daily_clean', priority||'normal',
       scheduled_for, checklist?JSON.stringify(checklist):null, notes||null]
    );
    return created(res, { id: result.insertId }, 'Task created');
  } catch (err) { next(err); }
}

async function updateTask(req, res, next) {
  try {
    const { status, notes } = req.body;
    const [t] = await query('SELECT id, room_id FROM housekeeping_tasks WHERE id=?', [req.params.id]);
    if (!t) throw new NotFoundError('Task not found');
    const extra = status === 'in_progress' ? ', started_at=NOW()' : status === 'completed' ? ', completed_at=NOW()' : '';
    await query(
      `UPDATE housekeeping_tasks SET status=?, notes=COALESCE(?,notes) ${extra} WHERE id=?`,
      [status, notes||null, t.id]
    );
    if (status === 'completed') {
      await query("UPDATE rooms SET status='available' WHERE id=? AND status='cleaning'", [t.room_id]);
    }
    return success(res, {}, 'Task updated');
  } catch (err) { next(err); }
}

module.exports = { getTasks, createTask, updateTask };
