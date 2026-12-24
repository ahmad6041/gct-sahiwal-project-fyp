
const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { z } = require('zod');
const pool = require('../config/db');
const asyncHandler = require('../utils/async-handler');
const { authenticate, allowRoles } = require('../middleware/auth');
const { sendEmail } = require('../services/email');

router.use(authenticate, allowRoles('admin'));

// GET users, including student profile information
router.get('/', asyncHandler(async (req, res) => {
  const role = req.query.role;
  const filter = ['admin', 'teacher', 'student'].includes(role);

  const [rows] = await pool.execute(
    `SELECT u.id, u.role, u.identifier, u.full_name, u.email,
            u.phone, u.department, u.status, u.created_at,
            s.semester, s.section, s.roll_number
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       ${filter ? 'WHERE u.role = ?' : ''}
       ORDER BY u.created_at DESC LIMIT 500`,
    filter ? [role] : []
  );

  res.json({ users: rows });
}));

// CREATE student account and linked student profile
router.post('/', asyncHandler(async (req, res) => {
  const data = z.object({
    role: z.enum(['admin', 'teacher', 'student']),
    identifier: z.string().trim().min(2).max(80),
    fullName: z.string().trim().min(2).max(120),
    email: z.string().email().max(190),
    phone: z.string().max(30).optional(),
    department: z.string().max(100).optional(),
    semester: z.number().int().min(1).max(6).optional(),
    section: z.string().max(10).optional(),
    password: z.string().min(12).max(128).optional().or(z.literal(''))
  }).parse(req.body);

  // Admin may set a password; otherwise generate one securely.
  // Every newly created account must change it at first sign-in.
  const temporaryPassword = data.password ||
    (crypto.randomBytes(12).toString('base64url') + 'A9!');

  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  const connection = await pool.getConnection();
  let userId;

  try {
    await connection.beginTransaction();

    const [result] = await connection.execute(
      `INSERT INTO users
       (role, identifier, full_name, email, phone, department,
        password_hash, must_change_password, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'active')`,
      [
        data.role,
        data.identifier,
        data.fullName,
        data.email,
        data.phone || null,
        data.department || null,
        passwordHash
      ]
    );

    userId = result.insertId;

    if (data.role === 'student') {
      await connection.execute(
        `INSERT INTO students
         (user_id, roll_number, department, semester, section)
         VALUES (?, ?, ?, ?, ?)`,
        [
          userId,
          data.identifier,
          data.department || 'Unassigned',
          data.semester || 1,
          data.section || 'A'
        ]
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  let emailSent = false;

  try {
    const result = await sendEmail({
      to: data.email,
      subject: 'Your GCT Sahiwal portal account',
      html: `<p>Hello ${data.fullName},</p>
        <p>Your GCT Sahiwal account has been created.</p>
        <p>Login ID: <b>${data.identifier}</b></p>
        <p>Temporary password: <b>${temporaryPassword}</b></p>
        <p>Please sign in and change your password.</p>`
    });

    emailSent = Boolean(result.sent);
  } catch (error) {
    console.error('Student email error:', error.message);
  }

  res.status(201).json({
    message: 'Account created.',
    userId,
    emailSent,
    temporaryPassword: emailSent ? undefined : temporaryPassword
  });
}));


// ADMIN PASSWORD RECOVERY: generate a one-time temporary password for a student or teacher.
router.post('/:id/reset-password', asyncHandler(async (req, res) => {
  const accountId = z.string().regex(/^\d+$/).parse(req.params.id);
  const { role } = z.object({ role: z.enum(['student', 'teacher']) }).parse(req.body);
  const temporaryPassword = crypto.randomBytes(12).toString('base64url') + 'A9!';
  const passwordHash = await bcrypt.hash(temporaryPassword, 12);
  const connection = await pool.getConnection();
  let account;

  try {
    await connection.beginTransaction();
    const [users] = await connection.execute(
      `SELECT id, full_name, email FROM users WHERE id = ? AND role = ? FOR UPDATE`,
      [accountId, role]
    );
    if (!users.length) {
      const error = new Error(`${role === 'student' ? 'Student' : 'Teacher'} account not found.`);
      error.status = 404;
      throw error;
    }
    account = users[0];
    await connection.execute(
      `UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = NOW()
       WHERE id = ? AND role = ?`,
      [passwordHash, accountId, role]
    );
    await connection.execute(
      `UPDATE user_sessions SET revoked_at = NOW()
       WHERE user_id = ? AND revoked_at IS NULL`,
      [accountId]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  let emailSent = false;
  try {
    const mail = await sendEmail({
      to: account.email,
      subject: 'Your new GCT Sahiwal temporary password',
      html: `<p>Hello ${account.full_name},</p>
        <p>An administrator has generated a new temporary password for your GCT Sahiwal portal account.</p>
        <p>Temporary password: <b>${temporaryPassword}</b></p>
        <p>Please sign in and change this password immediately.</p>`
    });
    emailSent = Boolean(mail && mail.sent);
  } catch (error) {
    console.error('Password reset email error:', error.message);
  }

  res.json({
    message: emailSent
      ? 'Temporary password generated and emailed. The user must change it after login.'
      : 'Temporary password generated. Share it securely; the user must change it after login.',
    emailSent,
    temporaryPassword
  });
}));

// EDIT student information
router.patch('/:id', asyncHandler(async (req, res) => {
  const data = z.object({
    identifier: z.string().trim().min(2).max(80),
    fullName: z.string().trim().min(2).max(120),
    email: z.string().email().max(190),
    phone: z.string().max(30).optional(),
    department: z.string().max(100),
    semester: z.number().int().min(1).max(6),
    section: z.string().max(10)
  }).parse(req.body);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [users] = await connection.execute(
      `SELECT id FROM users
       WHERE id = ? AND role = 'student' FOR UPDATE`,
      [req.params.id]
    );

    if (!users.length) {
      const error = new Error('Student account not found.');
      error.status = 404;
      throw error;
    }

    await connection.execute(
      `UPDATE users
       SET identifier = ?, full_name = ?, email = ?,
           phone = ?, department = ?, updated_at = NOW()
       WHERE id = ? AND role = 'student'`,
      [
        data.identifier,
        data.fullName,
        data.email,
        data.phone || null,
        data.department,
        req.params.id
      ]
    );

    await connection.execute(
      `UPDATE students
       SET roll_number = ?, department = ?, semester = ?, section = ?
       WHERE user_id = ?`,
      [
        data.identifier,
        data.department,
        data.semester,
        data.section,
        req.params.id
      ]
    );

    await connection.commit();
    res.json({ message: 'Student updated successfully.' });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

// ACTIVATE / DEACTIVATE student access
router.patch('/:id/status', asyncHandler(async (req, res) => {
  const { status } = z.object({
    status: z.enum(['active', 'inactive'])
  }).parse(req.body);

  const [result] = await pool.execute(
    `UPDATE users SET status = ?, updated_at = NOW()
     WHERE id = ? AND role = 'student'`,
    [status, req.params.id]
  );

  if (!result.affectedRows) {
    return res.status(404).json({ error: 'Student not found.' });
  }

  res.json({ message: 'Student account status updated.' });
}));

// PERMANENT DELETE: remove a student or teacher account from MySQL.
router.delete('/:id', asyncHandler(async (req, res) => {
  const accountId = z.string()
    .regex(/^\d+$/)
    .parse(req.params.id);

  const { role } = z.object({
    role: z.enum(['student', 'teacher'])
  }).parse(req.query);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [accounts] = await connection.execute(
      `SELECT id, full_name
       FROM users
       WHERE id = ? AND role = ?
       FOR UPDATE`,
      [accountId, role]
    );

    if (!accounts.length) {
      const error = new Error('Account not found.');
      error.status = 404;
      throw error;
    }

    // Preserve attendance history.
    await connection.execute(
      `UPDATE attendance_sessions
       SET created_by = NULL
       WHERE created_by = ?`,
      [accountId]
    );

    // Preserve published notices.
    await connection.execute(
      `UPDATE notices
       SET created_by = NULL
       WHERE created_by = ?`,
      [accountId]
    );

    // Delete the account permanently.
    // Related student profiles and login sessions
    // are removed by existing CASCADE constraints.
    // Teacher course assignments use SET NULL.
    const [result] = await connection.execute(
      `DELETE FROM users
       WHERE id = ? AND role = ?`,
      [accountId, role]
    );

    if (result.affectedRows !== 1) {
      throw new Error('Account deletion failed.');
    }

    await connection.commit();

    res.json({
      message: `${role} account permanently deleted.`,
      deletedUserId: Number(accountId),
      role
    });

  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}));

module.exports = router;
