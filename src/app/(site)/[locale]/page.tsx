import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import { getContent } from '@/lib/content';
import { Locale, siteUrl } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/', locale);
}

function Img({ src, alt, w, h, eager = false }: { src: string; alt: string; w: number; h: number; eager?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} width={w} height={h} loading={eager ? 'eager' : 'lazy'} decoding="async" fetchPriority={eager ? 'high' : 'auto'} />;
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
  const ticker = t['home.ticker'].split('|');
  const ritual: [string, string, number, number][] = [
    ['/images/travel-pouch.webp', t['home.access_pouch'], 870, 547],
    ['/images/satin-bonnet.webp', t['home.access_bonnet'], 594, 800],
    ['/images/scalp-brush.webp', t['home.access_brush'], 1000, 505],
    ['/images/water-bottle.webp', t['home.access_bottle'], 279, 600],
  ];
  const base = siteUrl();

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: t['home.how_title'],
          inLanguage: locale,
          url: `${base}/${locale}`,
          step: steps.map((n) => ({ '@type': 'HowToStep', position: n, name: t[`home.how_${n}_title`], text: t[`home.how_${n}_body`] })),
        }}
      />

      {/* Hero: product photograph beside the promise */}
      <section className="p-hero">
        <div className="p-hero-media">
          <Img src="/images/bottle-shampoo.webp" alt={t['home.shampoo_title']} w={958} h={1200} eager />
        </div>
        <div className="p-hero-copy">
          <span className="eyebrow">{t['home.eyebrow']}</span>
          <h1>{t['home.title']}</h1>
          <p className="lede">{t['home.subtitle']}</p>
          <ul className="p-points">
            {t['home.hero_points'].split('|').map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <div className="actions">
            <Link className="btn" href={`/${locale}/hair-id`}>
              {t['home.cta']}
            </Link>
            <span className="muted small">{t['home.cta_note']}</span>
          </div>
        </div>
      </section>

      {/* Moving line of what makes it hers */}
      <div className="ticker" aria-hidden>
        <div className="ticker-track">
          {[...ticker, ...ticker, ...ticker].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
      </div>

      {/* How it works */}
      <section className="section" id="how">
        <div className="container p-split">
          <div className="p-split-media">
            <Img src="/images/box-fig-floral.webp" alt="bemyn box" w={727} h={743} />
          </div>
          <div>
            <h2>{t['home.how_title']}</h2>
            <ol className="p-steps">
              {steps.map((n) => (
                <li key={n}>
                  <span className="p-step-n">0{n}</span>
                  <div>
                    <h3>{t[`home.how_${n}_title`]}</h3>
                    <p className="muted">{t[`home.how_${n}_body`]}</p>
                  </div>
                </li>
              ))}
            </ol>
            <Link className="btn ghost" href={`/${locale}/hair-id`}>
              {t['home.cta']}
            </Link>
          </div>
        </div>
      </section>

      {/* Haircare */}
      <section className="section alt" id="haircare">
        <div className="container">
          <div className="p-head">
            <h2>{t['home.shop_title']}</h2>
            <p className="muted">{t['home.shop_body']}</p>
          </div>
          <div className="grid g2 p-shop">
            <article className="p-product">
              <div className="p-product-img">
                <Img src="/images/bottle-shampoo.webp" alt={t['home.shampoo_title']} w={958} h={1200} />
              </div>
              <div className="p-product-body">
                <h3>{t['home.shampoo_title']}</h3>
                <p className="muted">{t['home.shampoo_body']}</p>
                <span className="small">{t['home.from_price']}</span>
              </div>
            </article>
            <article className="p-product">
              <div className="p-product-img p-product-img--box">
                <Img src="/images/box-rose.webp" alt={t['home.conditioner_title']} w={727} h={743} />
              </div>
              <div className="p-product-body">
                <h3>{t['home.conditioner_title']}</h3>
                <p className="muted">{t['home.conditioner_body']}</p>
                <span className="small">{t['home.from_price']}</span>
              </div>
            </article>
          </div>
          <div className="center" style={{ marginTop: 36 }}>
            <Link className="btn" href={`/${locale}/hair-id`}>
              {t['home.cta']}
            </Link>
          </div>
        </div>
      </section>

      {/* Hair ID legend */}
      <section className="section">
        <div className="container grid g2" style={{ alignItems: 'center', gap: 56 }}>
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

      {/* Unboxing */}
      <section className="section alt">
        <div className="container p-split p-split--rev">
          <div className="p-split-media p-split-media--wide">
            <Img src="/images/name-box.webp" alt={t['home.unbox_title']} w={1200} h={576} />
          </div>
          <div>
            <h2>{t['home.unbox_title']}</h2>
            <p className="muted">{t['home.unbox_body']}</p>
          </div>
        </div>
      </section>

      {/* Ritual / accessories */}
      <section className="section" id="ritual">
        <div className="container">
          <div className="p-head">
            <h2>{t['home.access_title']}</h2>
            <p className="muted">{t['home.access_body']}</p>
          </div>
          <div className="p-rail">
            {ritual.map(([src, label, w, h]) => (
              <figure key={src} className="p-tile">
                <div className="p-tile-img">
                  <Img src={src} alt={label} w={w} h={h} />
                </div>
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Statement band */}
      <section className="p-quote">
        <div className="container narrow center">
          <p className="p-quote-text">{t['home.quote']}</p>
          <Link href={`/${locale}/science`} className="p-quote-link">
            {t['home.quote_link']}
          </Link>
        </div>
      </section>

      {/* Promise */}
      <section className="section">
        <div className="container">
          <h2 className="center">{t['home.promise_title']}</h2>
          <div className="grid g4 p-promise">
            {[1, 2, 3, 4].map((n) => (
              <div key={n}>
                <span className="p-promise-mark" aria-hidden />
                <h3>{t[`home.promise_${n}_title`]}</h3>
                <p className="muted small">{t[`home.promise_${n}_body`]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final call */}
      <section className="p-final">
        <div className="container p-split">
          <div>
            <h2>{t['home.final_title']}</h2>
            <p className="muted">{t['home.cta_note']}</p>
            <Link className="btn" href={`/${locale}/hair-id`}>
              {t['home.cta']}
            </Link>
          </div>
          <div className="p-split-media">
            <Img src="/images/box-fig.webp" alt="bemyn" w={727} h={743} />
          </div>
        </div>
      </section>
    </>
  );
}
