import Link from 'next/link';
import { getContent } from '@/lib/content';
import { Locale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  return pageMetadata('/range', locale, { title: `${t['lab.c_eyebrow']} · bemyn`, description: t['lab.c_body'] });
}

// Pin positions (percent) on the collection photograph. No prices here: she sees them with
// her own routine, at the end of the fitting.
const PRODUCTS: { key: string; named: boolean; x: number; y: number }[] = [
  { key: 'shampoo', named: true, x: 20.5, y: 27 },
  { key: 'conditioner', named: true, x: 37, y: 27 },
  { key: 'mask', named: false, x: 56, y: 64 },
  { key: 'leavein', named: false, x: 60.7, y: 22 },
  { key: 'hijabi', named: false, x: 73.3, y: 22 },
  { key: 'tonic', named: false, x: 85.7, y: 30 },
];

export default async function Range({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  return (
    <div className="lab lab--range" data-locale={locale}>
      <section className="l-coll" id="collection" aria-labelledby="l-coll-title">
        <div className="l-coll-hero">
          <div className="l-coll-stage">
            <picture className="l-coll-photo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/campaign/range-lineup-l.webp"
                srcSet="/campaign/range-lineup-800.webp 800w, /campaign/range-lineup-l.webp 1600w"
                sizes="100vw"
                alt={t['lab.c_title']}
                fetchPriority="high"
                decoding="async"
              />
            </picture>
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
            <h1 id="l-coll-title">{t['lab.c_title']}</h1>
            <p>{t['lab.c_body']}</p>
          </div>
        </div>
        <ul className="l-wrap l-products" id="range">
          {PRODUCTS.map((p, i) => (
            <li key={p.key} id={`p-${p.key}`}>
              <span className="l-product-n">0{i + 1}</span>
              <h2>{t[`at.p_${p.key}`]}</h2>
              <p>{t[`at.p_${p.key}_d`]}</p>
              <span className="l-badge">{p.named ? t['lab.c_named'] : t[`v.who_${p.key}`]}</span>
            </li>
          ))}
        </ul>
        <div className="l-wrap l-coll-foot">
          <Link className="l-btn l-btn--light" href={`/${locale}/hair-id`}>
            {t['v.hero_cta'] ?? t['at.hero_cta']} <span aria-hidden="true">{locale === 'ar' ? '↖' : '↗'}</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
