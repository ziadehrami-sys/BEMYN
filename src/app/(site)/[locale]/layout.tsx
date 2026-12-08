import type { Viewport } from 'next';
import { Caladea, Readex_Pro, Source_Sans_3 } from 'next/font/google';
import { notFound } from 'next/navigation';
import '../../globals.css';
import '../../atelier.css';
import '../../lab.css';
import { Footer, Header, JsonLd } from '@/components/site/Chrome';
import ResumeBanner from '@/components/site/ResumeBanner';
import { getContent } from '@/lib/content';
import { dir, isLocale, Locale, siteUrl } from '@/lib/i18n';
import { getSettings } from '@/lib/settings';

const display = Caladea({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-display', display: 'swap' });
const body = Source_Sans_3({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const arabic = Readex_Pro({ subsets: ['arabic', 'latin'], variable: '--font-arabic', display: 'swap' });

export const dynamic = 'force-dynamic';

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  width: 'device-width',
  initialScale: 1,
};

export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale as Locale;
  if (!isLocale(locale)) notFound();
  const t = await getContent(locale);
  let contact = { email: 'hello@bemyn.com', whatsapp: '', instagram: '', tiktok: '' };
  try {
    const s = await getSettings();
    contact = { email: s.contact_email, whatsapp: s.contact_whatsapp, instagram: s.instagram_url, tiktok: s.tiktok_url };
  } catch {
    /* settings table not ready */
  }
  const base = siteUrl();
  return (
    <html lang={locale} dir={dir(locale)} className={`${display.variable} ${body.variable} ${arabic.variable}`}>
      <body>
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'bemyn',
            url: base,
            logo: `${base}/icon.svg`,
            description: t['seo.org_description'],
            areaServed: 'JO',
            sameAs: [contact.instagram, contact.tiktok].filter(Boolean),
          }}
        />
        <Header locale={locale} t={t} />
        <main id="main" tabIndex={-1}>{children}</main>
        <Footer locale={locale} t={t} contact={contact} />
        <ResumeBanner locale={locale} t={t} />
      </body>
    </html>
  );
}
