// src/middleware/errorHandler.js
const logger = require('../utils/logger');
const { AppError } = require('../utils/response');

function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message    = err.message    || 'Internal server error';
  let code       = err.code       || 'SERVER_ERROR';

  // Handle MySQL errors
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message    = 'Duplicate entry — record already exists';
    code       = 'DUPLICATE';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    message    = 'Referenced record not found';
    code       = 'FOREIGN_KEY';
  }

  // Log unexpected errors
  if (statusCode >= 500) {
    logger.error({
      message,
      stack:  err.stack,
      path:   req.path,
      method: req.method,
      userId: req.user?.id,
    });
  }

  const body = {
    success: false,
    error:   { code, message },
  };

  if (process.env.NODE_ENV === 'development' && err.stack) {
    body.stack = err.stack;
  }

  // Express-validator errors
  if (err.array) {
    statusCode = 422;
    body.error = {
      code: 'VALIDATION',
      message: 'Validation failed',
      fields: err.array().map(e => ({ field: e.path, message: e.msg })),
    };
  }

  res.status(statusCode).json(body);
}

// ── Audit Log Middleware ──────────────────────────────────────
const { query } = require('../config/database');

async function auditLog(req, res, next) {
  const originalJson = res.json.bind(res);

  res.json = function (body) {
    // Only log mutating operations that succeed
    if (['POST','PUT','PATCH','DELETE'].includes(req.method) && res.statusCode < 400 && req.user) {
      const module = req.path.split('/')[1] || 'unknown';
      query(
        `INSERT INTO audit_logs (user_id, action, module, entity_type, new_data, ip_address)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          req.user.id,
          `${req.method} ${req.path}`,
          module,
          req.params?.id ? module : null,
          JSON.stringify(req.body).substring(0, 4000),
          req.ip,
        ]
      ).catch(() => {}); // non-blocking
    }
    return originalJson(body);
  };

  next();
}

module.exports = { errorHandler, auditLog };
