-- 2026-12-08: Quick order. She sets her own six readings instead of answering the fitting.
ALTER TABLE diagnosis_sessions DROP CONSTRAINT IF EXISTS diagnosis_sessions_path_check;
ALTER TABLE diagnosis_sessions ADD CONSTRAINT diagnosis_sessions_path_check CHECK (path IN ('ai', 'quiz', 'quick'));
