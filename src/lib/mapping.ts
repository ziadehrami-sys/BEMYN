import 'server-only';
import { q } from './db';

// Hair ID → SKU rules. A pattern has the same four tokens as a Hair ID:
//   "O1 * * D2"  → oily scalp + hijab, any texture/thickness/porosity, high damage
// "?" matches one character, "*" matches anything within a token.

import { patternMatches } from './mapping-pure';
import { recommendRoutine } from './routine';
import type { AnswerRecord } from './engine/types';

export { patternMatches };

export interface MappingRule {
  id: string;
  product_kind: string;
  pattern: string;
  sku: string;
  priority: number;
  active: boolean;
}

/** One SKU per product kind: the highest-priority active rule that matches. */
export async function resolveSkus(hairId: string): Promise<string[]> {
  const rules = await q<MappingRule>(
    'SELECT id, product_kind, pattern, sku, priority, active FROM id_mappings WHERE active ORDER BY priority DESC, created_at ASC',
  );
  const chosen = new Map<string, string>();
  for (const r of rules) {
    if (chosen.has(r.product_kind)) continue;
    if (patternMatches(r.pattern, hairId)) chosen.set(r.product_kind, r.sku);
  }
  return [...chosen.values()];
}

/**
 * The full routine for a Hair ID: the mapping's shampoo and conditioner, then the routine rules
 * (mask, leave-in, Hijab Scalp Care, Growth Serum) from what she told us and her goals.
 */
export async function routineSkus(hairId: string, answers: AnswerRecord[] = [], goals: string[] = []): Promise<string[]> {
  const mapped = (await resolveSkus(hairId))
    .filter((sku) => sku.startsWith('SH-') || sku.startsWith('CO-'))
    .map((sku) => ({ sku, kind: sku.startsWith('SH-') ? 'shampoo' : 'conditioner' }));
  return recommendRoutine({ hairId, mapped, answers, goals }).skus;
}
