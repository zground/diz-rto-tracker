-- RTO Tracker v6.0.0 migration. Run ONCE on an existing database, AFTER a backup
-- and BEFORE deploying the v6.0.0 backend (the new code reads users.token_version).
-- Select the target database first; this file has no USE statement on purpose.

-- 1. Business Event attendance status (counts like IN_OFFICE).
ALTER TABLE attendance
  MODIFY status ENUM('IN_OFFICE','APPROVED_ABSENCE','BUSINESS_EVENT') NOT NULL;

-- 2. Session version: a password reset bumps it, signing out older sessions.
ALTER TABLE users
  ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 0 AFTER password_hash;

-- 3. Reset tokens are now stored as SHA-256 hashes. Outstanding raw tokens can no
--    longer match, so retire them (they expire within an hour anyway).
UPDATE password_reset_tokens SET used = 1 WHERE used = 0;
