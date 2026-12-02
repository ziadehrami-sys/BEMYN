export const LOCALES = ['en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export function isLocale(v: string | undefined | null): v is Locale {
  return !!v && (LOCALES as readonly string[]).includes(v);
}

export function dir(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

/** Pick the right field of a bilingual record: pick(row, 'name', 'ar') → row.name_ar */
export function pick(row: Record<string, unknown>, field: string, locale: Locale): string {
  const v = row[`${field}_${locale}`] ?? row[`${field}_en`];
  return typeof v === 'string' ? v : '';
}

export function siteUrl(): string {
  return (process.env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
}
