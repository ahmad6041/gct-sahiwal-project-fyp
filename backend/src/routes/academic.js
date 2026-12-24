const router = require('express').Router(); const { z } = require('zod'); const pool = require('../config/db'); const asyncHandler = require('../utils/async-handler'); const { authenticate, allowRoles } = require('../middleware/auth'); const { AppError } = require('../utils/errors'); router.use(authenticate);
// GET department cards with actual student counts

// GET ALL DEPARTMENTS WITH REAL STUDENT AND COURSE COUNTS
router.get(
  '/departments',
  allowRoles('admin'),
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(`
      SELECT
        d.id,
        d.code,
        d.name,
        (
          SELECT COUNT(*)
          FROM students s
          WHERE UPPER(TRIM(s.department)) IN (
            UPPER(d.code),
            UPPER(d.name)
          )
        ) AS student_count,
        (
          SELECT COUNT(*)
          FROM courses c
          WHERE UPPER(TRIM(c.department)) IN (
            UPPER(d.code),
            UPPER(d.name)
          )
        ) AS course_count
      FROM departments d
      ORDER BY d.name
    `);

    res.json({
      departments: rows.map(d => ({
        ...d,
        id: Number(d.id),
        student_count: Number(d.student_count),
        course_count: Number(d.course_count)
      }))
    });
  })
);

router.get('/students', allowRoles('admin', 'teacher'), asyncHandler(async (req, res) => { const [rows] = await pool.execute('SELECT s.id,s.roll_number,s.department,s.semester,s.section,u.full_name,u.email,u.phone,u.status FROM students s JOIN users u ON u.id=s.user_id ORDER BY u.full_name LIMIT 500'); res.json({ students: rows }); }));
router.get('/teachers', allowRoles('admin'), asyncHandler(async (req, res) => { const [rows] = await pool.execute("SELECT id,identifier,full_name,email,phone,department,status FROM users WHERE role='teacher' ORDER BY full_name"); res.json({ teachers: rows }); }));
router.get('/courses', allowRoles('admin', 'teacher', 'student'), asyncHandler(async (req, res) => { let sql = 'SELECT c.*,u.full_name AS teacher_name FROM courses c LEFT JOIN users u ON u.id=c.teacher_user_id'; let args = []; if (req.user.role === 'teacher') { sql += ' WHERE c.teacher_user_id=?'; args = [req.user.id]; } if (req.user.role === 'student') { sql += ' JOIN students s ON s.department=c.department AND s.user_id=?'; args = [req.user.id]; } const [rows] = await pool.execute(sql + ' ORDER BY c.course_name', args); res.json({ courses: rows }); }));

// GET ALL RESULTS — ADMIN
router.get(
  '/results',
  allowRoles('admin'),
  asyncHandler(async (req, res) => {
    const [rows] = await pool.execute(`
      SELECT
        r.id,
        r.student_id,
        r.course_id,
        r.mid_marks,
        r.final_marks,
        r.grade,
        r.published,
        r.published_at,

        u.full_name AS student_name,
        s.roll_number,

        c.course_code,
        c.course_name

      FROM results r

      JOIN students s
        ON s.id = r.student_id

      JOIN users u
        ON u.id = s.user_id

      JOIN courses c
        ON c.id = r.course_id

      ORDER BY u.full_name, c.course_name
      LIMIT 1000
    `);

    res.json({
      results: rows
    });
  })
);

router.post('/courses', allowRoles('admin'), asyncHandler(async (req, res) => { const d = z.object({ courseCode: z.string().min(2), courseName: z.string().min(2), department: z.string().min(2), semester: z.number().int().min(1).max(8), teacherUserId: z.number().int().positive().optional() }).parse(req.body); const [r] = await pool.execute('INSERT INTO courses(course_code,course_name,department,semester,teacher_user_id) VALUES(?,?,?,?,?)', [d.courseCode, d.courseName, d.department, d.semester, d.teacherUserId || null]); res.status(201).json({ id: r.insertId, message: 'Course created.' }); }));

// GET ATTENDANCE RECORDS — ADMIN AND TEACHER

