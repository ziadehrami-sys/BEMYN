import 'server-only';
import type { Metadata } from 'next';
import { one } from './db';
import { Locale, LOCALES, siteUrl } from './i18n';

export async function pageMetadata(path: string, locale: Locale, fallback?: { title: string; description: string }): Promise<Metadata> {
  let row: { title: string; description: string; og_image: string | null; noindex: boolean } | null = null;
  try {
    row = await one('SELECT title, description, og_image, noindex FROM seo_pages WHERE path = $1 AND locale = $2', [path, locale]);
  } catch {
    row = null;
  }
  const title = row?.title ?? fallback?.title ?? 'bemyn';
  const description = row?.description ?? fallback?.description ?? '';
  const base = siteUrl();
  const suffix = path === '/' ? '' : path;
  const languages = Object.fromEntries(LOCALES.map((l) => [l, `${base}/${l}${suffix}`]));
  return {
    metadataBase: new URL(base),
    title,
    description,
    alternates: { canonical: `${base}/${locale}${suffix}`, languages: { ...languages, 'x-default': `${base}/en${suffix}` } },
    openGraph: {
      title,
      description,
      url: `${base}/${locale}${suffix}`,
      siteName: 'bemyn',
      locale: locale === 'ar' ? 'ar_JO' : 'en_US',
      type: 'website',
      images: row?.og_image ? [{ url: row.og_image }] : undefined,
    },
    twitter: { card: 'summary_large_image', title, description },
    robots: row?.noindex ? { index: false, follow: false } : { index: true, follow: true },
  };
}
