function readJson(value) {
  if (value && typeof value === "object") {
    return value;
  }

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return {};
    }
  }

  return {};
}
const router = require('express').Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');

const pool = require('../config/db');
const asyncHandler = require('../utils/async-handler');
const { authenticate, allowRoles } = require('../middleware/auth');
const { AppError } = require('../utils/errors');
const { sendEmail } = require('../services/email');

// Safely handle MySQL JSON values.
// mysql2 may return JSON columns as objects or strings.
function readJson(value) {
  if (value && typeof value === 'object') {
    return value;
  }

  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (error) {
      console.error('Invalid admission JSON:', error.message);
      return {};
    }
  }

  return {};
}

const application = z.object({
  firstPreference: z.string().min(2),
  secondPreference: z.string().min(2),
  thirdPreference: z.string().optional().nullable(),
  fullName: z.string().min(2).max(120),
  urduName: z.string().optional().nullable(),
  dob: z.string().min(8),
  cnic: z.string().min(5).max(20),
  email: z.string().email(),
  mobile: z.string().min(7).max(30),
  whatsapp: z.string().optional().nullable(),
  address: z.string().min(5).max(500),
  tehsil: z.string().min(2),
  district: z.string().min(2),
  fatherName: z.string().min(2),
  fatherCnic: z.string().min(5).max(20),
  fatherMobile: z.string().optional().nullable(),
  fatherOccupation: z.string().optional().nullable(),
  guardianName: z.string().optional().nullable(),
  relationship: z.string().optional().nullable(),
  guardianMobile: z.string().optional().nullable(),
  matricBoard: z.string().optional().nullable(),
  matricRollNo: z.string().optional().nullable(),
  matricYear: z.string().optional().nullable(),
  totalMarks: z.string().optional().nullable(),
  obtainedMarks: z.string().optional().nullable(),
  percentage: z.string().optional().nullable()
}).passthrough();

// Escape user-provided text before putting it in an HTML email.
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

// --------------------------------------------------
// SUBMIT NEW ADMISSION APPLICATION
// --------------------------------------------------

