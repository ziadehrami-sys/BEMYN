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

// Every woman is different: illustrative Hair IDs, never a diagnosis of the person shown.
const FACES = [
  { src: 'red-curls-p', code: 'B C3 P2 D1' },
  { src: 'amira-p', code: 'O1 W2 P2 D0' },
  { src: 'waves-light-p', code: 'D W1 P1 D2' },
  { src: 'portrait-straight-800', code: 'O S2 P2 D0' },
  { src: 'hijab-light-p', code: 'B1 S1 P1 D1' },
  { src: 'yasmeen-p', code: 'D W3 P2 D1' },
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
// Prices in JOD, as in the products table (migrations/007_routine_and_prices.sql).
const PRODUCTS: { key: string; named: boolean; price: number; x: number; y: number }[] = [
  { key: 'shampoo', named: true, price: 23, x: 20.5, y: 27 },
  { key: 'conditioner', named: true, price: 23, x: 37, y: 27 },
  { key: 'mask', named: false, price: 26, x: 56, y: 64 },
  { key: 'leavein', named: false, price: 17, x: 60.7, y: 22 },
  { key: 'hijabi', named: false, price: 17, x: 73.3, y: 22 },
  { key: 'tonic', named: false, price: 29, x: 85.7, y: 30 },
];

const TRUST_ICONS: Record<number, string> = {
  1: 'M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4',
  2: 'M8 5v14M16 5v14',
  3: 'M3 7h18v10H3zM3 11h18M7 15h3',
  4: 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5zM12 15v2',
};

const SCIENCE_DIMS: Dim[] = ['scalp', 'hijab', 'texture', 'thickness', 'porosity', 'damage'];

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const ar = locale === 'ar';
  const L = ar ? 'ar' : 'en';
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
      {/* 1 · Hero: one photograph, two textures, equal. The hair moves; she does not. */}
      <section className="v-hero" aria-labelledby="v-hero-title" data-scene="hero">
        <div className="v-hero-media" data-breeze>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/campaign/hero-identity-l.webp"
            srcSet="/campaign/hero-identity-800.webp 800w, /campaign/hero-identity-l.webp 1672w"
            sizes="(max-width: 760px) 135vw, 76vw"
            width={1672}
            height={941}
            alt={t['v.hero_alt']}
            fetchPriority="high"
            decoding="async"
          />
          <canvas aria-hidden="true" />
        </div>
        <div className="v-hero-copy">
          <span className="l-eyebrow l-eyebrow--dark" data-enter>
            {t['v.hero_eyebrow']}
          </span>
          <h1 id="v-hero-title">
            <span className="v-line" data-enter>
              {t['v.hero_l1']}
            </span>
            <span className="v-line v-line--em" data-enter>
              {t['v.hero_l2']}
            </span>
          </h1>
          <p className="v-hero-body" data-enter>
            {t['v.hero_body']}
          </p>
          <div className="v-hero-act" data-enter>
            <Link className="l-btn l-btn--plum" href={`/${locale}/hair-id`}>
              {t['v.hero_cta'] ?? t['at.hero_cta']} <span aria-hidden="true">{ar ? '↖' : '↗'}</span>
            </Link>
            <small>{t['v.hero_note']}</small>
          </div>
        </div>
      </section>

      {/* 2 · The problem, in the Brand Bible's words */}
      <section className="v-shelf" id="manifesto" aria-labelledby="v-shelf-title" data-scene="problem">
        <div className="l-wrap v-shelf-grid">
          <Photo name="for-everyone" className="v-shelf-photo" alt={t['v.ps_alt']} sizes="(max-width: 860px) 100vw, 55vw" />
          <div className="v-shelf-copy" data-reveal>
            <span className="l-eyebrow l-eyebrow--dark">{t['v.ps_eyebrow']}</span>
            <h2 id="v-shelf-title">
              <span>{t['v.ps_title1']}</span> <em>{t['v.ps_title2']}</em>
            </h2>
            <p>{t['v.ps_body']}</p>
          </div>
        </div>
      </section>

      {/* 3 · What a Hair Identity is, with one worked example (same rules as the fitting) */}
      <section className="v-hid" id="hair-identity" aria-labelledby="v-hid-title">
        <div className="l-wrap v-hid-grid">
          <div className="v-hid-copy" data-reveal>
            <span className="l-eyebrow l-eyebrow--dark">{t['v.hid_eyebrow']}</span>
            <h2 id="v-hid-title">{t['v.hid_title']}</h2>
            <p>{t['v.hid_body']}</p>
            <Link className="l-btn l-btn--plum" href={`/${locale}/hair-id`}>
              {t['v.hero_cta'] ?? t['at.hero_cta']} <span aria-hidden="true">{ar ? '↖' : '↗'}</span>
            </Link>
          </div>
          <figure className="v-hid-card" data-reveal>
            <figcaption>{t['v.hid_example']}</figcaption>
            <p className="v-hid-code" dir="ltr">
              {t['v.hid_code'].split(' ').map((tok) => (
                <b key={tok}>{tok}</b>
              ))}
            </p>
            <dl className="v-hid-rows">
              {t['v.hid_rows'].split('\n').map((row) => {
                const [k, v] = row.split('|');
                return (
                  <div key={k}>
                    <dt dir="ltr">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                );
              })}
            </dl>
            <div className="v-hid-routine">
              <span>{t['v.hid_routine_t']}</span>
              <ul>
                {t['v.hid_routine'].split('\n').map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p className="v-hid-price">
                <b>{t['v.hid_price']}</b> <s>{t['v.hid_was']}</s>
              </p>
            </div>
            <small>{t['v.hid_note']}</small>
          </figure>
        </div>
      </section>

      <section className="l-problem" aria-labelledby="l-problem-title">
        <div className="l-wrap l-problem-grid">
          <div className="l-problem-copy">
            <span className="l-eyebrow l-eyebrow--dark">{t['lab.p_eyebrow']}</span>
            <h2 id="l-problem-title" className="v-split">
              <span>{t['lab.p_title']}</span> <em>{t['v.pl_title2']}</em>
            </h2>
            <p>{t['v.pl_body']}</p>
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
        <div className="l-wrap v-turn">
          <p className="v-stat" data-reveal>
            <b dir="ltr">{t['v.stat_n']}</b>
            <span>
              {t['v.stat']}
              <small>{t['v.stat_src']}</small>
            </span>
          </p>
        </div>
        <div className="l-wrap l-belief">
          <p className="l-belief-title" data-reveal>
            <span>{t['v.pt_title1']}</span> <em>{t['v.pt_title2']}</em>
          </p>
          <p className="l-belief-body" data-reveal>
            {t['v.pt_body']}
          </p>
        </div>
        <div className="l-wrap v-cost">
          <h3 data-reveal>{t['v.pc_title']}</h3>
          <ol>
            {[1, 2, 3].map((n) => (
              <li key={n} data-reveal style={{ transitionDelay: `${(n - 1) * 110}ms` }}>
                <b>{t[`v.pc${n}_t`]}</b>
                <span>{t[`v.pc${n}_b`]}</span>
              </li>
            ))}
          </ol>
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

      {/* 2b · Every woman is different */}
      <section className="v-faces" aria-labelledby="v-faces-title">
        <div className="l-wrap">
          <div className="v-faces-head" data-reveal>
            <span className="l-eyebrow l-eyebrow--dark">{t['v.g_eyebrow']}</span>
            <h2 id="v-faces-title">{t['v.g_title']}</h2>
            <p>{t['v.g_body']}</p>
          </div>
        </div>
        <ul className="v-faces-row">
          {FACES.map((f, i) => (
            <li key={f.src} data-reveal style={{ transitionDelay: `${i * 80}ms` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/campaign/${f.src}.webp`} alt="" width={640} height={800} loading="lazy" decoding="async" />
              <span dir="ltr" aria-hidden="true">
                {f.code}
              </span>
            </li>
          ))}
        </ul>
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
        <Photo name="hijab-vanity" className="l-hijab-photo" alt={t['lab.h_eyebrow']} sizes="(max-width: 860px) 100vw, 50vw" />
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
              <span className="l-badge">{p.named ? t['lab.c_named'] : t[`v.who_${p.key}`]}</span>
              <span className="l-price">
                <b dir="ltr">{p.price}</b> {t['v.jod']}
              </span>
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
          <Photo name="shampoo-linen" className="l-ritual-b" alt="" sizes="(max-width: 860px) 60vw, 26vw" />
          <Photo name="leavein-tonic" className="l-ritual-c" alt="" sizes="(max-width: 860px) 60vw, 22vw" />
        </div>
      </section>

      {/* 9b · Trust: facts only */}
      <section className="v-trust" aria-labelledby="v-trust-title">
        <div className="l-wrap">
          <span className="l-eyebrow l-eyebrow--dark">{t['v.t_eyebrow']}</span>
          <h2 id="v-trust-title">{t['v.t_title']}</h2>
          <ul className="v-trust-list">
            <li data-reveal>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" /></svg>
              <b>{t['v.t_origin_t']}</b>
              <span>{t['v.t_origin_b']}</span>
            </li>
            {[3, 1, 2, 4].map((n, i) => (
              <li key={n} data-reveal style={{ transitionDelay: `${(i + 1) * 80}ms` }}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={TRUST_ICONS[n]} />
                </svg>
                <b>{t[`home.promise_${n}_title`]}</b>
                <span>{t[`home.promise_${n}_body`]}</span>
              </li>
            ))}
          </ul>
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
