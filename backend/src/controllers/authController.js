// src/controllers/authController.js
const bcrypt = require('bcryptjs');
const { query } = require('../config/database');
const {
  signAccessToken, signRefreshToken,
  saveRefreshToken, revokeRefreshToken,
  isRefreshTokenValid, verifyRefreshToken,
  revokeAllUserTokens,
} = require('../utils/jwt');
const { success, UnauthorizedError, BadRequestError } = require('../utils/response');

/**
 * POST /api/v1/auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password)
      throw new BadRequestError('Email and password are required');

    const [user] = await query(
      `SELECT u.id, u.name, u.email, u.password_hash, u.is_active, r.name AS role
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.email = ?`,
      [email.toLowerCase().trim()]
    );

    if (!user)
      throw new UnauthorizedError('Invalid credentials');

    if (!user.is_active)
      throw new UnauthorizedError('Account is disabled. Contact admin.');

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid)
      throw new UnauthorizedError('Invalid credentials');

    // Update last login
    await query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

    const tokenPayload = { sub: user.id, role: user.role };
    const accessToken  = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    await saveRefreshToken(user.id, refreshToken);

    return success(res, {
      accessToken,
      refreshToken,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    }, 'Login successful');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/refresh
 */
async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) throw new BadRequestError('Refresh token required');

    const valid = await isRefreshTokenValid(refreshToken);
    if (!valid) throw new UnauthorizedError('Invalid or expired refresh token');

    const payload      = verifyRefreshToken(refreshToken);
    const newAccess    = signAccessToken({ sub: payload.sub, role: payload.role });
    const newRefresh   = signRefreshToken({ sub: payload.sub, role: payload.role });

    await revokeRefreshToken(refreshToken);
    await saveRefreshToken(payload.sub, newRefresh);

    return success(res, { accessToken: newAccess, refreshToken: newRefresh }, 'Token refreshed');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/logout
 */
async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) await revokeRefreshToken(refreshToken);
    return success(res, {}, 'Logged out');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/auth/me
 */
async function me(req, res, next) {
  try {
    const [user] = await query(
      `SELECT u.id, u.name, u.email, u.phone, r.name AS role, u.custom_permissions, u.last_login_at, u.created_at
       FROM users u JOIN roles r ON u.role_id = r.id
       WHERE u.id = ?`,
      [req.user.id]
    );

    const permissions = user.custom_permissions
      ? await query(
          `SELECT p.module, p.action
           FROM user_permissions up JOIN permissions p ON up.permission_id = p.id
           WHERE up.user_id = ?`,
          [user.id]
        )
      : await query(
          `SELECT p.module, p.action
           FROM role_permissions rp
           JOIN permissions p ON rp.permission_id = p.id
           JOIN roles r ON rp.role_id = r.id
           WHERE r.name = ?`,
          [user.role]
        );

    return success(res, { ...user, permissions });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/change-password
 */
async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword)
      throw new BadRequestError('Current and new passwords required');

    if (newPassword.length < 8)
      throw new BadRequestError('Password must be at least 8 characters');

    const [user] = await query(
      'SELECT password_hash FROM users WHERE id = ?', [req.user.id]
    );

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) throw new UnauthorizedError('Current password is incorrect');

    const hash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.user.id]);
    await revokeAllUserTokens(req.user.id);

    return success(res, {}, 'Password changed. Please log in again.');
  } catch (err) {
    next(err);
  }
}

module.exports = { login, refresh, logout, me, changePassword };
