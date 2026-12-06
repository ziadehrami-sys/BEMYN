-- 2026-12-07 (founder): no optional at-home tests. The tissue test and the thread test are
-- switched off; the thread comparison now lives in the help line of thickness_self.
-- Simulated on 2,000 realistic customers: about 1.4 fewer questions, accuracy within noise.
UPDATE questions SET active = false, updated_at = now() WHERE id IN ('scalp_tissue_test', 'thickness_thread');
UPDATE questions SET help_en = 'One hair, not how much hair you have. Picture a sewing thread: thinner is fine, about the same is medium, thicker is thick.', help_ar = 'شعرة وحدة، مش كمية الشعر. تخيّلي خيط خياطة: إذا أرفع منه فهي رفيعة، إذا قدّه فهي متوسطة، إذا أسمك منه فهي سميكة.', updated_at = now() WHERE id = 'thickness_self';
UPDATE questions SET prompt_en = 'Spray a little water on dry hair. After a few seconds, the water…', prompt_ar = 'رشّي شوية مي على شعر ناشف. بعد كم ثانية، المي…', updated_at = now() WHERE id = 'porosity_spray_test';