router.get(
  '/attendance',
  allowRoles('admin', 'teacher'),
  asyncHandler(async (req, res) => {
    let sql = `
      SELECT
        a.id AS session_id,
        a.course_id,
        a.class_date,
        c.course_name,
        m.student_id,
        m.status,
        u.full_name AS student_name,
        s.roll_number
      FROM attendance_sessions a
      JOIN courses c ON c.id = a.course_id
      LEFT JOIN attendance_marks m ON m.session_id = a.id
      LEFT JOIN students s ON s.id = m.student_id
      LEFT JOIN users u ON u.id = s.user_id
    `;

    const params = [];

    if (req.user.role === 'teacher') {
      sql += ' WHERE c.teacher_user_id = ?';
      params.push(req.user.id);
    }

    sql += ' ORDER BY a.class_date DESC, c.course_name, u.full_name';

    const [rows] = await pool.execute(sql, params);
    const sessions = new Map();

    for (const row of rows) {
      if (!sessions.has(row.session_id)) {
        sessions.set(row.session_id, {
          id: Number(row.session_id),
          courseId: Number(row.course_id),
          courseName: row.course_name,
          date: row.class_date,
          present: 0,
          absent: 0,
          late: 0,
          total: 0
        });
      }

      const session = sessions.get(row.session_id);

      if (row.student_id !== null) {
        session.total++;

        if (row.status === 'present') session.present++;
        if (row.status === 'absent') session.absent++;
        if (row.status === 'late') session.late++;
      }
    }

    res.json({
      attendance: Array.from(sessions.values())
    });
  })
);


