-- The answer cache from 008 is not wanted: Ask AI keeps only devices and question counts.
-- 008 is already applied, so it is removed here instead of being edited.
DROP TABLE IF EXISTS assistant_answer_cache;
ALTER TABLE assistant_requests DROP COLUMN IF EXISTS cached;
