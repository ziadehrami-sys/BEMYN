import { JsonLd } from '@/components/site/Chrome';
import { getContent } from '@/lib/content';
import { Locale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/faq', locale);
}

export default async function Faq({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  // FAQ items are content keys faq.q1/faq.a1 … add more pairs in Admin → Content.
  const items: { q: string; a: string }[] = [];
  for (let i = 1; i <= 30; i++) {
    const qn = t[`faq.q${i}`];
    const an = t[`faq.a${i}`];
    if (qn && an) items.push({ q: qn, a: an });
  }
  return (
    <section className="section">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: locale,
          mainEntity: items.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
        }}
      />
      <div className="container narrow">
        <h1>{t['faq.title']}</h1>
        {items.map((x, i) => (
          <details className="faq" key={i} open={i === 0}>
            <summary>{x.q}</summary>
            <p>{x.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
