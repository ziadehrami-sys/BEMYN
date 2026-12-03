import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import Reveal from '@/components/site/Reveal';
import { bottleSvg } from '@/lib/bottle-svg';
import { getContent } from '@/lib/content';
import { Locale, siteUrl } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/', locale);
}

// Campaign photography: every file exists at 800px and full size (…-l.webp).
function Photo({
  name,
  alt,
  w,
  h,
  sizes,
  eager = false,
  className,
}: {
  name: string;
  alt: string;
  w: number;
  h: number;
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/campaign/${name}-l.webp`}
      srcSet={`/campaign/${name}-800.webp 800w, /campaign/${name}-l.webp ${w}w`}
      sizes={sizes}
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

const NAMES: { src: string; name: string; id: string; kind: 'shampoo' | 'conditioner'; tint: string }[] = [
  { src: '/images/bottle-shampoo.webp', name: 'Kunuz', id: 'O1 · C2 · P1 · D0', kind: 'shampoo', tint: '#F1E7DE' },
  { src: '/images/name-reem.webp', name: 'Reem', id: 'B · W2 · P2 · D1', kind: 'conditioner', tint: '#F6E3E6' },
  { src: '/images/name-maria.webp', name: 'Maria', id: 'D1 · C3 · P2 · D2', kind: 'shampoo', tint: '#EEE8F2' },
  { src: '/images/name-lana.webp', name: 'Lana', id: 'O · S1 · P1 · D0', kind: 'conditioner', tint: '#F8EADF' },
  { src: '/images/name-noor.webp', name: 'Noor', id: 'B1 · W1 · P1 · D1', kind: 'shampoo', tint: '#EAF0EA' },
  { src: '/images/name-dana.webp', name: 'Dana', id: 'O1 · S2 · P2 · D1', kind: 'conditioner', tint: '#F1E7DE' },
];

// Product positions on the range photograph (percent of width/height).
const RANGE: { key: string; x: number; y: number; priced: boolean }[] = [
  { key: 'shampoo', x: 20, y: 30, priced: true },
  { key: 'conditioner', x: 37, y: 30, priced: true },
  { key: 'mask', x: 56, y: 62, priced: false },
  { key: 'leavein', x: 61, y: 27, priced: false },
  { key: 'hijabi', x: 73.5, y: 27, priced: false },
  { key: 'tonic', x: 86, y: 36, priced: false },
];

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const base = siteUrl();
  const cta = `/${locale}/hair-id`;
  const stages = ['root', 'strand', 'story'] as const;

  return (
    <div className="atelier">
      <Reveal />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: `${t['at.method_title1']} ${t['at.method_title2']}`,
          inLanguage: locale,
          url: `${base}/${locale}`,
          step: [1, 2, 3].map((n) => ({ '@type': 'HowToStep', position: n, name: t[`at.step${n}_title`], text: t[`at.step${n}_body`] })),
        }}
      />

      {/* 1 · Hero */}
      <section className="a-hero">
        <div className="a-hero-copy">
          <span className="a-eyebrow">{t['at.hero_eyebrow']}</span>
          <h1>
            {t['at.hero_title1']}
            <br />
            <i>{t['at.hero_title2']}</i>
          </h1>
          <p className="a-lede">{t['at.hero_body']}</p>
          <Link className="a-btn" href={cta}>
            {t['at.hero_cta']} <span aria-hidden>↗</span>
          </Link>
          <small className="a-note">{t['at.hero_note']}</small>
        </div>
        <figure className="a-hero-art">
          <Photo name="hero-duo" alt="Two women in a softly lit room, one wearing a plum hijab, with bemyn shampoo and conditioner" w={1600} h={900} sizes="(max-width: 850px) 100vw, 55vw" eager className="a-kenburns" />
          <figcaption className="a-caption">
            <span>{t['at.hero_caption']}</span>
            <em>{t['brand.tagline']}</em>
          </figcaption>
        </figure>
      </section>

      {/* 2 · Belief */}
      <section className="a-belief" id="story">
        <span className="a-eyebrow" data-reveal>
          {t['at.belief_eyebrow']}
        </span>
        <h2 data-reveal>
          {t['at.belief_title1']}
          <br />
          <i>{t['at.belief_title2']}</i>
        </h2>
        <p data-reveal>{t['at.belief_body']}</p>
        <a className="a-under" href="#method" data-reveal>
          {t['at.belief_link']} <span aria-hidden>↘</span>
        </a>
      </section>

      {/* 3 · Identity: two portraits around Root, Strand, Story */}
      <section className="a-duo" id="identity">
        <figure className="a-portrait">
          <Photo name="portrait-waves" alt="Woman with long, voluminous waves in warm daylight" w={1122} h={1402} sizes="(max-width: 850px) 50vw, 30vw" className="a-drift" />
        </figure>
        <div className="a-identity">
          <span className="a-eyebrow">{t['at.id_eyebrow']}</span>
          <h2>{t['at.id_title']}</h2>
          <p>{t['at.id_body']}</p>
          <ol className="a-traits">
            {stages.map((s, i) => (
              <li key={s} data-reveal>
                <b>0{i + 1}</b>
                <span>{t[`at.${s}_title`]}</span>
                <small>{t[`at.${s}_body`]}</small>
              </li>
            ))}
          </ol>
          <Link className="a-under" href={cta}>
            {t['at.hero_cta']} <span aria-hidden>↗</span>
          </Link>
        </div>
        <figure className="a-portrait">
          <Photo name="portrait-hijab" alt="Woman wearing a fig-plum hijab in soft daylight" w={1122} h={1402} sizes="(max-width: 850px) 50vw, 30vw" className="a-drift" />
        </figure>
      </section>

      {/* 4 · Method */}
      <section className="a-method" id="method">
        <span className="a-eyebrow">{t['at.method_eyebrow']}</span>
        <h2>
          {t['at.method_title1']}
          <br />
          <i>{t['at.method_title2']}</i>
        </h2>
        <div className="a-steps">
          {[1, 2, 3].map((n) => (
            <article key={n} data-reveal style={{ transitionDelay: `${(n - 1) * 90}ms` }}>
              <span>0{n}</span>
              <h3>{t[`at.step${n}_title`]}</h3>
              <p>{t[`at.step${n}_body`]}</p>
            </article>
          ))}
        </div>
      </section>

      {/* 5 · The fitting: the bottle that fills */}
      <section className="a-fitting">
        <div className="a-fitting-bottle" aria-hidden dangerouslySetInnerHTML={{ __html: bottleSvg({ level: 0.7, name: 'Kunuz', code: 'O1 · C2 · P1 · D0', demo: true, id: 'demo' }) }} />
        <div className="a-fitting-copy" data-reveal>
          <span className="a-eyebrow">{t['at.fitting_eyebrow']}</span>
          <h2>{t['at.fitting_title']}</h2>
          <p>{t['at.fitting_body']}</p>
          <ul className="a-stagebar" aria-hidden>
            {stages.map((s) => (
              <li key={s}>
                <span>{t[`at.${s}_title`]}</span>
                <i />
              </li>
            ))}
          </ul>
          <Link className="a-btn" href={cta}>
            {t['nav.start']} <span aria-hidden>↗</span>
          </Link>
        </div>
      </section>

      {/* 6 · Range */}
      <section className="a-range" id="range">
        <div className="a-range-head" data-reveal>
          <span className="a-eyebrow">{t['at.range_eyebrow']}</span>
          <h2>{t['at.range_title']}</h2>
          <p>{t['at.range_body']}</p>
        </div>
        <div className="a-range-grid">
          <figure className="a-range-photo" data-reveal>
            <Photo name="range-lineup" alt="The bemyn range: shampoo, conditioner, hair mask, leave-in, hijabi spray and growth tonic" w={1448} h={1086} sizes="(max-width: 850px) 100vw, 60vw" />
            {RANGE.map((p, i) => (
              <span key={p.key} className="a-pin" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                {i + 1}
              </span>
            ))}
          </figure>
          <ol className="a-range-list">
            {RANGE.map((p, i) => (
              <li key={p.key} data-reveal style={{ transitionDelay: `${i * 60}ms` }}>
                <span className="a-range-n">{i + 1}</span>
                <div>
                  <h3>{t[`at.p_${p.key}`]}</h3>
                  <p>{t[`at.p_${p.key}_d`]}</p>
                </div>
                {p.priced && <span className="a-price">{t['at.from_price']}</span>}
              </li>
            ))}
          </ol>
        </div>
        <p className="a-origin">{t['at.origin']}</p>
      </section>

      {/* 7 · Ritual */}
      <section className="a-ritual">
        <figure className="a-ritual-a" data-reveal>
          <Photo name="leavein-ritual" alt="Woman spraying a bemyn leave-in through her waves" w={1122} h={1402} sizes="(max-width: 850px) 100vw, 34vw" className="a-drift" />
        </figure>
        <div className="a-ritual-copy" data-reveal>
          <span className="a-eyebrow">{t['at.ritual_eyebrow']}</span>
          <h2>{t['at.ritual_title']}</h2>
          <p>{t['at.ritual_body']}</p>
        </div>
        <figure className="a-ritual-b" data-reveal>
          <Photo name="macro-2" alt="A hand running through glossy dark waves" w={1536} h={1024} sizes="(max-width: 850px) 100vw, 40vw" />
        </figure>
        <figure className="a-ritual-c" data-reveal>
          <Photo name="leavein-tonic" alt="bemyn leave-in and growth tonic among cream textures and petals" w={1536} h={1024} sizes="(max-width: 850px) 100vw, 40vw" />
        </figure>
      </section>

      {/* 8 · Covered hair */}
      <section className="a-covered">
        <figure className="a-covered-main" data-reveal>
          <Photo name="portrait-hijab-sofa" alt="Woman in a plum hijab, relaxed on a cream sofa" w={1122} h={1402} sizes="(max-width: 850px) 100vw, 45vw" className="a-drift" />
        </figure>
        <div className="a-covered-copy" data-reveal>
          <span className="a-eyebrow">{t['at.covered_eyebrow']}</span>
          <h2>{t['at.covered_title']}</h2>
          <p>{t['at.covered_body']}</p>
          <figure className="a-covered-inset">
            <Photo name="hijabi-spray" alt="Woman in a taupe hijab holding a bemyn hijabi spray" w={1122} h={1402} sizes="(max-width: 850px) 50vw, 20vw" />
          </figure>
        </div>
      </section>

      {/* 9 · Named bottles */}
      <section className="a-names">
        <div className="a-names-head" data-reveal>
          <h2>{t['home.names_title']}</h2>
          <p>{t['home.names_body']}</p>
        </div>
        <div className="a-names-rail">
          <div className="a-names-track">
            {[...NAMES, ...NAMES].map((b, i) => (
              <figure className="a-name-card" key={i} style={{ background: b.tint }} aria-hidden={i >= NAMES.length || undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.src} alt={i < NAMES.length ? `${t[`at.p_${b.kind}`]}, ${b.name}` : ''} width={720} height={900} loading="lazy" decoding="async" />
                <figcaption>
                  <strong>{b.name}</strong>
                  <span className="a-code">{b.id}</span>
                  <small>{t[`at.p_${b.kind}`]}</small>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 10 · Read a Hair ID */}
      <section className="a-code-section">
        <div data-reveal>
          <span className="a-eyebrow">Hair ID</span>
          <h2>{t['home.id_title']}</h2>
          <div className="a-bigcode">O1 · C2 · P1 · D1</div>
        </div>
        <div className="a-legend" data-reveal>
          {(
            [
              ['O1', 'home.id_1'],
              ['C2', 'home.id_2'],
              ['P1', 'home.id_3'],
              ['D1', 'home.id_4'],
            ] as const
          ).map(([tok, k]) => (
            <div key={tok}>
              <b>{tok}</b>
              <span>{t[k]}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 11 · Closing */}
      <section className="a-closing">
        <Photo name="wavy-wide-2" alt="" w={1600} h={900} sizes="100vw" className="a-closing-bg a-kenburns" />
        <div className="a-closing-copy" data-reveal>
          <span className="a-eyebrow">{t['at.closing_eyebrow']}</span>
          <h2>{t['at.closing_title']}</h2>
          <Link className="a-btn a-btn--light" href={cta}>
            {t['at.hero_cta']} <span aria-hidden>↗</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
