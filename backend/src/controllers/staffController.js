// src/controllers/staffController.js
const bcrypt = require('bcryptjs');
const { query, transaction } = require('../config/database');
const { success, created, NotFoundError, BadRequestError } = require('../utils/response');

async function getStaff(req, res, next) {
  try {
    const { dept, status } = req.query;
    const where = ['s.is_active = 1']; const params = [];
    if (dept)   { where.push('d.name = ?');  params.push(dept); }
    if (status) { where.push(`EXISTS(SELECT 1 FROM attendance a WHERE a.staff_id=s.id AND a.date=CURDATE() AND a.status=?)`); params.push(status); }
    const staff = await query(
      `SELECT s.*, d.name AS dept_name, r.name AS role, u.email,
              (SELECT status FROM attendance WHERE staff_id=s.id AND date=CURDATE() LIMIT 1) AS today_status
       FROM staff s JOIN departments d ON s.department_id=d.id
       LEFT JOIN users u ON s.user_id=u.id
       LEFT JOIN roles r ON u.role_id=r.id
       WHERE ${where.join(' AND ')} ORDER BY d.name, s.name`,
      params
    );
    return success(res, staff);
  } catch (err) { next(err); }
}

async function getStaffMember(req, res, next) {
  try {
    const [s] = await query(
      `SELECT s.*, d.name AS dept_name, u.email, r.name AS role
       FROM staff s JOIN departments d ON s.department_id=d.id
       LEFT JOIN users u ON s.user_id=u.id LEFT JOIN roles r ON u.role_id=r.id
       WHERE s.id=?`, [req.params.id]
    );
    if (!s) throw new NotFoundError('Staff not found');
    const attendance = await query(
      'SELECT * FROM attendance WHERE staff_id=? ORDER BY date DESC LIMIT 30', [s.id]
    );
    return success(res, { ...s, attendance });
  } catch (err) { next(err); }
}