router.post('/', asyncHandler(async (req, res) => {
  const data = application.parse(req.body);

  const draftToken = data.draftToken;
  delete data.draftToken;

  const reference =
    'GCT-' +
    new Date().getFullYear() +
    '-' +
    crypto.randomBytes(4).toString('hex').toUpperCase();

  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [result] = await conn.execute(
      `INSERT INTO admissions
       (reference, applicant_name, email, cnic,
        first_preference, status, payload_json)
       VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
      [
        reference,
        data.fullName,
        data.email,
        data.cnic,
        data.firstPreference,
        JSON.stringify(data)
      ]
    );

    if (draftToken) {
      await conn.execute(
        'DELETE FROM admission_drafts WHERE draft_token = ?',
        [draftToken]
      );
    }

    await conn.commit();

    res.status(201).json({
      message: 'Application submitted successfully and sent for admin approval.',
      reference,
      applicationId: result.insertId,
      status: 'pending'
    });

  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}));

// GET: Restore an existing admission draft.
router.get('/draft/:draftToken', asyncHandler(async (req, res) => {
  const { draftToken } = z.object({
    draftToken: z.string().uuid()
  }).parse(req.params);

  const [rows] = await pool.execute(
    `SELECT payload_json
     FROM admission_drafts
     WHERE draft_token = ?
     LIMIT 1`,
    [draftToken]
  );

  // No saved draft is normal for a first-time visitor.
  if (!rows.length) {
    return res.json({ payload: {} });
  }

  res.json({
    payload: readJson(rows[0].payload_json)
  });
}));

// --------------------------------------------------
// SAVE OR UPDATE ADMISSION DRAFT
// --------------------------------------------------

router.post('/draft', asyncHandler(async (req, res) => {
  const data = z.object({
    draftToken: z.string().uuid(),
    payload: z.record(z.string(), z.any())
  }).parse(req.body);

  await pool.execute(
    `INSERT INTO admission_drafts (draft_token, payload_json)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE
       payload_json = VALUES(payload_json),
       updated_at = CURRENT_TIMESTAMP`,
    [
      data.draftToken,
      JSON.stringify(data.payload)
    ]
  );

  res.status(200).json({
    message: 'Application draft saved successfully.',
    draftToken: data.draftToken
  });
}));

// --------------------------------------------------
// GET ADMISSION APPLICATIONS (ADMIN)
// --------------------------------------------------

router.get('/', authenticate, allowRoles('admin'), asyncHandler(async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status)
    ? req.query.status
    : null;

  const [rows] = await pool.execute(
    `SELECT
       a.id,
       a.reference,
       a.applicant_name,
       a.email,
       a.cnic,
       a.first_preference,
       a.status,
       a.submitted_at,
       a.payload_json,
       s.roll_number
     FROM admissions a
     LEFT JOIN students s ON s.admission_id = a.id
     ${status ? 'WHERE a.status = ?' : ''}
     ORDER BY a.submitted_at DESC
     LIMIT 500`,
    status ? [status] : []
  );

  res.json({
    applications: rows.map(row => ({
      ...row,
      payload: readJson(row.payload_json)
    }))
  });
}));

// --------------------------------------------------
// GET ONE ADMISSION APPLICATION
// --------------------------------------------------

router.get('/:id', authenticate, allowRoles('admin'), asyncHandler(async (req, res) => {
  const [rows] = await pool.execute(
    'SELECT * FROM admissions WHERE id = ?',
    [req.params.id]
  );

  if (!rows[0]) {
    throw new AppError(404, 'Application not found.');
  }

  const applicationData = {
    ...rows[0],
    payload: readJson(rows[0].payload_json)
  };

  delete applicationData.payload_json;

  res.json({
    application: applicationData
  });
}));

// --------------------------------------------------
// APPROVE OR REJECT ADMISSION
// --------------------------------------------------

router.post('/:id/decision', authenticate, allowRoles('admin'), asyncHandler(async (req, res) => {
  const { decision, department } = z.object({
    decision: z.enum(['approved', 'rejected']),
    department: z.string().max(100).optional()
  }).parse(req.body);

  const conn = await pool.getConnection();

  let responseData;

  try {
    await conn.beginTransaction();

    const [apps] = await conn.execute(
      'SELECT * FROM admissions WHERE id = ? FOR UPDATE',
      [req.params.id]
    );

    const app = apps[0];

    if (!app) {
      throw new AppError(404, 'Application not found.');
    }

    if (app.status !== 'pending') {
      throw new AppError(409, 'This application has already been processed.');
    }

    if (decision === 'rejected') {
      await conn.execute(
        `UPDATE admissions
         SET status = 'rejected',
             reviewed_by = ?,
             reviewed_at = NOW()
         WHERE id = ?`,
        [req.user.id, app.id]
      );

      await conn.commit();

      return res.json({
        message: 'Application rejected successfully.'
      });
    }

    const payload = readJson(app.payload_json);

    const identifier = 'GCT' + String(app.id).padStart(6, '0');

    // Check whether this email or roll number is already registered.
    const [existingUsers] = await conn.execute(
      `SELECT id, identifier, email
       FROM users
       WHERE identifier = ? OR email = ?
       LIMIT 1`,
      [identifier, app.email]
    );

    if (existingUsers.length) {
      throw new AppError(
        409,
        'A user account with this roll number or email already exists. Check the existing account before approving.'
      );
    }

    const temporaryPassword =
      crypto.randomBytes(10).toString('base64url') + 'A9!';

    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    const selectedDepartment =
      department || app.first_preference;

    const [userResult] = await conn.execute(
      `INSERT INTO users
       (role, identifier, full_name, email, phone,
        department, password_hash, must_change_password, status)
       VALUES ('student', ?, ?, ?, ?, ?, ?, 1, 'active')`,
      [
        identifier,
        app.applicant_name,
        app.email,
        payload.mobile || null,
        selectedDepartment,
        passwordHash
      ]
    );

    await conn.execute(
      `INSERT INTO students
       (user_id, roll_number, department, admission_id)
       VALUES (?, ?, ?, ?)`,
      [
        userResult.insertId,
        identifier,
        selectedDepartment,
        app.id
      ]
    );

    await conn.execute(
      `UPDATE admissions
       SET status = 'approved',
           reviewed_by = ?,
           reviewed_at = NOW()
       WHERE id = ?`,
      [req.user.id, app.id]
    );

    await conn.commit();

    responseData = {
      message: 'Admission approved and student account created.',
      account: {
        userId: userResult.insertId,
        rollNumber: identifier
      },
      emailSent: false,
      temporaryPassword,
      notice: 'Student account created. Email delivery is being checked.'
    };

  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }

  // Send email after the database transaction has completed.
  try {
    const result = await sendEmail({
      to: appEmailForNotification(req.body, responseData),
      subject: 'GCT Sahiwal admission approved',
      html: ''
    });
  } catch (error) {
    console.error('Admission email error:', error.message);
  }

  res.json(responseData);
}));

// --------------------------------------------------
// DELETE ADMISSION APPLICATION (ADMIN)
// --------------------------------------------------

router.delete('/:id', authenticate, allowRoles('admin'), asyncHandler(async (req, res) => {
  const id = z.string().regex(/^\d+$/).parse(req.params.id);

  const [result] = await pool.execute(
    'DELETE FROM admissions WHERE id = ?',
    [id]
  );

  if (result.affectedRows === 0) {
    throw new AppError(404, 'Admission application not found.');
  }

  res.json({
    message: 'Admission application deleted successfully.',
    deletedId: Number(id)
  });
}));

module.exports = router;
