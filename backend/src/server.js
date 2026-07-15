
require('dotenv').config();

const express     = require('express');
const helmet      = require('helmet');
const cors        = require('cors');
const compression = require('compression');
const morgan      = require('morgan');
const rateLimit   = require('express-rate-limit');
const path        = require('path');
const fs          = require('fs');

const logger              = require('./utils/logger');
const { errorHandler, auditLog } = require('./middleware/errorHandler');
const routes              = require('./routes/index');
const { startNightAuditCron } = require('./utils/nightAudit');

const app = express();

// ── Trust reverse proxy (Nginx) ─────────────────────────────────
// Required so req.ip / express-rate-limit key on the REAL client IP
// instead of the Nginx proxy's IP (which would make every user share
// one rate-limit bucket). "1" = trust the first hop only.
app.set('trust proxy', 1);

// ── Security ─────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

app.use(cors({
  origin:      process.env.CORS_ORIGIN?.split(',') || '*',
  credentials: true,
  methods:     ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Authorization','Content-Type','X-Requested-With'],
}));

// General API limiter — generous, since a single dashboard/page load
// legitimately fires several parallel calls. Health check & static
// uploads are excluded so they never eat into the budget.
const apiLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || 900000), // 15 min
  max:      parseInt(process.env.RATE_LIMIT_MAX || 600),          // was 100
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, error: { code: 'RATE_LIMIT', message: 'Too many requests' } },
  skip: (req) => req.path === '/health' || req.path.startsWith('/uploads'),
});

app.use(apiLimiter);

// ── Parsing & compression ─────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(compression());

// ── Logging ───────────────────────────────────────────────────
const accessLogStream = fs.createWriteStream(
  path.join(process.env.LOG_DIR || './logs', 'access.log'),
  { flags: 'a' }
);
app.use(morgan('combined', { stream: accessLogStream }));
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// ── Static uploads ────────────────────────────────────────────
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
app.use('/uploads', express.static(uploadDir));

// ── Audit logging ─────────────────────────────────────────────
app.use(auditLog);

// ── Health check ──────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status:      'ok',
    service:     'LuxStay Hotel ERP API',
    version:     '1.0.0',
    environment: process.env.NODE_ENV,
    timestamp:   new Date().toISOString(),
  });
});

// ── API Routes ────────────────────────────────────────────────
const API_PREFIX = `/api/${process.env.API_VERSION || 'v1'}`;
app.use(API_PREFIX, routes);

// ── 404 handler ───────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` },
  });
});

// ── Global error handler ──────────────────────────────────────
app.use(errorHandler);

// ── Start server ──────────────────────────────────────────────
const PORT = parseInt(process.env.PORT || 5000);
const server = app.listen(PORT, () => {
  logger.info(`🏨 LuxStay API server running on port ${PORT} [${process.env.NODE_ENV}]`);
  logger.info(`📡 API: http://localhost:${PORT}${API_PREFIX}`);
  logger.info(`❤️  Health: http://localhost:${PORT}/health`);

  // Start cron jobs
  startNightAuditCron();
});

// ── Graceful shutdown ─────────────────────────────────────────
process.on('SIGTERM', () => {
  logger.info('SIGTERM received — shutting down gracefully');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection:', reason);
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception:', err);
  process.exit(1);
});

module.exports = app;