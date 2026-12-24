const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const pool = require('../config/db');
const asyncHandler = require('../utils/async-handler');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');
const { AppError } = require('../utils/errors');

const loginSchema = z.object({
  body: z.object({
    role: z.enum(['admin', 'teacher', 'student']),
    identifier: z.string().trim().min(2).max(120),
    password: z.string().min(8).max(128)
  })
});
const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(8).max(128),
    newPassword: z.string().min(12).max(128)
  })
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again in 15 minutes.' }
});

const publicUser = (user) => ({
  id: user.id,
  role: user.role,
  name: user.full_name,
  email: user.email,
  identifier: user.identifier,
  department: user.department || '',
  mustChangePassword: Boolean(user.must_change_password)
});

router.post('/login', loginLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { role, identifier, password } = req.validated.body;
  const [rows] = await pool.execute(
    `SELECT id, role, full_name, email, identifier, department, password_hash,
            status, must_change_password
       FROM users
      WHERE role = ? AND (LOWER(identifier) = LOWER(?) OR LOWER(email) = LOWER(?))
      LIMIT 1`,
    [role, identifier, identifier]
  );
  const user = rows[0];
  if (!user || user.status !== 'active' || !(await bcrypt.compare(password, user.password_hash))) {
    throw new AppError(401, 'Incorrect login details or inactive account.');
  }

  const sessionId = crypto.randomUUID();
  const expiresIn = process.env.JWT_EXPIRES_IN || '2h';
  const token = jwt.sign(
    { sub: String(user.id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn, issuer: 'gct-sahiwal-api', audience: 'gct-sahiwal-web', jwtid: sessionId }
  );
  const payload = jwt.decode(token);
  await pool.execute(
    'INSERT INTO user_sessions (session_id, user_id, expires_at) VALUES (?, ?, ?)',
    [sessionId, user.id, new Date(payload.exp * 1000)]
  );

  res.json({ token, expiresIn, user: publicUser(user) });
}));

router.get('/me', authenticate, asyncHandler(async (req, res) => {
  res.json({ user: publicUser(req.user) });
}));

router.post('/change-password', authenticate, validate(changePasswordSchema), asyncHandler(async (req, res) => {
  const data = req.validated.body;
  const [rows] = await pool.execute('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [req.user.id]);
  if (!rows[0] || !(await bcrypt.compare(data.currentPassword, rows[0].password_hash))) {
    throw new AppError(400, 'Current password is incorrect.');
  }
  if (await bcrypt.compare(data.newPassword, rows[0].password_hash)) {
    throw new AppError(400, 'Your new password must be different from your current password.');
  }
  const hash = await bcrypt.hash(data.newPassword, 12);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      'UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = NOW() WHERE id = ?',
      [hash, req.user.id]
    );
    // Changing a password signs this account out from every browser/device.
    await connection.execute(
      'UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL',
      [req.user.id]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  res.json({ message: 'Password changed successfully. Please sign in again.' });
}));

router.post('/logout', authenticate, asyncHandler(async (req, res) => {
  await pool.execute(
    'UPDATE user_sessions SET revoked_at = NOW() WHERE session_id = ? AND revoked_at IS NULL',
    [req.sessionId]
  );
  res.json({ message: 'Signed out successfully.' });
}));

module.exports = router;
