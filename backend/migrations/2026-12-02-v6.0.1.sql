-- RTO Tracker v6.0.1 migration. Run ONCE on an existing database, AFTER a backup
-- and BEFORE deploying the v6.0.1 backend (the new code reads holidays.kind).
-- Select the target database first; this file has no USE statement on purpose.

-- 1. Holiday kind, following the PH classification:
--    REGULAR = regular holiday, SPECIAL = special non-working day,
--    LOCAL   = city, company or other personal holiday.
ALTER TABLE holidays
  ADD COLUMN kind ENUM('REGULAR','SPECIAL','LOCAL') NOT NULL DEFAULT 'LOCAL' AFTER name;

-- 2. Classify existing rows by name. Shared rows (user_id 0) that are not regular
--    are special non-working days; unknown personal rows stay LOCAL.
UPDATE holidays SET kind = CASE
  WHEN name REGEXP 'new year''s day|maundy|good friday|kagitingan|valor|labou?r day|independence|heroes day|bonifacio|christmas day|rizal|eid|fitr|adha|sacrifice'
    THEN 'REGULAR'
  WHEN user_id = 0
    OR name REGEXP 'chinese new year|lunar new year|black saturday|ninoy|all saints|all souls|immaculate|christmas eve|new year''s eve|edsa|asean'
    THEN 'SPECIAL'
  ELSE 'LOCAL'
END;