router.post('/attendance', allowRoles('admin', 'teacher'), asyncHandler(async (req, res) => { const d = z.object({ courseId: z.number().int().positive(), classDate: z.string().min(8), marks: z.array(z.object({ studentId: z.number().int().positive(), status: z.enum(['present', 'absent', 'late']) })).min(1) }).parse(req.body); if (req.user.role === 'teacher') { const [c] = await pool.execute('SELECT id FROM courses WHERE id=? AND teacher_user_id=?', [d.courseId, req.user.id]); if (!c.length) throw new AppError(403, 'You are not assigned to this course.'); } const conn = await pool.getConnection(); try { await conn.beginTransaction(); const [r] = await conn.execute('INSERT INTO attendance_sessions(course_id,class_date,created_by) VALUES(?,?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)', [d.courseId, d.classDate, req.user.id]); for (const m of d.marks) { await conn.execute('INSERT INTO attendance_marks(session_id,student_id,status) VALUES(?,?,?) ON DUPLICATE KEY UPDATE status=VALUES(status)', [r.insertId, m.studentId, m.status]); } await conn.commit(); res.status(201).json({ message: 'Attendance saved.', sessionId: r.insertId }); } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); } }));
router.get('/attendance/me', allowRoles('student'), asyncHandler(async (req, res) => { const [rows] = await pool.execute('SELECT a.class_date,c.course_name,m.status FROM attendance_marks m JOIN attendance_sessions a ON a.id=m.session_id JOIN courses c ON c.id=a.course_id JOIN students s ON s.id=m.student_id WHERE s.user_id=? ORDER BY a.class_date DESC LIMIT 100', [req.user.id]); res.json({ attendance: rows }); }));
router.post('/notices', allowRoles('admin'), asyncHandler(async (req, res) => { const d = z.object({ title: z.string().min(3).max(180), body: z.string().min(3), audience: z.enum(['all', 'admin', 'teacher', 'student']) }).parse(req.body); const [r] = await pool.execute('INSERT INTO notices(title,body,audience,created_by) VALUES(?,?,?,?)', [d.title, d.body, d.audience, req.user.id]); res.status(201).json({ id: r.insertId, message: 'Notice published.' }); }));
router.get('/notices', allowRoles('admin', 'teacher', 'student'), asyncHandler(async (req, res) => { const [rows] = await pool.execute("SELECT id,title,body,audience,created_at FROM notices WHERE audience='all' OR audience=? ORDER BY created_at DESC LIMIT 100", [req.user.role]); res.json({ notices: rows }); }));
router.post('/results', allowRoles('admin'), asyncHandler(async (req, res) => { const d = z.object({ studentId: z.number().int().positive(), courseId: z.number().int().positive(), midMarks: z.number().min(0).max(100).nullable().optional(), finalMarks: z.number().min(0).max(100).nullable().optional(), grade: z.string().max(5).optional(), published: z.boolean().default(false) }).parse(req.body); const [r] = await pool.execute('INSERT INTO results(student_id,course_id,mid_marks,final_marks,grade,published,published_at) VALUES(?,?,?,?,?,?,IF(?,NOW(),NULL)) ON DUPLICATE KEY UPDATE mid_marks=VALUES(mid_marks),final_marks=VALUES(final_marks),grade=VALUES(grade),published=VALUES(published),published_at=IF(VALUES(published)=1,COALESCE(published_at,NOW()),NULL)', [d.studentId, d.courseId, d.midMarks ?? null, d.finalMarks ?? null, d.grade || null, d.published, d.published]); res.status(201).json({ message: 'Result saved.', id: r.insertId }); }));
router.get('/results/me', allowRoles('student'), asyncHandler(async (req, res) => { const [rows] = await pool.execute('SELECT c.course_code,c.course_name,r.mid_marks,r.final_marks,r.grade,r.published_at FROM results r JOIN students s ON s.id=r.student_id JOIN courses c ON c.id=r.course_id WHERE s.user_id=? AND r.published=1 ORDER BY c.course_name', [req.user.id]); res.json({ results: rows }); }));
// GET ALL DEPARTMENTS WITH REAL STUDENT AND COURSE COUNTS
router.get(
    '/departments',
    allowRoles('admin'),
    asyncHandler(async (req, res) => {

        const [rows] = await pool.execute(`
            SELECT
                d.id,
                d.code,
                d.name,

                (
                    SELECT COUNT(*)
                    FROM students s
                    WHERE UPPER(TRIM(s.department)) IN (
                        UPPER(d.code),
                        UPPER(d.name)
                    )
                ) AS student_count,

                (
                    SELECT COUNT(*)
                    FROM courses c
                    WHERE UPPER(TRIM(c.department)) IN (
                        UPPER(d.code),
                        UPPER(d.name)
                    )
                ) AS course_count

            FROM departments d
            ORDER BY d.name
        `);

        res.json({
            departments: rows.map(d => ({
                ...d,
                id: Number(d.id),
                student_count: Number(d.student_count),
                course_count: Number(d.course_count)
            }))
        });
    })
);
// ADD DEPARTMENT
router.post(
    '/departments',
    allowRoles('admin'),
    asyncHandler(async (req, res) => {

        const data = z.object({
            code: z.string()
                .trim()
                .min(2)
                .max(40)
                .regex(/^[A-Za-z0-9_-]+$/),

            name: z.string()
                .trim()
                .min(2)
                .max(120)
        }).parse(req.body);

        const [result] = await pool.execute(
            `INSERT INTO departments (code, name)
             VALUES (?, ?)`,
            [
                data.code.toUpperCase(),
                data.name
            ]
        );

        res.status(201).json({
            message: 'Department created successfully.',
            id: result.insertId
        });
    })
);


// EDIT DEPARTMENT
router.put(
    '/departments/:id',
    allowRoles('admin'),
    asyncHandler(async (req, res) => {

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError(400, 'Invalid department ID.');
        }

        const data = z.object({
            name: z.string().trim().min(2).max(120)
        }).parse(req.body);

        const [result] = await pool.execute(
            `UPDATE departments
             SET name = ?
             WHERE id = ?`,
            [data.name, id]
        );

        if (!result.affectedRows) {
            throw new AppError(404, 'Department not found.');
        }

        res.json({
            message: 'Department updated successfully.'
        });
    })
);


