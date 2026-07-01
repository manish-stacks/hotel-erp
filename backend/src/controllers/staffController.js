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
    const { department_id, shift, salary, is_active } = req.body;
    const [s] = await query('SELECT id FROM staff WHERE id = ?', [req.params.id]);
    if (!s) throw new NotFoundError('Staff not found');
    await query(
      `UPDATE staff SET department_id=COALESCE(?,department_id), shift=COALESCE(?,shift),
       salary=COALESCE(?,salary), is_active=COALESCE(?,is_active) WHERE id=?`,
      [department_id, shift, salary, is_active, req.params.id]
    );
    return success(res, {}, 'Staff updated');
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

module.exports = { getStaff, getStaffMember, createStaff, updateStaff, getAttendance, markAttendance };
