# GCT Sahiwal — Real Authentication Setup

This implementation keeps the existing HTML/CSS/JavaScript frontend and uses the Express + MySQL API in `backend/` for authentication.

## 1. Configure the backend

1. Open a terminal in `gct-selfhost-build/backend`.
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Copy the example environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Edit `backend/.env`. Set the real MySQL password and a private random JWT secret of at least 32 characters. For local frontend hosting on port 3000, make sure this line is present:

   ```env
   APP_ORIGIN=http://localhost:3000,http://127.0.0.1:3000
   ```

   Never upload `.env` or share its passwords/secrets.

## 2. Prepare MySQL

The database and application user must exist. If they already exist, keep the current credentials in `.env`. Otherwise, sign in to MySQL as an administrator and run:

```sql
CREATE DATABASE IF NOT EXISTS gct_sahiwal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'gct_user'@'localhost' IDENTIFIED BY 'CHOOSE_A_STRONG_DATABASE_PASSWORD';
GRANT ALL PRIVILEGES ON gct_sahiwal.* TO 'gct_user'@'localhost';
FLUSH PRIVILEGES;
```

Then create/update the tables (including the new `user_sessions` table used for real logout):

```powershell
npm run db:init
```

This command is safe to re-run for the provided `CREATE TABLE IF NOT EXISTS` schema.

## 3. Create the first administrator only if one does not already exist

Check existing accounts in MySQL:

```sql
SELECT id, role, identifier, must_change_password, status FROM users;
```

If no administrator exists, run this from `backend/`:

```powershell
npm run admin:create
```

Enter an admin login ID, full name, email and a strong password when prompted. Do not create a duplicate administrator if one already exists.

## 4. Start both local servers

**Terminal 1 — API server** (working directory: `gct-selfhost-build/backend`):

```powershell
npm run dev
```

Expected message: `GCT API listening on 5000`.

Check the API in a browser:

`http://localhost:5000/api/health`

It should report `status: ok` and `database: connected`.

**Terminal 2 — frontend server** (working directory: the parent folder that contains `gct-selfhost-build`):

```powershell
npx serve . -l 3000
```

Open:

`http://localhost:3000/gct-selfhost-build/login.html`

If instead you start the frontend server inside the `gct-selfhost-build` folder, open `http://localhost:3000/login.html`.

Keep both terminals running while testing. Port 5000 is the API; port 3000 is the existing website.

## 5. Test authentication

1. Select Admin, Teacher or Student on the existing login page.
2. Enter the identifier and password for an account that exists in the MySQL `users` table.
3. A successful login stores the short-lived JWT in this browser tab's session storage and redirects to the selected role's dashboard.
4. A user with `must_change_password = 1` is redirected to `change-password.html` and must set a new password of at least 12 characters.
5. Sign out. The browser token is cleared and the matching database session is revoked.
6. Try opening the dashboard URL again. It should return to login.

## Important scope note

Authentication and role checks are backed by MySQL. Some existing dashboard widgets still use the original browser-seeded demonstration dataset. They are not yet fully connected to live MySQL records; do not enter or rely on real confidential student/staff records in those demo widgets until each module is migrated to the API.
