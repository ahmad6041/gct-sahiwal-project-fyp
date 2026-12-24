# Render deployment notes

Create a Render **Web Service** from this backend folder/repository. Build command: `npm install`; Start command: `npm start`; Health check path: `/api/health`.

Set environment variables in Render (never commit `.env`):
- `NODE_ENV=production`
- `JWT_SECRET` = random 32+ character secret
- `APP_ORIGIN` = the deployed frontend URL (comma-separated origins if needed)
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` = TiDB Cloud connection details
- `DB_SSL=true`
- `RESEND_API_KEY` and `MAIL_FROM` = optional email delivery

TiDB Cloud: create a **MySQL-compatible Starter** cluster, create a database named `gct_sahiwal`, and copy the connection host/user/password into Render environment variables. Enable TLS. Apply `database/schema.sql` from a local MySQL client or run `npm run db:init` locally with the same DB credentials.

Important: Render Free web services sleep after inactivity and have ephemeral local storage. This API stores persistent data only in TiDB. Free plans have quotas and can change; verify current limits before using.
