-- Run this migration ONCE on your existing gct_sahiwal database.
-- It allows permanent account deletion while keeping attendance sessions and notices.
USE gct_sahiwal;

ALTER TABLE attendance_sessions
  DROP FOREIGN KEY fk_attendance_creator,
  MODIFY created_by BIGINT UNSIGNED NULL,
  ADD CONSTRAINT fk_attendance_creator
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE notices
  DROP FOREIGN KEY fk_notices_creator,
  MODIFY created_by BIGINT UNSIGNED NULL,
  ADD CONSTRAINT fk_notices_creator
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
