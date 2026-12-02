import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import HairLines, { Texture } from '@/components/site/HairLines';
import Reveal from '@/components/site/Reveal';
import { getContent } from '@/lib/content';
import { Locale, siteUrl } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/', locale);
}

function Img({ src, alt, w, h, eager = false, className }: { src: string; alt: string; w: number; h: number; eager?: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={w}
      height={h}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={eager ? 'high' : 'auto'}
    />
  );
}

// Example bottles: one name and one Hair ID each (tinted to tell the products apart).
const BOTTLES: { src: string; name: string; id: string; kind: string; tint: string }[] = [
  { src: '/images/bottle-shampoo.webp', name: 'Kunuz', id: 'O1 · C2 · P1 · D0', kind: 'home.shampoo_title', tint: '#F3ECE4' },
  { src: '/images/bottle-conditioner-reem.webp', name: 'Reem', id: 'B · W2 · P2 · D1', kind: 'home.conditioner_title', tint: '#F6E3E6' },
  { src: '/images/bottle-leavein-maria.webp', name: 'Maria', id: 'D1 · C3 · P2 · D2', kind: 'home.leavein_title', tint: '#EEE8F6' },
  { src: '/images/bottle-mask-lana.webp', name: 'Lana', id: 'O · S1 · P1 · D0', kind: 'home.mask_title', tint: '#FBEBDD' },
  { src: '/images/bottle-serum-noor.webp', name: 'Noor', id: 'B1 · W1 · P1 · D1', kind: 'home.serum_title', tint: '#E8F0EA' },
  { src: '/images/bottle-shampoo-dana.webp', name: 'Dana', id: 'O1 · S2 · P2 · D1', kind: 'home.shampoo_title', tint: '#F3ECE4' },
];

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
  const range: [string, string, string, boolean][] = [
    ['/images/bottle-shampoo.webp', 'home.shampoo_title', 'home.shampoo_body', true],
    ['/images/bottle-conditioner-reem.webp', 'home.conditioner_title', 'home.conditioner_body', true],
    ['/images/bottle-leavein-maria.webp', 'home.leavein_title', 'home.leavein_body', false],
    ['/images/bottle-mask-lana.webp', 'home.mask_title', 'home.mask_body', false],
    ['/images/bottle-serum-noor.webp', 'home.serum_title', 'home.serum_body', false],
  ];
  const textures: Texture[] = ['straight', 'wavy', 'curly', 'covered'];
  // Lifestyle photos are added from Admin → Content (home.lifestyle_N_img); the band hides until then.
  const lifestyle = [1, 2, 3, 4]
    .map((n) => ({ src: t[`home.lifestyle_${n}_img`], caption: t[`home.lifestyle_${n}_caption`] }))
    .filter((x) => x.src && /^\/(images|api\/media)\//.test(x.src));
  const base = siteUrl();

  return (
    <>
      <Reveal />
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

      {/* Hero */}
      <section className="p-hero">
        <div className="p-hero-media">
          <Img src="/images/bottle-shampoo.webp" alt={t['home.shampoo_title']} w={958} h={1200} eager className="kenburns" />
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

      <div className="ticker" aria-hidden>
        <div className="ticker-track">
          {[...ticker, ...ticker, ...ticker].map((w, i) => (
            <span key={i}>{w}</span>
          ))}
        </div>
      </div>

      {/* Names: a slow moving line of bottles, each made for someone */}
      <section className="section names">
        <div className="container p-head" data-reveal>
          <h2>{t['home.names_title']}</h2>
          <p className="muted">{t['home.names_body']}</p>
        </div>
        <div className="names-rail" aria-label={t['home.names_title']}>
          <div className="names-track">
            {[...BOTTLES, ...BOTTLES].map((b, i) => (
              <figure className="name-card" key={i} style={{ background: b.tint }} aria-hidden={i >= BOTTLES.length}>
                <Img src={b.src} alt={`${t[b.kind]} — ${b.name}`} w={720} h={900} />
                <figcaption>
                  <strong>{b.name}</strong>
                  <span className="mono-id">{b.id}</span>
                  <span className="muted small">{t[b.kind]}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="section alt" id="how">
        <div className="container p-split">
          <div className="p-split-media" data-reveal>
            <Img src="/images/box-fig-floral.webp" alt="bemyn box" w={727} h={743} />
          </div>
          <div data-reveal>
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

      {/* Textures */}
      <section className="section">
        <div className="container">
          <div className="p-head" data-reveal>
            <h2>{t['home.identities_title']}</h2>
            <p className="muted">{t['home.identities_body']}</p>
          </div>
          <div className="grid g4 textures">
            {textures.map((k, i) => (
              <Link key={k} href={`/${locale}/hair-id`} className="texture-card" data-reveal style={{ transitionDelay: `${i * 80}ms` }}>
                <HairLines kind={k} label={t[`home.tex_${k}`]} />
                <span>{t[`home.tex_${k}`]}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Range */}
      <section className="section alt" id="haircare">
        <div className="container">
          <div className="p-head" data-reveal>
            <h2>{t['home.range_title']}</h2>
            <p className="muted">{t['home.range_body']}</p>
          </div>
          <div className="range">
            {range.map(([src, title, body, priced], i) => (
              <article className="range-card" key={title} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
                <div className="range-img">
                  <Img src={src} alt={t[title]} w={720} h={900} />
                </div>
                <h3>{t[title]}</h3>
                <p className="muted small">{t[body]}</p>
                {priced && <span className="small">{t['home.from_price']}</span>}
              </article>
            ))}
          </div>
          <div className="center" style={{ marginTop: 36 }}>
            <Link className="btn" href={`/${locale}/hair-id`}>
              {t['home.cta']}
            </Link>
          </div>
        </div>
      </section>

      {lifestyle.length > 0 && (
        <section className="section">
          <div className="container">
            <h2 className="center" data-reveal>
              {t['home.lifestyle_title']}
            </h2>
            <div className="lifestyle">
              {lifestyle.map((x, i) => (
                <figure key={i} data-reveal>
                  <div className="lifestyle-img">
                    <Img src={x.src} alt={x.caption} w={800} h={1000} className="kenburns" />
                  </div>
                  {x.caption && <figcaption>{x.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Hair ID legend */}
      <section className="section">
        <div className="container grid g2" style={{ alignItems: 'center', gap: 56 }}>
          <div data-reveal>
            <span className="eyebrow">Hair ID</span>
            <h2>{t['home.id_title']}</h2>
            <div className="idcode" aria-label={t['home.id_example']}>
              {t['home.id_example']}
            </div>
          </div>
          <div className="id-legend" data-reveal>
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
          <div className="p-split-media p-split-media--wide" data-reveal>
            <Img src="/images/name-box.webp" alt={t['home.unbox_title']} w={1200} h={576} />
          </div>
          <div data-reveal>
            <h2>{t['home.unbox_title']}</h2>
            <p className="muted">{t['home.unbox_body']}</p>
          </div>
        </div>
      </section>

      {/* Ritual / accessories */}
      <section className="section" id="ritual">
        <div className="container">
          <div className="p-head" data-reveal>
            <h2>{t['home.access_title']}</h2>
            <p className="muted">{t['home.access_body']}</p>
          </div>
          <div className="p-rail">
            {ritual.map(([src, label, w, h]) => (
              <figure key={src} className="p-tile" data-reveal>
                <div className="p-tile-img">
                  <Img src={src} alt={label} w={w} h={h} />
                </div>
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="p-quote">
        <div className="container narrow center" data-reveal>
          <p className="p-quote-text">{t['home.quote']}</p>
          <Link href={`/${locale}/science`} className="p-quote-link">
            {t['home.quote_link']}
          </Link>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="center">{t['home.promise_title']}</h2>
          <div className="grid g4 p-promise">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} data-reveal>
                <span className="p-promise-mark" aria-hidden />
                <h3>{t[`home.promise_${n}_title`]}</h3>
                <p className="muted small">{t[`home.promise_${n}_body`]}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="p-final">
        <div className="container p-split">
          <div data-reveal>
            <h2>{t['home.final_title']}</h2>
            <p className="muted">{t['home.cta_note']}</p>
            <Link className="btn" href={`/${locale}/hair-id`}>
              {t['home.cta']}
            </Link>
          </div>
          <div className="p-split-media" data-reveal>
            <Img src="/images/box-fig.webp" alt="bemyn" w={727} h={743} />
          </div>
        </div>
      </section>
    </>
  );
}
