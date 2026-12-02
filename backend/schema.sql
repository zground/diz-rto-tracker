-- RTO Tracker Database Schema (fresh install)
-- Select the target database first (phpMyAdmin: click it; CLI: mysql -u user -p <db_name> < schema.sql).
-- Existing databases: run the files in migrations/ instead, oldest first.

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  employee_no   VARCHAR(50)  UNIQUE NOT NULL,
  email         VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  token_version INT UNSIGNED NOT NULL DEFAULT 0,  -- bumped on password reset; invalidates older JWTs
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS attendance (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  date       DATE NOT NULL,
  status     ENUM('IN_OFFICE','APPROVED_ABSENCE','BUSINESS_EVENT') NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY unique_user_date (user_id, date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS holidays (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL DEFAULT 0,   -- 0 = shared public holiday; real user IDs = personal
  date    DATE NOT NULL,
  name    VARCHAR(150) NOT NULL,
  kind    ENUM('REGULAR','SPECIAL','LOCAL') NOT NULL DEFAULT 'LOCAL', -- PH regular / special non-working / local or company
  UNIQUE KEY unique_user_date (user_id, date)
);

-- ─────────────────────────────────────────────────────────────────────────────
-- MIGRATION (existing databases only): run this once if upgrading from < 3.1.0
-- ALTER TABLE holidays
--   ADD COLUMN user_id INT NOT NULL DEFAULT 0 AFTER id,
--   DROP INDEX date,
--   ADD UNIQUE KEY unique_user_date (user_id, date);
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  token      VARCHAR(255) UNIQUE NOT NULL,  -- SHA-256 hex of the emailed token, never the raw token
  expires_at TIMESTAMP NOT NULL,
  used       TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Seed Philippine public holidays 2026
INSERT IGNORE INTO holidays (date, name, kind) VALUES
  ('2026-01-01', 'New Year''s Day', 'REGULAR'),
  ('2026-04-02', 'Maundy Thursday', 'REGULAR'),
  ('2026-04-03', 'Good Friday', 'REGULAR'),
  ('2026-04-04', 'Black Saturday', 'SPECIAL'),
  ('2026-04-09', 'Day of Valor (Araw ng Kagitingan)', 'REGULAR'),
  ('2026-05-01', 'Labor Day', 'REGULAR'),
  ('2026-06-12', 'Independence Day', 'REGULAR'),
  ('2026-08-21', 'Ninoy Aquino Day', 'SPECIAL'),
  ('2026-08-31', 'National Heroes Day', 'REGULAR'),
  ('2026-11-01', 'All Saints Day', 'SPECIAL'),
  ('2026-11-02', 'All Souls Day', 'SPECIAL'),
  ('2026-11-30', 'Bonifacio Day', 'REGULAR'),
  ('2026-12-08', 'Feast of the Immaculate Conception', 'SPECIAL'),
  ('2026-12-24', 'Christmas Eve', 'SPECIAL'),
  ('2026-12-25', 'Christmas Day', 'REGULAR'),
  ('2026-12-30', 'Rizal Day', 'REGULAR'),
  ('2026-12-31', 'New Year''s Eve', 'SPECIAL');

