import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import { getContent } from '@/lib/content';
import { Locale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { getSettings } from '@/lib/settings';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/faq', locale);
}

export default async function Faq({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  let email = 'hello@bemyn.com';
  try {
    email = (await getSettings()).contact_email || email;
  } catch {
    /* settings table not ready */
  }
  // FAQ items are content keys faq.q1/faq.a1 … add more pairs in Admin → Content.
  const items: { q: string; a: string }[] = [];
  for (let i = 1; i <= 30; i++) {
    const qn = t[`faq.q${i}`];
    const an = t[`faq.a${i}`];
    if (qn && an) items.push({ q: qn, a: an });
  }
  return (
    <div className="atelier f-page">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: locale,
          mainEntity: items.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
        }}
      />
      <div className="f-grid">
        <header className="f-head">
          <span className="a-eyebrow">FAQ</span>
          <h1>{t['faq.title']}</h1>
          <p className="r-lede">{t['faq.help_body']}</p>
          <a className="r-link" href={`mailto:${email}`} dir="ltr">
            {email}
          </a>
          <Link className="a-btn" href={`/${locale}/hair-id`}>
            {t['at.hero_cta']} <span aria-hidden="true">↗</span>
          </Link>
        </header>
        <div className="f-list">
          {items.map((x, i) => (
            <details className="f-item" key={i} open={i === 0}>
              <summary>
                <span className="f-n">{String(i + 1).padStart(2, '0')}</span>
                <span className="f-q">{x.q}</span>
                <span className="f-plus" aria-hidden="true" />
              </summary>
              <p>{x.a}</p>
            </details>
          ))}
        </div>
      </div>
    </div>
  );
}
