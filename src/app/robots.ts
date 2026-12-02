import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/i18n';

// AI assistants are welcome to read public pages (Generative Engine Optimisation);
// customer pages, checkout, admin and APIs are excluded for everyone.
export default function robots(): MetadataRoute.Robots {
  const disallow = ['/admin', '/api/', '/en/result/', '/ar/result/', '/en/checkout/', '/ar/checkout/', '/en/order/', '/ar/order/'];
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow },
      { userAgent: ['GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended'], allow: '/', disallow },
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  };
}
