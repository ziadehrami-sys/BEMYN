import 'server-only';
import { cache } from 'react';
import { q } from './db';
import type { Locale } from './i18n';
import defaults from '../../data/content.json';

type Dict = Record<string, string>;
const DEFAULTS = defaults as Record<string, { en: string; ar: string }>;

/**
 * All site copy lives in content_blocks (editable in Admin → Content). Anything
 * missing in the database falls back to data/content.json so the site never
 * shows an empty key.
 */
export const getContent = cache(async (locale: Locale): Promise<Dict> => {
  const out: Dict = {};
  for (const [k, v] of Object.entries(DEFAULTS)) out[k] = v[locale] ?? v.en;
  try {
    const rows = await q<{ key: string; value: string }>(
      'SELECT key, value FROM content_blocks WHERE locale = $1',
      [locale],
    );
    for (const r of rows) if (r.value?.trim()) out[r.key] = r.value;
  } catch {
    // Database not ready yet: defaults are enough to render.
  }
  return out;
});

export function contentKeys(): string[] {
  return Object.keys(DEFAULTS);
}

export function contentDefault(key: string, locale: Locale): string {
  return DEFAULTS[key]?.[locale] ?? '';
}
