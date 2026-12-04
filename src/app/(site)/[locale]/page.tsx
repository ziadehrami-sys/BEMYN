import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import LabScenes from '@/components/site/LabScenes';
import { getContent } from '@/lib/content';
import { DIM_LABELS, Dim } from '@/lib/engine/types';
import { Locale, siteUrl } from '@/lib/i18n';
import { SIGNAL_SOURCES } from '@/lib/science';
import { pageMetadata } from '@/lib/seo';
import { DNA_DEFAULT, dnaCode, dnaSvg, dnaTarget } from '@/lib/dna';
import { realBottleHtml } from '@/lib/real-bottle';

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
  const dimLabel = (d: Dim) => (d === 'hijab' ? t['lab.h_eyebrow'] : DIM_LABELS[d][L]);
  const loopItems = t['lab.p_loop'].split('|');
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

      {/* 2 · The problem (Brand Bible: the Trade-Off Loop) */}
      <section className="l-problem" id="manifesto" aria-labelledby="l-problem-title" data-scene="problem">
        <div className="l-wrap l-problem-grid">
          <div className="l-problem-copy">
            <span className="l-eyebrow l-eyebrow--dark">{t['lab.p_eyebrow']}</span>
            <h2 id="l-problem-title">{t['lab.p_title']}</h2>
            <p>{t['lab.p_body']}</p>
          </div>
          <div className="l-loop" aria-hidden="true">
            <svg className="l-loop-ring" viewBox="0 0 400 400">
              <circle cx="200" cy="200" r="150" />
              <path className="l-loop-arc" d="M200 50 A150 150 0 0 1 350 200" />
            </svg>
            <ol className="l-loop-items">
              {loopItems.map((item, i) => (
                <li key={item} style={{ ['--i' as string]: i }}>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="l-wrap l-belief">
          <p className="l-belief-title" data-reveal>
            <span>{t['lab.p_belief1']}</span> <em>{t['lab.p_belief2']}</em>
          </p>
          <p className="l-belief-body" data-reveal>
            {t['lab.p_belief_body']}
          </p>
        </div>
        <div className="l-wrap">
          <dl className="l-facts">
            {[1, 2, 3].map((n) => (
              <div key={n} data-reveal style={{ transitionDelay: `${(n - 1) * 90}ms` }}>
                <dt data-count={t[`lab.f${n}_n`]}>{t[`lab.f${n}_n`]}</dt>
                <dd>{t[`lab.f${n}`]}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 3 · Hair Identity Lab (the Brand Bible DNA) */}
      <section className="l-labsec" id="identity" aria-labelledby="l-lab-title" data-scene="lab">
        <div className="l-wrap">
          <div className="l-lab-head">
            <span className="l-eyebrow">{t['lab.lab_eyebrow']}</span>
            <h2 id="l-lab-title">{t['lab.lab_title']}</h2>
            <p>{t['lab.lab_body']}</p>
          </div>
        </div>
        <div className="l-dna-band">
          <div className="l-dna" data-dna dangerouslySetInnerHTML={{ __html: dnaSvg(dnaTarget(DNA_DEFAULT), { label: t['lab.lab_eyebrow'] }) }} />
          <div className="l-sketch">
            <span>{t['lab.lab_code']}</span>
            <b dir="ltr" data-code aria-live="polite">
              {dnaCode(DNA_DEFAULT)
                .split('')
                .map((ch, i) => (
                  <i key={i}>{ch}</i>
                ))}
            </b>
          </div>
        </div>
        <div className="l-wrap">
          <div className="l-controls">
            {LAB_DIMS.map(({ dim, options }) => (
              <fieldset key={dim} className="l-control">
                <legend>{t[`lab.q_${dim}`]}</legend>
                <div className="l-seg">
                  {[...options, ...(dim === 'hijab' ? [] : ['?'])].map((v) => (
                    <button
                      type="button"
                      key={v}
                      data-dim={dim}
                      data-val={v}
                      aria-pressed={DNA_DEFAULT[dim] === v}
                      className={`${DNA_DEFAULT[dim] === v ? 'on' : ''}${v === '?' ? ' unsure' : ''}`}
                    >
                      {v === '?' ? t['lab.unsure'] : t[`lab.o_${dim}_${v}`]}
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <div className="l-lab-foot">
            <Link className="l-btn l-btn--light" href={`/${locale}/hair-id`}>
              {t['lab.lab_cta']} <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 4 · The fitting: the real bottle fills, and takes her name */}
      <section className="l-fx" id="method" aria-labelledby="l-fx-title" data-scene="fx">
        <div className="l-fx-stage">
          <div className="l-fx-copy">
            <span className="l-eyebrow l-eyebrow--dark">{t['lab.fx_eyebrow']}</span>
            <h2 id="l-fx-title">{t['lab.fx_title']}</h2>
            <p className="l-fx-body">{t['lab.fx_body']}</p>
            <ol className="l-fx-steps">
              {(['root', 'strand', 'story'] as const).map((st, i) => (
                <li key={st} data-step={i}>
                  <span className="l-fx-n">0{i + 1}</span>
                  <div>
                    <h3>{t[`at.${st}_title`]}</h3>
                    <p>{t[`lab.fx_${st}`]}</p>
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
            <label className="l-fx-name">
              <span>{t['lab.fx_name']}</span>
              <input type="text" maxLength={14} autoComplete="given-name" placeholder={t['lab.fx_name_ph']} data-name-input />
            </label>
          </div>
          <div className="l-fx-visual">
            <div className="l-fx-pattern" aria-hidden="true" dangerouslySetInnerHTML={{ __html: dnaSvg(dnaTarget(DNA_DEFAULT), { cls: 'dna--pattern' }) }} />
            <div className="l-fx-bottle" data-fx-bottle dangerouslySetInnerHTML={{ __html: realBottleHtml({ level: 1, code: dnaCode(DNA_DEFAULT).split(' ').join(' · '), product: 'SHAMPOO', ghost: t['lab.fx_name_ph'] }) }} />
            <span className="l-fx-pct" aria-hidden="true">
              <b data-fx-pct>100</b>%
            </span>
          </div>
        </div>
      </section>

      {/* 5 · Method */}
      <section className="l-method" aria-labelledby="l-method-title">
        <div className="l-wrap">
          <span className="l-eyebrow l-eyebrow--dark">{t['lab.mt_eyebrow']}</span>
          <h2 id="l-method-title">
            <span>{t['lab.mt_title1']}</span> <em>{t['lab.mt_title2']}</em>
          </h2>
          <ol className="l-method-steps">
            {[1, 2, 3].map((n) => (
              <li key={n} data-reveal style={{ transitionDelay: `${(n - 1) * 100}ms` }}>
                <span>0{n}</span>
                <h3>{t[`lab.mt${n}_t`]}</h3>
                <p>{t[`lab.mt${n}_b`]}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 6 · Hijab */}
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

      {/* 7 · Science */}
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
        </div>
      </section>

      {/* 9 · Ritual */}
      <section className="l-ritual" aria-labelledby="l-ritual-title">
        <div className="l-wrap l-ritual-grid">
          <div className="l-ritual-copy">
            <span className="l-eyebrow l-eyebrow--dark">{t['lab.r_eyebrow']}</span>
            <h2 id="l-ritual-title">{t['lab.r_title']}</h2>
            <p>{t['lab.r_body']}</p>
          </div>
          <Photo name="leavein-ritual" className="l-ritual-a" alt={t['lab.r_title']} sizes="(max-width: 860px) 100vw, 40vw" />
          <Photo name="macro-2" className="l-ritual-b" alt="" sizes="(max-width: 860px) 60vw, 26vw" />
          <Photo name="leavein-tonic" className="l-ritual-c" alt="" sizes="(max-width: 860px) 60vw, 22vw" />
        </div>
      </section>

      {/* 10 · Closing */}
      <section className="l-close" aria-labelledby="l-close-title">
        <Photo name="wavy-wide-2" className="l-close-photo" alt="" />
        <div className="l-close-copy">
          <span className="l-eyebrow">{t['lab.cl_eyebrow']}</span>
          <h2 id="l-close-title">{t['lab.cl_title']}</h2>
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
        ghost={t['lab.fx_name_ph']}
      />
    </div>
  );
}
