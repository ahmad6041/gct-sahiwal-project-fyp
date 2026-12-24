# GCT Sahiwal backend

Express + MySQL-compatible API for the existing GCT Sahiwal frontend. The API supports role-based login, account management, admission submission/review, student accounts, courses, attendance, notices and published results.

## Local setup (Windows)
1. Install Node.js 20+ and MySQL 8+ (or create a TiDB Cloud MySQL-compatible database).
2. Open a terminal in `backend/` and run `npm install`.
3. Copy `.env.example` to `.env`, then set your database credentials, a random `JWT_SECRET` (at least 32 characters), and the frontend origin. For the `npx serve . -l 3000` workflow, keep `http://localhost:3000` and `http://127.0.0.1:3000` in `APP_ORIGIN`.
4. Create the database `gct_sahiwal` in MySQL, then run `npm run db:init`.
5. Create the first administrator using `npm run admin:create`.
6. Run `npm run dev`; API health check: `http://localhost:5000/api/health`.

## Frontend
The frontend uses `js/api-client.js`. Configure `GCT_API_BASE_URL` at the top of that file when deployed. Login uses the MySQL-backed `/api/auth/login` endpoint. Dashboard entry validates the JWT against the API and enforces the selected role. Logout revokes the server-side session. Accounts marked `must_change_password` are redirected to `change-password.html` and must set a new password before entering a dashboard. The dashboard widgets still include legacy browser-seeded demonstration data and are not yet fully migrated to live database records; do not treat those widgets as real student or staff records.

## API routes
- `GET /api/health`
- `POST /api/auth/login` `{ role, identifier, password }`
- `GET /api/auth/me` (Bearer token)
- `POST /api/auth/change-password` (Bearer token)
- `POST /api/auth/logout` (authenticated; revokes the current server-side session)
- `GET/POST /api/users` (admin only; POST creates admin/teacher/student accounts)
- `PATCH /api/users/:id/status` (admin only)
- `POST /api/admissions` (public application submission)
- `GET /api/admissions?status=pending` (admin)
- `GET /api/admissions/:id` (admin)
- `POST /api/admissions/:id/decision` `{ decision: "approved"|"rejected", department? }` (admin)
- `GET /api/academic/students` (admin/teacher)
- `GET /api/academic/teachers` (admin)
- `GET/POST /api/academic/courses` (role protected)
- `POST /api/academic/attendance` (admin/assigned teacher)
- `GET /api/academic/attendance/me` (student)
- `GET/POST /api/academic/notices` (role protected; create admin only)
- `POST /api/academic/results` (admin; create/update and optionally publish a result)
- `GET /api/academic/results/me` (student, published results only)

## Authentication notes
- The first administrator is created interactively with `npm run admin:create`; no default password is shipped.
- Temporary accounts created by the admin account-management endpoint require a password change at first sign-in.
- `user_sessions` stores session IDs, expiry and revocation state. Re-run `npm run db:init` after updating an existing database so this table is created.

## Security notes
- No default admin password is included. Create the first admin yourself.
- Store secrets only in environment variables.
- Use HTTPS in deployment; never expose database credentials to frontend JavaScript.
- Configure exact frontend origins in `APP_ORIGIN`.
- Enable MFA for hosting/email accounts and keep regular encrypted database backups.
- The current admission endpoint accepts form text fields. Document file upload storage is not yet configured; do not assume uploaded files are stored.
- Free hosting is for prototype/testing only, not confidential live student records or production SLAs.
