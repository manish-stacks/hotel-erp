// src/routes/index.js
const express = require('express');
const router  = express.Router();

const { authenticate, authorize, requireRole } = require('../middleware/auth');

const auth       = require('../controllers/authController');
const rooms      = require('../controllers/roomsController');
const bookings   = require('../controllers/bookingsController');
const kot        = require('../controllers/kotController');
const dashboard  = require('../controllers/dashboardController');
const guests     = require('../controllers/guestsController');
const inventory  = require('../controllers/inventoryController');
const billing    = require('../controllers/billingController');
const staff      = require('../controllers/staffController');
const whatsapp   = require('../controllers/whatsappController');

// ── Auth routes (public) ──────────────────────────────────────
router.post('/auth/login',           auth.login);
router.post('/auth/refresh',         auth.refresh);
router.post('/auth/logout',          auth.logout);
router.get ('/auth/me',              authenticate, auth.me);
router.post('/auth/change-password', authenticate, auth.changePassword);

// ── Dashboard ─────────────────────────────────────────────────
router.get('/dashboard/stats',          authenticate, authorize('dashboard','view'), dashboard.getStats);
router.get('/dashboard/revenue-chart',  authenticate, authorize('dashboard','view'), dashboard.getRevenueChart);
router.get('/dashboard/occupancy-trend',authenticate, authorize('dashboard','view'), dashboard.getOccupancyTrend);
router.get('/dashboard/low-stock',      authenticate, authorize('dashboard','view'), dashboard.getLowStock);

// ── Reports ───────────────────────────────────────────────────
router.get('/reports/pnl',          authenticate, authorize('reports','view'), dashboard.getPnLReport);
router.get('/reports/occupancy',    authenticate, authorize('reports','view'), dashboard.getOccupancyReport);
router.get('/reports/revenue',      authenticate, authorize('reports','view'), dashboard.getRevenueReport);
router.get('/reports/food-sales',   authenticate, authorize('reports','view'), dashboard.getFoodSalesReport);

// ── Rooms ─────────────────────────────────────────────────────
router.get   ('/rooms',               authenticate, authorize('rooms','view'),   rooms.getRooms);
router.get   ('/rooms/types',         authenticate, authorize('rooms','view'),   rooms.getRoomTypes);
router.get   ('/rooms/floor-plan',    authenticate, authorize('rooms','view'),   rooms.getFloorPlan);
router.get   ('/rooms/availability',  authenticate, authorize('bookings','view'),rooms.checkAvailability);
router.get   ('/rooms/:id',           authenticate, authorize('rooms','view'),   rooms.getRoom);
router.post  ('/rooms',               authenticate, authorize('rooms','create'), rooms.createRoom);
router.put   ('/rooms/:id',           authenticate, authorize('rooms','edit'),   rooms.updateRoom);
router.patch ('/rooms/:id/status',    authenticate, authorize('rooms','edit'),   rooms.updateStatus);
router.delete('/rooms/:id',           authenticate, authorize('rooms','delete'), rooms.deleteRoom);

// ── Bookings ──────────────────────────────────────────────────
router.get   ('/bookings',              authenticate, authorize('bookings','view'),   bookings.getBookings);
router.get   ('/bookings/today',        authenticate, authorize('bookings','view'),   bookings.getTodayActivity);
router.get   ('/bookings/:id',          authenticate, authorize('bookings','view'),   bookings.getBooking);
router.post  ('/bookings',              authenticate, authorize('bookings','create'), bookings.createBooking);
router.post  ('/bookings/:id/checkin',  authenticate, authorize('bookings','edit'),   bookings.checkIn);
router.post  ('/bookings/:id/checkout', authenticate, authorize('bookings','edit'),   bookings.checkOut);
router.patch ('/bookings/:id/cancel',   authenticate, authorize('bookings','delete'), bookings.cancelBooking);

// ── Guests ────────────────────────────────────────────────────
router.get ('/guests',      authenticate, authorize('guests','view'),   guests.getGuests);
router.get ('/guests/:id',  authenticate, authorize('guests','view'),   guests.getGuest);
router.post('/guests',      authenticate, authorize('guests','create'), guests.createGuest);
router.put ('/guests/:id',  authenticate, authorize('guests','edit'),   guests.updateGuest);

