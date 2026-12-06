-- Delivery is always free (founder decision, 2026-12-07).
INSERT INTO settings (key, value) VALUES ('delivery_fee_jod', '0'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = '0'::jsonb, updated_at = now();