async function createStaff(req, res, next) {
  try {
    const { department_id, name, phone, email, shift, date_of_joining, salary, role_name, password } = req.body;
    if (!department_id || !name || !phone || !date_of_joining)
      throw new BadRequestError('department_id, name, phone, date_of_joining required');

    const empCode = 'EMP' + String(Date.now()).slice(-5);

    await transaction(async (conn) => {
      let userId = null;
      if (email && role_name && password) {
        const hash = await bcrypt.hash(password, 12);
        const [roleRow] = await query('SELECT id FROM roles WHERE name = ?', [role_name]);
        if (roleRow) {
          const [ur] = await conn.execute(
            'INSERT INTO users (role_id,name,email,phone,password_hash) VALUES (?,?,?,?,?)',
            [roleRow.id, name, email, phone, hash]
          );
          userId = ur.insertId;
        }
      }
      await conn.execute(
        `INSERT INTO staff (user_id,department_id,employee_code,name,phone,email,shift,date_of_joining,salary)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [userId, department_id, empCode, name, phone, email||null, shift||'morning', date_of_joining, salary||null]
      );
    });
    return created(res, { employee_code: empCode }, 'Staff member created');
  } catch (err) { next(err); }
}

async function updateStaff(req, res, next) {
  try {
    const { department_id, shift, salary, is_active, role_name } = req.body;
    const [s] = await query('SELECT id, user_id FROM staff WHERE id = ?', [req.params.id]);
    if (!s) throw new NotFoundError('Staff not found');

    await transaction(async (conn) => {
      await conn.execute(
        `UPDATE staff SET department_id=COALESCE(?,department_id), shift=COALESCE(?,shift),
         salary=COALESCE(?,salary), is_active=COALESCE(?,is_active) WHERE id=?`,
        [department_id ?? null, shift ?? null, salary ?? null, is_active ?? null, req.params.id]
      );
      // Admin can change the staff member's role (updates their login account)
      if (role_name && s.user_id) {
        const [roleRow] = await query('SELECT id FROM roles WHERE name = ?', [role_name]);
        if (roleRow) {
          await conn.execute('UPDATE users SET role_id=? WHERE id=?', [roleRow.id, s.user_id]);
        }
      }
    });
    return success(res, {}, 'Staff updated');
  } catch (err) { next(err); }
}

/**
 * DELETE /api/v1/staff/:id — soft-remove: deactivate staff + disable login.
 */
async function deactivateStaff(req, res, next) {
  try {
    const [s] = await query('SELECT id, user_id FROM staff WHERE id = ?', [req.params.id]);
    if (!s) throw new NotFoundError('Staff not found');
    await transaction(async (conn) => {
      await conn.execute('UPDATE staff SET is_active = 0 WHERE id = ?', [s.id]);
      if (s.user_id) await conn.execute('UPDATE users SET is_active = 0 WHERE id = ?', [s.user_id]);
    });
    return success(res, {}, 'Staff member removed');
  } catch (err) { next(err); }
}

/** GET /api/v1/roles — for role assignment dropdowns. */
async function getRoles(req, res, next) {
  try {
    const rows = await query('SELECT id, name, description FROM roles ORDER BY id');
    return success(res, rows);
  } catch (err) { next(err); }
}

/** GET /api/v1/departments — for staff forms. */
async function getDepartments(req, res, next) {
  try {
    const rows = await query('SELECT id, name FROM departments ORDER BY name');
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/staff/assignable — lightweight staff list for task assignment.
 * Accessible to anyone who can edit rooms (receptionist, housekeeping…),
 * so the housekeeping "assign to" dropdown is never empty.
 */
async function getAssignable(req, res, next) {
  try {
    const rows = await query(
      `SELECT s.id, s.user_id, s.name, d.name AS dept_name
       FROM staff s JOIN departments d ON s.department_id = d.id
       WHERE s.is_active = 1 ORDER BY s.name`
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

async function getAttendance(req, res, next) {
  try {
    const { date } = req.query;
    const d = date || new Date().toISOString().slice(0, 10);
    const rows = await query(
      `SELECT a.*, s.name AS staff_name, d.name AS dept_name
       FROM attendance a JOIN staff s ON a.staff_id=s.id JOIN departments d ON s.department_id=d.id
       WHERE a.date=? ORDER BY d.name, s.name`,
      [d]
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

async function markAttendance(req, res, next) {
  try {
    const { staff_id, date, status, check_in, check_out, notes } = req.body;
    if (!staff_id || !date || !status) throw new BadRequestError('staff_id, date, status required');
    await query(
      `INSERT INTO attendance (staff_id,date,status,check_in,check_out,notes)
       VALUES (?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE status=VALUES(status), check_in=VALUES(check_in),
       check_out=VALUES(check_out), notes=VALUES(notes)`,
      [staff_id, date, status, check_in||null, check_out||null, notes||null]
    );
    return success(res, {}, 'Attendance recorded');
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/leaves — staff leave requests (optionally by status).
 */
async function getLeaves(req, res, next) {
  try {
    const { status } = req.query;
    const where = ['1=1']; const params = [];
    if (status) { where.push('l.status = ?'); params.push(status); }
    const rows = await query(
      `SELECT l.*, s.name AS staff_name, d.name AS dept_name, u.name AS approved_by_name
       FROM leaves l
       JOIN staff s ON l.staff_id = s.id
       JOIN departments d ON s.department_id = d.id
       LEFT JOIN users u ON l.approved_by = u.id
       WHERE ${where.join(' AND ')} ORDER BY l.created_at DESC LIMIT 200`,
      params
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * POST /api/v1/leaves — request a leave.
 */
async function requestLeave(req, res, next) {
  try {
    const { staff_id, leave_type, from_date, to_date, reason } = req.body;
    if (!staff_id || !leave_type || !from_date || !to_date)
      throw new BadRequestError('staff_id, leave_type, from_date, to_date required');
    const result = await query(
      `INSERT INTO leaves (staff_id, leave_type, from_date, to_date, reason) VALUES (?,?,?,?,?)`,
      [staff_id, leave_type, from_date, to_date, reason || null]
    );
    return created(res, { id: result.insertId }, 'Leave requested');
  } catch (err) { next(err); }
}

/**
 * PATCH /api/v1/leaves/:id — approve / reject.
 */
async function updateLeaveStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) throw new BadRequestError('Invalid status');
    const [l] = await query('SELECT id FROM leaves WHERE id = ?', [req.params.id]);
    if (!l) throw new NotFoundError('Leave not found');
    await query('UPDATE leaves SET status = ?, approved_by = ? WHERE id = ?', [status, req.user.id, req.params.id]);
    return success(res, {}, `Leave ${status}`);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/permissions — full catalog of modules/actions (for the editor).
 */
async function getPermissionCatalog(req, res, next) {
  try {
    const rows = await query('SELECT id, module, action, description FROM permissions ORDER BY id');
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/staff/:id/permissions
 * Returns the staff member's login account, whether they use a custom set,
 * and the list of currently-enabled permission ids.
 */
async function getStaffPermissions(req, res, next) {
  try {
    const [s] = await query(
      `SELECT s.id, s.name, s.user_id, u.custom_permissions, r.name AS role
       FROM staff s LEFT JOIN users u ON s.user_id = u.id
       LEFT JOIN roles r ON u.role_id = r.id WHERE s.id = ?`,
      [req.params.id]
    );
    if (!s) throw new NotFoundError('Staff not found');
    if (!s.user_id) return success(res, { has_login: false, custom: false, enabled: [] });

    const source = s.custom_permissions ? 'user' : 'role';
    const enabled = s.custom_permissions
      ? await query('SELECT permission_id AS id FROM user_permissions WHERE user_id = ?', [s.user_id])
      : await query(
          `SELECT rp.permission_id AS id FROM role_permissions rp
           JOIN users u ON u.role_id = rp.role_id WHERE u.id = ?`,
          [s.user_id]
        );
    return success(res, {
      has_login: true, custom: !!s.custom_permissions, role: s.role, source,
      enabled: enabled.map(e => e.id),
    });
  } catch (err) { next(err); }
}

/**
 * PUT /api/v1/staff/:id/permissions  { permission_ids: [...], custom: true|false }
 * custom=false  → reset to the role's permissions (clears overrides).
 * custom=true   → store the exact set the manager selected.
 */
async function setStaffPermissions(req, res, next) {
  try {
    const { permission_ids, custom } = req.body;
    const [s] = await query('SELECT id, user_id FROM staff WHERE id = ?', [req.params.id]);
    if (!s) throw new NotFoundError('Staff not found');
    if (!s.user_id) throw new BadRequestError('This staff member has no login account');

    await transaction(async (conn) => {
      if (custom === false) {
        await conn.execute('UPDATE users SET custom_permissions = 0 WHERE id = ?', [s.user_id]);
        await conn.execute('DELETE FROM user_permissions WHERE user_id = ?', [s.user_id]);
      } else {
        const ids = Array.isArray(permission_ids) ? [...new Set(permission_ids.map(Number).filter(Boolean))] : [];
        await conn.execute('UPDATE users SET custom_permissions = 1 WHERE id = ?', [s.user_id]);
        await conn.execute('DELETE FROM user_permissions WHERE user_id = ?', [s.user_id]);
        for (const pid of ids) {
          await conn.execute('INSERT IGNORE INTO user_permissions (user_id, permission_id) VALUES (?,?)', [s.user_id, pid]);
        }
      }
    });
    return success(res, {}, 'Permissions updated');
  } catch (err) { next(err); }
}

module.exports = { getStaff, getStaffMember, createStaff, updateStaff, deactivateStaff,
  getAttendance, markAttendance, getRoles, getDepartments, getAssignable,
  getLeaves, requestLeave, updateLeaveStatus,
  getPermissionCatalog, getStaffPermissions, setStaffPermissions };