// ── Restaurant / KOT ─────────────────────────────────────────
router.get   ('/restaurant/tables',       authenticate, authorize('restaurant','view'),   require('../controllers/restaurantController').getTables);
router.patch ('/restaurant/tables/:id',   authenticate, authorize('restaurant','edit'),   require('../controllers/restaurantController').updateTable);
router.get   ('/restaurant/menu',         authenticate, authorize('restaurant','view'),   require('../controllers/restaurantController').getMenu);
router.post  ('/restaurant/menu',         authenticate, authorize('restaurant','create'), require('../controllers/restaurantController').createMenuItem);
router.put   ('/restaurant/menu/:id',     authenticate, authorize('restaurant','edit'),   require('../controllers/restaurantController').updateMenuItem);
router.delete('/restaurant/menu/:id',     authenticate, authorize('restaurant','edit'),   require('../controllers/restaurantController').deleteMenuItem);

router.get   ('/kot',              authenticate, authorize('kitchen','view'), kot.getKotOrders);
router.get   ('/kot/live',         authenticate, authorize('kitchen','view'), kot.getLiveOrders);
router.get   ('/kot/stats/today',  authenticate, authorize('kitchen','view'), kot.getTodayStats);
router.post  ('/kot',              authenticate, authorize('restaurant','create'), kot.createKot);
router.patch ('/kot/:id/status',   authenticate, authorize('kitchen','edit'),   kot.updateKotStatus);

// ── Inventory ─────────────────────────────────────────────────
router.get   ('/inventory',              authenticate, authorize('inventory','view'),   inventory.getItems);
router.get   ('/inventory/low-stock',    authenticate, authorize('inventory','view'),   inventory.getLowStock);
router.get   ('/inventory/transactions', authenticate, authorize('inventory','view'),   inventory.getTransactions);
router.post  ('/inventory',              authenticate, authorize('inventory','create'), inventory.createItem);
router.put   ('/inventory/:id',          authenticate, authorize('inventory','edit'),   inventory.updateItem);
router.post  ('/inventory/:id/stock-in', authenticate, authorize('inventory','create'), inventory.stockIn);
router.get   ('/suppliers',              authenticate, authorize('inventory','view'),   inventory.getSuppliers);
router.post  ('/suppliers',              authenticate, authorize('inventory','create'), inventory.createSupplier);

// ── Billing ───────────────────────────────────────────────────
router.get   ('/invoices',            authenticate, authorize('billing','view'),   billing.getInvoices);
router.get   ('/invoices/:id',        authenticate, authorize('billing','view'),   billing.getInvoice);
router.get   ('/invoices/:id/pdf',    authenticate, authorize('billing','view'),   billing.getInvoicePdf);
router.post  ('/invoices',            authenticate, authorize('billing','create'), billing.createInvoice);
router.post  ('/invoices/:id/payment',authenticate, authorize('billing','approve'),billing.recordPayment);
router.get   ('/expenses',            authenticate, authorize('accounting','view'),  billing.getExpenses);
router.post  ('/expenses',            authenticate, authorize('accounting','create'),billing.createExpense);

// ── Staff ─────────────────────────────────────────────────────
router.get   ('/staff',               authenticate, authorize('staff','view'),   staff.getStaff);
router.get   ('/staff/:id',           authenticate, authorize('staff','view'),   staff.getStaffMember);
router.post  ('/staff',               authenticate, authorize('staff','create'), staff.createStaff);
router.put   ('/staff/:id',           authenticate, authorize('staff','edit'),   staff.updateStaff);
router.get   ('/attendance',          authenticate, authorize('staff','view'),   staff.getAttendance);
router.post  ('/attendance',          authenticate, authorize('staff','edit'),   staff.markAttendance);

// ── WhatsApp ─────────────────────────────────────────────────
router.post('/whatsapp/send',         authenticate, requireRole('manager','receptionist','cashier'), whatsapp.sendMessage);
router.get ('/whatsapp/logs',         authenticate, authorize('settings','view'), whatsapp.getLogs);
router.post('/whatsapp/webhook',      whatsapp.webhook);  // public, verified by token

// ── Housekeeping ──────────────────────────────────────────────
router.get ('/housekeeping',          authenticate, authorize('rooms','view'),  require('../controllers/housekeepingController').getTasks);
router.post('/housekeeping',          authenticate, authorize('rooms','edit'),  require('../controllers/housekeepingController').createTask);
router.patch('/housekeeping/:id',     authenticate, authorize('rooms','edit'),  require('../controllers/housekeepingController').updateTask);

// ── Laundry ───────────────────────────────────────────────────
router.get ('/laundry',               authenticate, authorize('bookings','view'),   require('../controllers/laundryController').getOrders);
router.post('/laundry',               authenticate, authorize('bookings','create'), require('../controllers/laundryController').createOrder);
router.patch('/laundry/:id',          authenticate, authorize('bookings','edit'),   require('../controllers/laundryController').updateOrder);

module.exports = router;
