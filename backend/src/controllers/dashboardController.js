// src/controllers/dashboardController.js
const { query } = require('../config/database');
const { success } = require('../utils/response');

/**
 * GET /api/v1/dashboard/stats
 * Main KPI cards
 */
async function getStats(req, res, next) {
  try {
    const today = new Date().toISOString().slice(0, 10);

    const [roomStats, bookingStats, revenueToday, revenueMTD, kotStats, pendingPayments] =
      await Promise.all([
        query(`SELECT
                 COUNT(*) AS total,
                 COALESCE(SUM(status='occupied'),0)    AS occupied,
                 COALESCE(SUM(status='available'),0)   AS available,
                 COALESCE(SUM(status='reserved'),0)    AS reserved,
                 COALESCE(SUM(status='cleaning'),0)    AS cleaning,
                 COALESCE(SUM(status='maintenance'),0) AS maintenance
               FROM rooms WHERE is_active=1`),
        query(`SELECT
                 COALESCE(SUM(status='checked_in'),0)  AS inhouse,
                 COALESCE(SUM(checkin_date=?),0)        AS checkins_today,
                 COALESCE(SUM(checkout_date=? AND status='checked_in'),0) AS checkouts_today
               FROM bookings`, [today, today]),
        query(`SELECT COALESCE(SUM(amount),0) AS total
               FROM payments WHERE DATE(payment_date) = ?`, [today]),
        query(`SELECT COALESCE(SUM(amount),0) AS total
               FROM payments
               WHERE YEAR(payment_date)=YEAR(CURDATE())
                 AND MONTH(payment_date)=MONTH(CURDATE())`),
        query(`SELECT
                 COALESCE(SUM(status NOT IN ('served','cancelled')),0) AS active_kots
               FROM kot_orders WHERE DATE(created_at)=CURDATE()`),
        query(`SELECT COALESCE(SUM(balance_due),0) AS total
               FROM invoices WHERE status IN ('partial','issued')`),
      ]);

    const rooms    = roomStats[0];
    const bookings = bookingStats[0];
    const occ_pct  = rooms.total > 0 ? +((rooms.occupied / rooms.total) * 100).toFixed(1) : 0;

    return success(res, {
      rooms: {
        total:       rooms.total,
        occupied:    rooms.occupied,
        available:   rooms.available,
        reserved:    rooms.reserved,
        cleaning:    rooms.cleaning,
        maintenance: rooms.maintenance,
        occupancy_pct: occ_pct,
      },
      bookings: {
        inhouse:         bookings.inhouse,
        checkins_today:  bookings.checkins_today,
        checkouts_today: bookings.checkouts_today,
      },
      revenue: {
        today:  parseFloat(revenueToday[0].total),
        mtd:    parseFloat(revenueMTD[0].total),
      },
      restaurant: { active_kots: kotStats[0].active_kots || 0 },
      pending_payments: parseFloat(pendingPayments[0].total),
    });
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/dashboard/revenue-chart?months=6
 */
async function getRevenueChart(req, res, next) {
  try {
    const months = Math.min(parseInt(req.query.months || 6), 12);
    const rows = await query(
      `SELECT
         DATE_FORMAT(payment_date, '%Y-%m') AS month,
         COALESCE(SUM(amount),0)            AS total
       FROM payments
       WHERE payment_date >= DATE_SUB(CURDATE(), INTERVAL ? MONTH)
       GROUP BY month ORDER BY month`,
      [months]
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/dashboard/occupancy-trend?days=30
 */
async function getOccupancyTrend(req, res, next) {
  try {
    const days = Math.min(parseInt(req.query.days || 30), 90);
    const rows = await query(
      `SELECT
         d.date,
         COUNT(b.id) AS occupied_rooms,
         (SELECT COUNT(*) FROM rooms WHERE is_active=1) AS total_rooms,
         ROUND(COUNT(b.id)*100.0/(SELECT COUNT(*) FROM rooms WHERE is_active=1),1) AS occupancy_pct
       FROM (
         SELECT CURDATE() - INTERVAL n DAY AS date
         FROM (SELECT 0 n UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4
               UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9
               UNION SELECT 10 UNION SELECT 11 UNION SELECT 12 UNION SELECT 13 UNION SELECT 14
               UNION SELECT 15 UNION SELECT 16 UNION SELECT 17 UNION SELECT 18 UNION SELECT 19
               UNION SELECT 20 UNION SELECT 21 UNION SELECT 22 UNION SELECT 23 UNION SELECT 24
               UNION SELECT 25 UNION SELECT 26 UNION SELECT 27 UNION SELECT 28 UNION SELECT 29) n
       ) d
       LEFT JOIN bookings b
         ON b.status = 'checked_in'
         AND b.checkin_date <= d.date AND b.checkout_date > d.date
       GROUP BY d.date ORDER BY d.date`,
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/dashboard/low-stock
 */
async function getLowStock(req, res, next) {
  try {
    const items = await query(
      `SELECT ii.id, ii.name, ii.current_qty, ii.min_qty, ii.unit, ic.name AS category
       FROM inventory_items ii
       JOIN inventory_categories ic ON ii.category_id = ic.id
       WHERE ii.current_qty <= ii.min_qty AND ii.is_active = 1
       ORDER BY (ii.current_qty / ii.min_qty)`
    );
    return success(res, items);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/reports/pnl?from=2025-01-01&to=2025-06-30
 */
async function getPnLReport(req, res, next) {
  try {
    const { from, to } = req.query;
    const [income] = await query(
      `SELECT COALESCE(SUM(amount),0) AS total
       FROM payments WHERE DATE(payment_date) BETWEEN ? AND ?`,
      [from, to]
    );
    const [expenses] = await query(
      `SELECT COALESCE(SUM(amount),0) AS total
       FROM expenses WHERE expense_date BETWEEN ? AND ?`,
      [from, to]
    );
    const revenue = parseFloat(income.total);
    const expense = parseFloat(expenses.total);
    return success(res, {
      revenue, expense,
      net_profit: +(revenue - expense).toFixed(2),
      margin_pct: revenue > 0 ? +((revenue - expense) / revenue * 100).toFixed(1) : 0,
    });
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/reports/occupancy?from=&to=
 */
async function getOccupancyReport(req, res, next) {
  try {
    const { from, to } = req.query;
    const rows = await query(
      `SELECT
         r.room_number,
         rt.name AS room_type,
         COUNT(b.id)                                      AS total_bookings,
         SUM(b.nights)                                    AS total_nights,
         COALESCE(SUM(b.total_room_amount),0)             AS total_revenue,
         ROUND(SUM(b.nights)*100/DATEDIFF(?,?),1)         AS occupancy_pct
       FROM rooms r
       JOIN room_types rt ON r.room_type_id = rt.id
       LEFT JOIN bookings b
         ON b.room_id = r.id
         AND b.status IN ('checked_in','checked_out')
         AND b.checkin_date >= ? AND b.checkout_date <= ?
       WHERE r.is_active = 1
       GROUP BY r.id ORDER BY occupancy_pct DESC`,
      [to, from, from, to]
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/reports/revenue?from=&to=&group_by=day|week|month
 */
async function getRevenueReport(req, res, next) {
  try {
    const { from, to, group_by = 'day' } = req.query;
    const fmt = group_by === 'month' ? '%Y-%m' : group_by === 'week' ? '%x-W%v' : '%Y-%m-%d';
    const rows = await query(
      `SELECT DATE_FORMAT(payment_date, ?) AS period,
              COALESCE(SUM(amount),0) AS total,
              COUNT(*) AS transactions
       FROM payments WHERE DATE(payment_date) BETWEEN ? AND ?
       GROUP BY period ORDER BY period`,
      [fmt, from, to]
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/reports/food-sales?from=&to=
 */
async function getFoodSalesReport(req, res, next) {
  try {
    const { from, to } = req.query;
    const rows = await query(
      `SELECT mi.name AS item_name, fc.name AS category,
              SUM(ki.quantity) AS total_qty,
              ROUND(SUM(ki.unit_price * ki.quantity),2) AS total_revenue
       FROM kot_items ki
       JOIN menu_items mi ON ki.menu_item_id = mi.id
       JOIN food_categories fc ON mi.category_id = fc.id
       JOIN kot_orders ko ON ki.kot_id = ko.id
       WHERE ko.status = 'served'
         AND DATE(ko.created_at) BETWEEN ? AND ?
       GROUP BY mi.id ORDER BY total_revenue DESC`,
      [from, to]
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

module.exports = {
  getStats, getRevenueChart, getOccupancyTrend, getLowStock,
  getPnLReport, getOccupancyReport, getRevenueReport, getFoodSalesReport,
};
