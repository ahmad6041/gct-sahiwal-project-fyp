
require('../config/env');

const pool = require('../config/db');

async function createSessionsTable() {
  try {
    const sql = `
      CREATE TABLE IF NOT EXISTS user_sessions (
        session_id CHAR(36) NOT NULL,
        user_id BIGINT UNSIGNED NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (session_id),
        KEY idx_user_sessions_user_id (user_id),
        KEY idx_user_sessions_expires_at (expires_at),
        CONSTRAINT fk_user_sessions_user
          FOREIGN KEY (user_id) REFERENCES users(id)
          ON DELETE CASCADE
      ) ENGINE=InnoDB
        DEFAULT CHARSET=utf8mb4
        COLLATE=utf8mb4_unicode_ci;
    `;

    await pool.query(sql);
    console.log('SUCCESS: user_sessions table is ready.');
  } catch (error) {
    console.error('Database error:', error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

createSessionsTable();
