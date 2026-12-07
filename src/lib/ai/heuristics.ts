// Keyword fallback for voice/typed notes when no AI key is configured. Weak on
// purpose (low reliability in settings) — it only shortens the questions a little.

import type { Dim, Evidence } from '../engine/types';

const RULES: { dim: Dim; cls: string; words: string[]; note_en: string; note_ar: string }[] = [
  { dim: 'scalp', cls: 'O', words: ['oily', 'greasy', 'دهني', 'دهنية', 'بيدهن', 'بتدهن', 'زيتي', 'زيتية', 'دهون'], note_en: 'You mentioned an oily or greasy scalp', note_ar: 'ذكرتِ إن فروتك دهنية' },
  { dim: 'scalp', cls: 'D', words: ['dry scalp', 'flaky', 'itchy', 'فروة ناشفة', 'فروة جافة', 'حكة', 'بتحكني', 'قشرة ناشفة'], note_en: 'You mentioned a dry or itchy scalp', note_ar: 'ذكرتِ إن فروتك ناشفة أو فيها حكة' },
  { dim: 'hijab', cls: '1', words: ['hijab', 'veil', 'محجبة', 'حجاب', 'بتحجب', 'متحجبة', 'لابسة حجاب', 'شيلة'], note_en: 'You mentioned wearing hijab', note_ar: 'ذكرتِ إنك بتلبسي حجاب' },
  { dim: 'texture', cls: 'C', words: ['curly', 'curls', 'coily', 'كيرلي', 'مجعد', 'مجعّد', 'كيرل', 'خشن ومجعد'], note_en: 'You described your hair as curly', note_ar: 'وصفتِ شعرك كيرلي' },
  { dim: 'texture', cls: 'W', words: ['wavy', 'waves', 'ويفي', 'مموج', 'مموّج', 'تموجات'], note_en: 'You described your hair as wavy', note_ar: 'وصفتِ شعرك مموّج' },
  { dim: 'texture', cls: 'S', words: ['straight', 'سترايت', 'ستريت', 'مسترسل', 'ناعم طبيعي', 'سايح'], note_en: 'You described your hair as straight', note_ar: 'وصفتِ شعرك ناعم مسترسل' },
  // Treatment history (bleach, keratin…) is not damage by itself: it triggers a follow-up instead (statements.ts).
  { dim: 'damage', cls: '2', words: ['breakage', 'breaks', 'snapping', 'متقصف', 'بتكسر', 'تكسّر', 'بيتقطع'], note_en: 'You mentioned breakage or split ends', note_ar: 'ذكرتِ تكسّر أو تقصّف' },
  { dim: 'damage', cls: '1', words: ['dye', 'colour', 'color', 'blow dry', 'straightener', 'صبغة', 'صابغة', 'سشوار', 'استشوار', 'مكواة', 'بيبي ليس', 'سيشوار'], note_en: 'You mentioned colour or heat styling', note_ar: 'ذكرتِ صبغة أو حرارة' },
];

export function keywordEvidence(text: string): Evidence[] {
  const t = text.toLowerCase();
  const out: Evidence[] = [];
  const now = new Date().toISOString();
  const seenDims = new Set<Dim>();
  for (const r of RULES) {
    if (seenDims.has(r.dim)) continue; // first (strongest) rule per dimension wins
    const hit = r.words.find((w) => t.includes(w.toLowerCase()));
    if (!hit) continue;
    seenDims.add(r.dim);
    const likelihood: Record<string, number> =
      r.dim === 'hijab'
        ? { '1': 0.9, '0': 0.05 }
        : r.dim === 'damage'
          ? r.cls === '2'
            ? { '0': 0.05, '1': 0.3, '2': 0.75 }
            : { '0': 0.15, '1': 0.6, '2': 0.3 }
          : Object.fromEntries(
              (r.dim === 'scalp' ? ['O', 'B', 'D'] : ['S', 'W', 'C']).map((c) => [c, c === r.cls ? 0.8 : 0.1]),
            );
    out.push({
      id: `kw:${r.dim}`,
      dim: r.dim,
      source: 'keywords',
      likelihood,
      reliability: 0.5,
      note_en: r.note_en,
      note_ar: r.note_ar,
      quote: hit,
      createdAt: now,
    });
  }
  return out;
}
