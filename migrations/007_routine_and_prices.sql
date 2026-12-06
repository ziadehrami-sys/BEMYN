-- Approved 2026-12-06: the hijab question is yes or no. "Sometimes" is removed; anyone who
-- wears hijab answers yes and gets the hijab formula and the hijabi spray.
UPDATE questions SET options = '[{"id": "daily", "label_en": "Yes", "label_ar": "آه", "likelihoods": {"hijab": {"0": 0.015, "1": 0.98}}}, {"id": "no", "label_en": "No", "label_ar": "لا", "likelihoods": {"hijab": {"0": 0.985, "1": 0.02}}}]'::jsonb,
  help_en = 'It changes how your roots live every day, so it goes into your formula.',
  help_ar = 'هاد بيغيّر يوم جذورك كلّه، فبيدخل بتركيبتك.', updated_at = now()
 WHERE id = 'hijab_cover';

-- Prices (JOD): shampoo and conditioner 23, mask 26, leave-in 17, hijabi spray 17, growth tonic 29.
UPDATE products SET price_jod = 23, updated_at = now() WHERE kind IN ('shampoo', 'conditioner');

INSERT INTO products (sku, kind, name_en, name_ar, size_ml, price_jod, image_url) VALUES
  ('MK-01', 'mask', 'Hair Mask', 'ماسك الشعر', 250, 26, NULL),
  ('LI-01', 'leave_in', 'Leave-in', 'ليف إن', 150, 17, NULL),
  ('HJ-01', 'other', 'Hijabi Spray', 'سبراي المحجبات', 150, 17, NULL),
  ('GT-01', 'serum', 'Growth Tonic', 'تونك النمو', 100, 29, NULL)
ON CONFLICT (sku) DO UPDATE SET price_jod = EXCLUDED.price_jod, updated_at = now();

-- The routine around the two named bottles:
--   leave-in for everyone · hijabi spray when she wears hijab ·
--   mask for fine hair (thickness 1), curly hair (C) or high damage (D2).
-- The growth tonic has no automatic rule; she can add it herself.
INSERT INTO id_mappings (product_kind, pattern, sku, priority, note)
SELECT v.kind, v.pattern, v.sku, v.priority, v.note
  FROM (VALUES
    ('leave_in', '* * * *', 'LI-01', 10, 'Every customer'),
    ('hijabi', '?1 * * *', 'HJ-01', 10, 'Wears hijab'),
    ('mask', '* ?1 * *', 'MK-01', 10, 'Fine hair'),
    ('mask', '* C? * *', 'MK-01', 10, 'Curly hair'),
    ('mask', '* * * D2', 'MK-01', 10, 'High damage')
  ) AS v(kind, pattern, sku, priority, note)
 WHERE NOT EXISTS (SELECT 1 FROM id_mappings m WHERE m.product_kind = v.kind AND m.pattern = v.pattern);
