const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { AppError } = require('../utils/errors');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new AppError(401, 'Authentication required.');

    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: 'gct-sahiwal-api',
      audience: 'gct-sahiwal-web'
    });
    if (!payload.jti) throw new AppError(401, 'Invalid or expired session.');

    const [rows] = await pool.execute(
      `SELECT u.id, u.role, u.full_name, u.email, u.identifier, u.department,
              u.status, u.must_change_password, s.session_id
         FROM users u
         INNER JOIN user_sessions s ON s.user_id = u.id
        WHERE u.id = ? AND s.session_id = ?
          AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP()
        LIMIT 1`,
      [payload.sub, payload.jti]
    );
    const user = rows[0];
    if (!user || user.status !== 'active') throw new AppError(401, 'Your session is no longer valid. Please sign in again.');
    req.user = user;
    req.sessionId = user.session_id;
    next();
  } catch (error) {
  console.error('[AUTHENTICATION DEBUG]', {
    name: error.name,
    message: error.message,
    code: error.code,
    status: error.status
  });

  next(error.status ? error : new AppError(401, 'Invalid or expired session.'));
}
}

const allowRoles = (...roles) => (req, res, next) =>
  roles.includes(req.user?.role)
    ? next()
    : next(new AppError(403, 'You do not have permission to perform this action.'));

module.exports = { authenticate, allowRoles };
