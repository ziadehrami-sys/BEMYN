import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import { getContent } from '@/lib/content';
import { Locale, siteUrl } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/', locale);
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const steps = [1, 2, 3, 4];
  const legend: [string, string][] = [
    ['O1', t['home.id_1']],
    ['C2', t['home.id_2']],
    ['P1', t['home.id_3']],
    ['D1', t['home.id_4']],
  ];
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: t['home.how_title'],
          inLanguage: locale,
          url: `${siteUrl()}/${locale}`,
          step: steps.map((n) => ({
            '@type': 'HowToStep',
            position: n,
            name: t[`home.how_${n}_title`],
            text: t[`home.how_${n}_body`],
          })),
        }}
      />

      <section className="hero">
        <div className="container">
          <span className="eyebrow">{t['home.eyebrow']}</span>
          <h1>{t['home.title']}</h1>
          <p className="lede">{t['home.subtitle']}</p>
          <div className="actions">
            <Link className="btn" href={`/${locale}/hair-id`}>
              {t['home.cta']}
            </Link>
            <span className="muted small">{t['home.cta_note']}</span>
          </div>
        </div>
      </section>

      <section className="section alt" id="how">
        <div className="container">
          <h2>{t['home.how_title']}</h2>
          <div className="grid g4" style={{ marginTop: 32 }}>
            {steps.map((n) => (
              <article key={n} className="card soft">
                <div className="step-num">0{n}</div>
                <h3>{t[`home.how_${n}_title`]}</h3>
                <p className="muted">{t[`home.how_${n}_body`]}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid g2" style={{ alignItems: 'center', gap: 48 }}>
          <div>
            <span className="eyebrow">Hair ID</span>
            <h2>{t['home.id_title']}</h2>
            <div className="idcode" aria-label={t['home.id_example']}>
              {t['home.id_example']}
            </div>
          </div>
          <div className="id-legend">
            {legend.map(([tok, text]) => (
              <div className="row" key={tok}>
                <span className="tok">{tok}</span>
                <span>{text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt">
        <div className="container">
          <h2>{t['home.pillars_title']}</h2>
          <div className="grid g3" style={{ marginTop: 32 }}>
            {[1, 2, 3].map((n) => (
              <article key={n} className="card">
                <h3>{t[`home.pillar_${n}_title`]}</h3>
                <p className="muted" style={{ marginBottom: 0 }}>
                  {t[`home.pillar_${n}_body`]}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section center">
        <div className="container narrow">
          <h2>{t['home.final_title']}</h2>
          <p className="muted">{t['home.cta_note']}</p>
          <Link className="btn" href={`/${locale}/hair-id`}>
            {t['home.cta']}
          </Link>
        </div>
      </section>
    </>
  );
}
