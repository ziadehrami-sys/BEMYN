import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import LabScenes from '@/components/site/LabScenes';
import { bottleSvg } from '@/lib/bottle-svg';
import { getContent } from '@/lib/content';
import { CLASS_LABELS, DIM_LABELS, Dim } from '@/lib/engine/types';
import { Locale, siteUrl } from '@/lib/i18n';
import { SIGNAL_SOURCES } from '@/lib/science';
import { pageMetadata } from '@/lib/seo';
import { DEFAULT_SKETCH, sketchCode, strandSvg } from '@/lib/strand';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('', locale);
}

/** Campaign photograph with responsive sources. Wide crops on desktop, portrait crops on phones. */
function Photo({
  name,
  alt,
  className,
  priority = false,
  sizes = '100vw',
  mobile,
}: {
  name: string;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  mobile?: string;
}) {
  return (
    <picture className={className}>
      {mobile && <source media="(max-width: 700px)" srcSet={`/campaign/${mobile}-800.webp`} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/campaign/${name}-l.webp`}
        srcSet={`/campaign/${name}-800.webp 800w, /campaign/${name}-l.webp 1600w`}
        sizes={sizes}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </picture>
  );
}

const SLIDES = [
  { name: 'hero-duo', mobile: 'portrait-hijab' },
  { name: 'wavy-wide', mobile: 'portrait-waves' },
  { name: 'macro-2', mobile: 'macro-1' },
  { name: 'range-lineup', mobile: 'range-lineup' },
];

const LAB_DIMS: { dim: Dim; options: string[] }[] = [
  { dim: 'scalp', options: ['O', 'B', 'D'] },
  { dim: 'hijab', options: ['1', '0'] },
  { dim: 'texture', options: ['S', 'W', 'C'] },
  { dim: 'thickness', options: ['1', '2', '3'] },
  { dim: 'porosity', options: ['1', '2'] },
  { dim: 'damage', options: ['0', '1', '2'] },
];

// Pin positions (percent) on the collection photograph.
const PRODUCTS: { key: string; named: boolean; x: number; y: number }[] = [
  { key: 'shampoo', named: true, x: 20.5, y: 27 },
  { key: 'conditioner', named: true, x: 37, y: 27 },
  { key: 'mask', named: false, x: 56, y: 64 },
  { key: 'leavein', named: false, x: 60.7, y: 22 },
  { key: 'hijabi', named: false, x: 73.3, y: 22 },
  { key: 'tonic', named: false, x: 85.7, y: 30 },
];

const SCIENCE_DIMS: Dim[] = ['scalp', 'hijab', 'texture', 'thickness', 'porosity', 'damage'];

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const ar = locale === 'ar';
  const L = ar ? 'ar' : 'en';
  const slideLabels = t['lab.slides'].split('|');
  const code = sketchCode(DEFAULT_SKETCH);
  const shortLabel = (d: Dim, v: string) => t[`lab.o_${d}_${v}`] ?? CLASS_LABELS[d][v][L];
  const dimLabel = (d: Dim) => (d === 'hijab' ? t['lab.h_eyebrow'] : DIM_LABELS[d][L]);
  const words = t['lab.m_text'].split(' ');
  const ingredients = (t['lab.s_ingredients'] || '').split('\n').filter((x) => x.includes('—'));

  return (
    <div className="lab" data-locale={locale}>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'bemyn',
          url: `${siteUrl()}/${locale}`,
          inLanguage: locale,
          potentialAction: { '@type': 'Action', name: t['at.hero_cta'], target: `${siteUrl()}/${locale}/hair-id` },
        }}
      />
      <div className="l-curtain" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-milk.png" alt="" width={154} height={64} />
      </div>

      {/* 1 · Campaign */}
      <section className="l-hero" aria-labelledby="l-hero-title" data-scene="hero">
        <div className="l-hero-media">
          {SLIDES.map((s, i) => (
            <div className={`l-slide${i === 0 ? ' on' : ''}`} key={s.name} data-slide={i}>
              <Photo name={s.name} mobile={s.mobile} alt={slideLabels[i] ?? ''} priority={i === 0} />
            </div>
          ))}
        </div>
        <div className="l-hero-shade" aria-hidden="true" />
        <div className="l-hero-copy">
          <span className="l-eyebrow">{t['lab.hero_eyebrow']}</span>
          <h1 id="l-hero-title">
            <span className="l-line">{t['lab.hero_l1']}</span>
            <span className="l-line l-line--em">{t['lab.hero_l2']}</span>
          </h1>
          <p>{t['lab.hero_body']}</p>
          <div className="l-actions">
            <Link className="l-btn l-btn--light" href={`/${locale}/hair-id`}>
              {t['at.hero_cta']} <span aria-hidden="true">↗</span>
            </Link>
            <a className="l-link l-link--light" href="#collection">
              {t['lab.hero_cta2']}
            </a>
          </div>
        </div>
        <div className="l-hero-foot">
          <ol className="l-dots" aria-label={t['lab.hero_eyebrow']}>
            {slideLabels.map((label, i) => (
              <li key={label}>
                <button type="button" data-goto={i} aria-label={label} aria-current={i === 0 ? 'true' : undefined}>
                  <i>
                    <b />
                  </i>
                  <span>{label}</span>
                </button>
              </li>
            ))}
          </ol>
          <a className="l-scroll" href="#manifesto">
            {t['lab.scroll']} <span aria-hidden="true">↓</span>
          </a>
        </div>
      </section>

      {/* 2 · Manifesto */}
      <section className="l-manifesto" id="manifesto" data-scene="manifesto">
        <div className="l-wrap l-manifesto-grid">
          <span className="l-eyebrow l-eyebrow--dark">{t['lab.m_eyebrow']}</span>
          <p className="l-manifesto-text" data-words>
            {words.map((w, i) => (
              <span key={i} className="l-w">
                {w}{' '}
              </span>
            ))}
          </p>
          <dl className="l-facts">
            {[1, 2, 3].map((n) => (
              <div key={n} data-reveal>
                <dt>{t[`lab.f${n}_n`]}</dt>
                <dd>{t[`lab.f${n}`]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 3 · Hair Identity Lab */}
      <section className="l-labsec" id="identity" aria-labelledby="l-lab-title" data-scene="lab">
        <div className="l-wrap l-lab-grid">
          <div className="l-lab-copy">
            <span className="l-eyebrow">{t['lab.lab_eyebrow']}</span>
            <h2 id="l-lab-title">{t['lab.lab_title']}</h2>
            <p>{t['lab.lab_body']}</p>
            <div className="l-controls">
              {LAB_DIMS.map(({ dim, options }) => (
                <fieldset key={dim} className="l-control">
                  <legend>{dimLabel(dim)}</legend>
                  <div className="l-seg">
                    {options.map((v) => (
                      <button
                        type="button"
                        key={v}
                        data-dim={dim}
                        data-val={v}
                        aria-pressed={DEFAULT_SKETCH[dim] === v}
                        className={DEFAULT_SKETCH[dim] === v ? 'on' : ''}
                      >
                        {shortLabel(dim, v)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </div>
          <div className="l-lab-visual">
            <div className="l-strand" data-strand dangerouslySetInnerHTML={{ __html: strandSvg(DEFAULT_SKETCH, 0.6, t['lab.lab_eyebrow']) }} />
            <div className="l-sketch">
              <span>{t['lab.lab_code']}</span>
              <b dir="ltr" data-code>
                {code}
              </b>
              <ul data-readout>
                {LAB_DIMS.filter((x) => x.dim !== 'hijab').map(({ dim }) => (
                  <li key={dim} data-read={dim}>
                    {CLASS_LABELS[dim][DEFAULT_SKETCH[dim]][L]}
                  </li>
                ))}
              </ul>
              <Link className="l-btn l-btn--light" href={`/${locale}/hair-id`}>
                {t['lab.lab_cta']} <span aria-hidden="true">↗</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4 · Formula creation (scroll-controlled) */}
      <section className="l-fx" id="method" aria-labelledby="l-fx-title" data-scene="fx">
        <div className="l-fx-stage">
          <div className="l-fx-copy">
            <span className="l-eyebrow l-eyebrow--dark">{t['lab.fx_eyebrow']}</span>
            <h2 id="l-fx-title">{t['lab.fx_title']}</h2>
            <ol className="l-fx-steps">
              {(['root', 'strand', 'story'] as const).map((s, i) => (
                <li key={s} data-step={i}>
                  <span className="l-fx-n">0{i + 1}</span>
                  <div>
                    <h3>{t[`at.${s}_title`]}</h3>
                    <p>{t[`lab.fx_${s}`]}</p>
                  </div>
                </li>
              ))}
              <li data-step={3} className="l-fx-done">
                <span className="l-fx-n">✓</span>
                <div>
                  <h3>{t['lab.fx_done_t']}</h3>
                  <p>{t['lab.fx_done']}</p>
                </div>
              </li>
            </ol>
          </div>
          <div className="l-fx-bottle">
            <div className="l-fx-glow" aria-hidden="true" />
            <div data-fx-bottle dangerouslySetInnerHTML={{ __html: bottleSvg({ level: 1, name: '', code, product: 'SHAMPOO', id: 'fx' }) }} />
            <span className="l-fx-pct" aria-hidden="true">
              <b data-fx-pct>100</b>%
            </span>
          </div>
        </div>
      </section>

      {/* 5 · Live personalised bottle */}
      <section className="l-name" aria-labelledby="l-name-title" data-scene="name">
        <div className="l-wrap l-name-grid">
          <div className="l-name-bottles" data-tilt>
            <div data-name-bottle="CONDITIONER" dangerouslySetInnerHTML={{ __html: bottleSvg({ level: 1, name: '', code, product: 'CONDITIONER', id: 'nc' }) }} />
            <div data-name-bottle="SHAMPOO" dangerouslySetInnerHTML={{ __html: bottleSvg({ level: 1, name: '', code, product: 'SHAMPOO', id: 'ns' }) }} />
          </div>
          <div className="l-name-copy">
            <span className="l-eyebrow l-eyebrow--dark">{t['lab.n_eyebrow']}</span>
            <h2 id="l-name-title">{t['lab.n_title']}</h2>
            <label className="l-name-field">
              <span>{t['lab.n_label']}</span>
              <input type="text" maxLength={14} autoComplete="given-name" placeholder={t['lab.n_placeholder']} data-name-input />
            </label>
            <p className="l-name-code">
              {t['lab.n_code']} <b dir="ltr" data-code>{code}</b> · <a href="#identity">{t['lab.n_change']}</a>
            </p>
            <p className="l-note">{t['lab.n_note']}</p>
            <Link className="l-btn" href={`/${locale}/hair-id`}>
              {t['at.hero_cta']} <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 6 · Science */}
      <section className="l-sci" id="story" aria-labelledby="l-sci-title" data-scene="science">
        <div className="l-wrap">
          <div className="l-sci-head">
            <span className="l-eyebrow l-eyebrow--dark">{t['lab.s_eyebrow']}</span>
            <h2 id="l-sci-title">{t['lab.s_title']}</h2>
            <p>{t['lab.s_body']}</p>
          </div>
          <div className="l-sci-body">
            <div className="l-sci-tabs" role="tablist" aria-label={t['lab.s_title']}>
              {SCIENCE_DIMS.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  role="tab"
                  id={`sci-tab-${d}`}
                  aria-controls={`sci-${d}`}
                  aria-selected={i === 0}
                  tabIndex={i === 0 ? 0 : -1}
                  data-tab={d}
                >
                  <span>0{i + 1}</span>
                  {dimLabel(d)}
                </button>
              ))}
            </div>
            <div className="l-sci-panels">
              {SCIENCE_DIMS.map((d, i) => (
                <article key={d} id={`sci-${d}`} role="tabpanel" aria-labelledby={`sci-tab-${d}`} className={`l-sci-panel${i === 0 ? ' on' : ''}`} data-panel={d}>
                  <h3>{dimLabel(d)}</h3>
                  <dl>
                    <div>
                      <dt>{t['lab.s_why']}</dt>
                      <dd>{t[`lab.w_${d}`]}</dd>
                    </div>
                    <div>
                      <dt>{t['lab.s_how']}</dt>
                      <dd>{SIGNAL_SOURCES[d][L]}</dd>
                    </div>
                    <div className="l-sci-change">
                      <dt>{t['lab.s_changes']}</dt>
                      <dd>{t[`lab.c_${d}`]}</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </div>
          {ingredients.length > 0 && (
            <div className="l-ingredients">
              <h3>{t['lab.s_ingredients_title']}</h3>
              <dl>
                {ingredients.map((line) => {
                  const [name, what] = line.split('—').map((x) => x.trim());
                  return (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{what}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          )}
          <Link className="l-link" href={`/${locale}/science`}>
            {t['lab.s_more']} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      {/* 7 · Covered hair */}
      <section className="l-hijab" aria-labelledby="l-hijab-title" data-scene="hijab">
        <Photo name="portrait-hijab-sofa" className="l-hijab-photo" alt={t['lab.h_eyebrow']} sizes="(max-width: 860px) 100vw, 50vw" />
        <div className="l-hijab-copy">
          <span className="l-eyebrow">{t['lab.h_eyebrow']}</span>
          <h2 id="l-hijab-title">{t['lab.h_title']}</h2>
          <p className="l-hijab-body">{t['lab.h_body']}</p>
          <ul className="l-hijab-points">
            {[1, 2].map((n) => (
              <li key={n} data-reveal>
                <span>0{n}</span>
                {t[`lab.h_p${n}`]}
              </li>
            ))}
            <li data-reveal className="l-hijab-product">
              <Photo name="hijabi-spray" alt={t['at.p_hijabi']} sizes="120px" />
              <div>
                <b>{t['at.p_hijabi']}</b>
                {t['lab.h_p3']}
              </div>
            </li>
          </ul>
          <Link className="l-btn l-btn--light" href={`/${locale}/hair-id`}>
            {t['at.hero_cta']} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      {/* 8 · Collection */}
      <section className="l-coll" id="collection" aria-labelledby="l-coll-title" data-scene="collection">
        <div className="l-coll-hero">
          <div className="l-coll-stage">
            <Photo name="range-lineup" alt={t['lab.c_title']} className="l-coll-photo" />
            {PRODUCTS.map((p, i) => (
              <a
                key={p.key}
                className="l-pin"
                href={`#p-${p.key}`}
                style={{ left: `${p.x}%`, top: `${p.y}%`, transitionDelay: `${400 + i * 90}ms` }}
                aria-label={t[`at.p_${p.key}`]}
              >
                {i + 1}
              </a>
            ))}
          </div>
          <div className="l-coll-title">
            <span className="l-eyebrow">{t['lab.c_eyebrow']}</span>
            <h2 id="l-coll-title">{t['lab.c_title']}</h2>
            <p>{t['lab.c_body']}</p>
          </div>
        </div>
        <ul className="l-wrap l-products" id="range">
          {PRODUCTS.map((p, i) => (
            <li key={p.key} id={`p-${p.key}`} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
              <span className="l-product-n">0{i + 1}</span>
              <h3>{t[`at.p_${p.key}`]}</h3>
              <p>{t[`at.p_${p.key}_d`]}</p>
              {p.named && <span className="l-badge">{t['lab.c_named']}</span>}
              {p.named && <span className="l-price">{t['at.from_price']}</span>}
            </li>
          ))}
        </ul>
        <div className="l-wrap l-coll-foot">
          <Link className="l-btn l-btn--light" href={`/${locale}/hair-id`}>
            {t['at.hero_cta']} <span aria-hidden="true">↗</span>
          </Link>
          <p>{t['at.origin']}</p>
        </div>
      </section>

      <Link className="l-sticky" href={`/${locale}/hair-id`} data-sticky>
        <span className="l-sticky-dot" aria-hidden="true" />
        {t['lab.sticky']}
        <small>{t['lab.sticky_note']}</small>
        <span aria-hidden="true">↗</span>
      </Link>

      <LabScenes
        locale={locale}
        labels={Object.fromEntries(
          LAB_DIMS.flatMap(({ dim, options }) => options.map((v) => [`${dim}:${v}`, CLASS_LABELS[dim][v][L]])),
        )}
        strandLabel={t['lab.lab_eyebrow']}
      />
    </div>
  );
}