// PERMANENTLY DELETE DEPARTMENT
router.delete(
    '/departments/:id',
    allowRoles('admin'),
    asyncHandler(async (req, res) => {

        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            throw new AppError(400, 'Invalid department ID.');
        }

        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            const [departments] = await connection.execute(
                `SELECT id, code, name
                 FROM departments
                 WHERE id = ?
                 FOR UPDATE`,
                [id]
            );

            if (!departments.length) {
                throw new AppError(404, 'Department not found.');
            }

            const department = departments[0];

            // Check for students assigned to this department.
            const [students] = await connection.execute(
                `SELECT COUNT(*) AS total
                 FROM students
                 WHERE UPPER(TRIM(department)) IN (?, ?)`,
                [
                    department.code.toUpperCase(),
                    department.name.toUpperCase()
                ]
            );

            // Check for courses assigned to this department.
            const [courses] = await connection.execute(
                `SELECT COUNT(*) AS total
                 FROM courses
                 WHERE UPPER(TRIM(department)) IN (?, ?)`,
                [
                    department.code.toUpperCase(),
                    department.name.toUpperCase()
                ]
            );

            const studentCount = Number(students[0].total);
            const courseCount = Number(courses[0].total);

            if (studentCount > 0 || courseCount > 0) {
                throw new AppError(
                    409,
                    `Cannot delete this department. It has ${studentCount} student(s) and ${courseCount} course(s). Reassign or remove those records first.`
                );
            }

            await connection.execute(
                `DELETE FROM departments WHERE id = ?`,
                [id]
            );

            await connection.commit();

            res.json({
                message: 'Department permanently deleted.'
            });

        } catch (error) {
            await connection.rollback();
            throw error;

        } finally {
            connection.release();
        }
    })
);
// DELETE ATTENDANCE RECORD
router.delete(
  '/attendance/:sessionId',
  allowRoles('admin'),
  asyncHandler(async (req, res) => {
    const sessionId = Number(req.params.sessionId);

    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError(400, 'Invalid attendance ID.');
    }

    const [result] = await pool.execute(
      'DELETE FROM attendance_sessions WHERE id = ?',
      [sessionId]
    );

    if (result.affectedRows === 0) {
      throw new AppError(404, 'Attendance record not found.');
    }

    res.json({
      message: 'Attendance record deleted successfully.'
    });
  })
);

// ADD DEPARTMENT
router.post(
  '/departments',
  allowRoles('admin'),
  asyncHandler(async (req, res) => {
    const data = z.object({
      code: z.string().trim().min(2).max(40),
      name: z.string().trim().min(2).max(160)
    }).parse(req.body);

    const [existing] = await pool.execute(
      'SELECT id FROM departments WHERE code = ? OR name = ? LIMIT 1',
      [data.code, data.name]
    );

    if (existing.length) {
      throw new AppError(409, 'Department code or name already exists.');
    }

    const [result] = await pool.execute(
      'INSERT INTO departments (code, name) VALUES (?, ?)',
      [data.code, data.name]
    );

    res.status(201).json({
      id: result.insertId,
      message: 'Department created successfully.'
    });
  })
);

// UPDATE DEPARTMENT
router.put(
  '/departments/:id',
  allowRoles('admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, 'Invalid department ID.');
    }

    const data = z.object({
      name: z.string().trim().min(2).max(160)
    }).parse(req.body);

    const [result] = await pool.execute(
      'UPDATE departments SET name = ? WHERE id = ?',
      [data.name, id]
    );

    if (!result.affectedRows) {
      throw new AppError(404, 'Department not found.');
    }

    res.json({ message: 'Department updated successfully.' });
  })
);

// PERMANENTLY DELETE DEPARTMENT
router.delete(
  '/departments/:id',
  allowRoles('admin'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError(400, 'Invalid department ID.');
    }

    const [departments] = await pool.execute(
      'SELECT id, name, code FROM departments WHERE id = ?',
      [id]
    );

    if (!departments.length) {
      throw new AppError(404, 'Department not found.');
    }

    const department = departments[0];

    const [students] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM students
       WHERE UPPER(TRIM(department)) IN (?, ?)`,
      [department.code.toUpperCase(), department.name.toUpperCase()]
    );

    const [courses] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM courses
       WHERE UPPER(TRIM(department)) IN (?, ?)`,
      [department.code.toUpperCase(), department.name.toUpperCase()]
    );

    const studentCount = Number(students[0].total);
    const courseCount = Number(courses[0].total);

    if (studentCount > 0 || courseCount > 0) {
      throw new AppError(
        409,
        `Cannot delete this department. It has ${studentCount} students and ${courseCount} courses assigned.`
      );
    }

    await pool.execute(
      'DELETE FROM departments WHERE id = ?',
      [id]
    );

    res.json({
      message: 'Department permanently deleted.'
    });
  })
);

module.exports = router;
