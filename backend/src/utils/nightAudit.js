// src/utils/nightAudit.js
const cron   = require('node-cron');
const { query, transaction } = require('../config/database');
const logger = require('./logger');

async function runNightAudit() {
  const today = new Date().toISOString().slice(0, 10);
  logger.info(`Running night audit for ${today}...`);

  try {
    await transaction(async (conn) => {
      // Room revenue
      const [roomRev] = await query(
        `SELECT COALESCE(SUM(amount),0) AS total FROM payments
         WHERE DATE(payment_date) = ?`, [today]
      );

      // FnB revenue from served KOTs
      const [fnbRev] = await query(
        `SELECT COALESCE(SUM(ki.unit_price*ki.quantity),0) AS total
         FROM kot_orders ko JOIN kot_items ki ON ko.id=ki.kot_id
         WHERE ko.status='served' AND DATE(ko.served_at)=?`, [today]
      );

      // Expenses
      const [exp] = await query(
        `SELECT COALESCE(SUM(amount),0) AS total FROM expenses WHERE expense_date=?`, [today]
      );

      // Occupancy
      const [occ] = await query(
        `SELECT COUNT(*) AS occupied, (SELECT COUNT(*) FROM rooms WHERE is_active=1) AS total
         FROM bookings WHERE status='checked_in'`
      );

      // Checkins / checkouts today
      const [activity] = await query(
        `SELECT
           SUM(DATE(actual_checkin)=?) AS checkins,
           SUM(DATE(actual_checkout)=?) AS checkouts
         FROM bookings`, [today, today]
      );

      const totalRevenue = parseFloat(roomRev.total) + parseFloat(fnbRev.total);
      const occupancyPct = occ.total > 0 ? +(occ.occupied / occ.total * 100).toFixed(2) : 0;

      await conn.execute(
        `INSERT INTO night_audit_log
           (audit_date, room_revenue, fnb_revenue, total_revenue, total_expenses,
            checkins_count, checkouts_count, occupancy_pct)
         VALUES (?,?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE
           room_revenue=VALUES(room_revenue), fnb_revenue=VALUES(fnb_revenue),
           total_revenue=VALUES(total_revenue), total_expenses=VALUES(total_expenses),
           checkins_count=VALUES(checkins_count), checkouts_count=VALUES(checkouts_count),
           occupancy_pct=VALUES(occupancy_pct)`,
        [today, roomRev.total, fnbRev.total, totalRevenue, exp.total,
         activity.checkins || 0, activity.checkouts || 0, occupancyPct]
      );

      // Auto housekeeping tasks for today's checkouts
      const checkouts = await query(
        `SELECT b.room_id FROM bookings b
         WHERE DATE(b.checkout_date) = ? AND b.status='checked_in'`, [today]
      );
      for (const co of checkouts) {
        await conn.execute(
          `INSERT IGNORE INTO housekeeping_tasks (room_id, task_type, priority, scheduled_for)
           VALUES (?, 'checkout_clean', 'urgent', ?)`,
          [co.room_id, today]
        );
      }
    });

    logger.info('✅ Night audit completed');
  } catch (err) {
    logger.error('❌ Night audit failed:', err.message);
  }
}

function startNightAuditCron() {
  const cronExpr = process.env.NIGHT_AUDIT_CRON || '0 0 * * *'; // midnight
  cron.schedule(cronExpr, runNightAudit, { timezone: 'Asia/Kolkata' });
  logger.info(`Night audit scheduled: ${cronExpr}`);
}

module.exports = { runNightAudit, startNightAuditCron };
