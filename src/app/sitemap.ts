import type { MetadataRoute } from 'next';
import { LOCALES, siteUrl } from '@/lib/i18n';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const paths = ['', '/hair-id', '/quick-order', '/range', '/thinking', '/science', '/faq', '/privacy'];
  return paths.flatMap((p) =>
    LOCALES.map((l) => ({
      url: `${base}/${l}${p}`,
      lastModified: new Date(),
      changeFrequency: p === '' ? ('weekly' as const) : ('monthly' as const),
      priority: p === '' ? 1 : p === '/hair-id' ? 0.9 : 0.6,
      alternates: { languages: Object.fromEntries(LOCALES.map((x) => [x, `${base}/${x}${p}`])) },
    })),
  );
}
