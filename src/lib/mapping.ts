import 'server-only';
import { q } from './db';

// Hair ID → SKU rules. A pattern has the same four tokens as a Hair ID:
//   "O1 * * D2"  → oily scalp + hijab, any texture/thickness/porosity, high damage
// "?" matches one character, "*" matches anything within a token.

function tokenMatch(pattern: string, value: string): boolean {
  const re = new RegExp('^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
  return re.test(value);
}

export function patternMatches(pattern: string, hairId: string): boolean {
  const p = pattern.trim().split(/\s+/);
  const v = hairId.trim().split(/\s+/);
  if (p.length !== 4 || v.length !== 4) return false;
  return p.every((tok, i) => tokenMatch(tok, v[i]));
}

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
