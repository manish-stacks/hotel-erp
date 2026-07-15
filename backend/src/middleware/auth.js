// src/middleware/auth.js
const { verifyAccessToken } = require('../utils/jwt');
const { query }             = require('../config/database');
const { UnauthorizedError, ForbiddenError } = require('../utils/response');

/**
 * Verify JWT access token and attach user + permissions to req.
 */
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedError('No token provided');
    }

    const token   = header.split(' ')[1];
    const payload = verifyAccessToken(token);

    // Load user with role
    const [user] = await query(
      `SELECT u.id, u.name, u.email, u.is_active, u.custom_permissions, r.name AS role
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?`,
      [payload.sub]
    );

    if (!user)            throw new UnauthorizedError('User not found');
    if (!user.is_active)  throw new UnauthorizedError('Account disabled');

    // Effective permissions: custom per-user set if enabled, else the role's set
    let perms;
    if (user.custom_permissions) {
      perms = await query(
        `SELECT p.module, p.action
         FROM user_permissions up JOIN permissions p ON up.permission_id = p.id
         WHERE up.user_id = ?`,
        [user.id]
      );
    } else {
      perms = await query(
        `SELECT p.module, p.action
         FROM role_permissions rp
         JOIN permissions p ON rp.permission_id = p.id
         JOIN roles r ON rp.role_id = r.id
         WHERE r.name = ?`,
        [user.role]
      );
    }

    req.user = {
      id:          user.id,
      name:        user.name,
      email:       user.email,
      role:        user.role,
      permissions: perms,  // [{ module, action }]
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError')  return next(new UnauthorizedError('Token expired'));
    if (err.name === 'JsonWebTokenError')  return next(new UnauthorizedError('Invalid token'));
    next(err);
  }
}

/**
 * Check if the authenticated user has a specific permission.
 * @param {string} module
 * @param {string} action
 */
function authorize(module, action) {
  return (req, res, next) => {
    if (!req.user) return next(new UnauthorizedError());

    // Owner and Manager have unrestricted access
    const allowed = req.user.role === 'owner' || req.user.role === 'manager' || req.user.permissions.some(
      p => p.module === module && p.action === action
    );

    if (!allowed) {
      return next(new ForbiddenError(`Permission denied: ${module}:${action}`));
    }
    next();
  };
}

/**
 * Restrict to specific roles only.
 * @param {...string} roles
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ForbiddenError('Insufficient role'));
    }
    next();
  };
}

module.exports = { authenticate, authorize, requireRole };
