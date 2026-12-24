
const router = require('express').Router();
const { z } = require('zod');
const pool = require('../config/db');
const asyncHandler = require('../utils/async-handler');
const { authenticate, allowRoles } = require('../middleware/auth');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const uploadDir = path.resolve(__dirname, '../../uploads/notices');
fs.mkdirSync(uploadDir, { recursive: true });

const allowedTypes = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/jpeg',
  'image/png'
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: {
    files: 5,
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (_req, file, cb) => {
    if (!allowedTypes.has(file.mimetype)) {
      return cb(new Error('Only PDF, DOC, DOCX, JPG and PNG files are allowed.'));
    }
    cb(null, true);
  }
});

function removeUploadedFiles(files = []) {
  for (const file of files) {
    fs.promises.unlink(file.path).catch(() => {});
  }
}

// PUBLIC: display published notices and their attachments.

// PUBLIC: only notices intended for everyone.
router.get('/public', asyncHandler(async (req, res) => {
  const [notices] = await pool.execute(
    `SELECT id, title, body, audience, priority, created_at
     FROM notices
     WHERE audience = 'all'
     ORDER BY created_at DESC, id DESC
     LIMIT 100`
  );

  const noticeIds = notices.map(notice => notice.id);

  let attachments = [];

  if (noticeIds.length) {
    const placeholders = noticeIds.map(() => '?').join(',');

    const [rows] = await pool.execute(
      `SELECT id, notice_id, original_name
       FROM notice_attachments
       WHERE notice_id IN (${placeholders})
       ORDER BY id`,
      noticeIds
    );

    attachments = rows;
  }

  const grouped = {};

  for (const file of attachments) {
    if (!grouped[file.notice_id]) {
      grouped[file.notice_id] = [];
    }

    grouped[file.notice_id].push({
      id: file.id,
      name: file.original_name,
      url: `/api/notices/public/${file.id}/download`
    });
  }

  res.json({
    notices: notices.map(notice => ({
      ...notice,
      attachments: grouped[notice.id] || []
    }))
  });
}));


// PUBLIC: download an attachment by its database record.
router.get('/public/:attachmentId/download', asyncHandler(async (req, res) => {
  const id = z.string().regex(/^\d+$/).parse(req.params.attachmentId);

  const [rows] = await pool.execute(
    `SELECT original_name, stored_name, mime_type
     FROM notice_attachments
     WHERE id = ?`,
    [id]
  );

  if (!rows.length) {
    return res.status(404).json({ error: 'Attachment not found.' });
  }

  const file = rows[0];
  const filePath = path.join(uploadDir, path.basename(file.stored_name));

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File is missing from storage.' });
  }

  res.download(filePath, file.original_name);
}));

// STUDENT AND TEACHER: get notices for the logged-in user.
router.get(
  '/my',
  authenticate,
  allowRoles('student', 'teacher'),
  asyncHandler(async (req, res) => {
    const audience = req.user.role;

    const [notices] = await pool.execute(
      `SELECT id, title, body, audience, priority, created_at
       FROM notices
       WHERE audience IN ('all', ?)
       ORDER BY created_at DESC, id DESC
       LIMIT 100`,
      [audience]
    );

    const ids = notices.map(n => n.id);
    let attachments = [];

    if (ids.length) {
      const placeholders = ids.map(() => '?').join(',');

      const [rows] = await pool.execute(
        `SELECT id, notice_id, original_name
         FROM notice_attachments
         WHERE notice_id IN (${placeholders})
         ORDER BY id`,
        ids
      );

      attachments = rows;
    }

    const grouped = {};

    for (const file of attachments) {
      if (!grouped[file.notice_id]) {
        grouped[file.notice_id] = [];
      }

      grouped[file.notice_id].push({
        id: file.id,
        name: file.original_name,
        url: `/api/notices/public/${file.id}/download`
      });
    }

    res.json({
      notices: notices.map(n => ({
        ...n,
        attachments: grouped[n.id] || []
      }))
    });
  })
);

// All routes below require an administrator.
router.use(authenticate, allowRoles('admin'));

// ADMIN: list notices with attachments.
router.get('/', asyncHandler(async (req, res) => {
  const [notices] = await pool.execute(
    `SELECT n.id, n.title, n.body, n.audience, n.priority,
            n.created_at, n.created_by, u.full_name AS author
     FROM notices n
     LEFT JOIN users u ON u.id = n.created_by
     ORDER BY n.created_at DESC, n.id DESC
     LIMIT 500`
  );

  const [attachments] = await pool.execute(
    `SELECT id, notice_id, original_name, file_size
     FROM notice_attachments
     ORDER BY id`
  );

  const grouped = {};
  for (const file of attachments) {
    if (!grouped[file.notice_id]) grouped[file.notice_id] = [];
    grouped[file.notice_id].push(file);
  }

  res.json({
    notices: notices.map(n => ({
      ...n,
      attachments: grouped[n.id] || []
    }))
  });
}));

// ADMIN: publish a notice with optional attachments.
router.post('/', (req, res, next) => {
  upload.array('attachments', 5)(req, res, error => {
    if (error) {
      removeUploadedFiles(req.files || []);
      return res.status(400).json({ error: error.message });
    }
    next();
  });
}, asyncHandler(async (req, res) => {
  let connection;

  try {
    const data = z.object({
      title: z.string().trim().min(2).max(180),
      body: z.string().trim().min(2).max(10000),
      audience: z.enum(['all', 'student', 'teacher']),
      priority: z.enum(['normal', 'high']).default('normal')
    }).parse(req.body);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [result] = await connection.execute(
      `INSERT INTO notices
         (title, body, audience, priority, created_by)
       VALUES (?, ?, ?, ?, ?)`,
      [data.title, data.body, data.audience, data.priority, req.user.id]
    );

    for (const file of req.files || []) {
      await connection.execute(
        `INSERT INTO notice_attachments
           (notice_id, original_name, stored_name, mime_type, file_size)
         VALUES (?, ?, ?, ?, ?)`,
        [
          result.insertId,
          file.originalname,
          file.filename,
          file.mimetype,
          file.size
        ]
      );
    }

    await connection.commit();

    res.status(201).json({
      message: 'Notice published successfully.',
      noticeId: result.insertId,
      attachmentCount: (req.files || []).length
    });
  } catch (error) {
    if (connection) await connection.rollback();
    removeUploadedFiles(req.files || []);
    throw error;
  } finally {
    if (connection) connection.release();
  }
}));

// ADMIN: permanently delete a notice and its attachment records.
router.delete('/:id', asyncHandler(async (req, res) => {
  const id = z.string().regex(/^\d+$/).parse(req.params.id);

  const [files] = await pool.execute(
    'SELECT stored_name FROM notice_attachments WHERE notice_id = ?',
    [id]
  );

  const [result] = await pool.execute(
    'DELETE FROM notices WHERE id = ?',
    [id]
  );

  if (!result.affectedRows) {
    return res.status(404).json({ error: 'Notice not found.' });
  }

  for (const file of files) {
    const filePath = path.join(uploadDir, path.basename(file.stored_name));
    fs.promises.unlink(filePath).catch(() => {});
  }

  res.json({ message: 'Notice deleted successfully.' });
}));

module.exports = router;
