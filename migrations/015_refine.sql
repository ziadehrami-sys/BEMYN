-- 2026-12-08: "Make it even more exact". After the result, a reading below 80% can be refined
-- with a few more questions; the Hair ID and routine are then recomputed.
ALTER TABLE diagnosis_sessions ADD COLUMN IF NOT EXISTS refine jsonb;
