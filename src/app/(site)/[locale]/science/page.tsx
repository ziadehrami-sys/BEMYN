import Link from 'next/link';
import { JsonLd } from '@/components/site/Chrome';
import { RUBRIC, REFERENCES } from '@/lib/ai/rubric';
import { getContent } from '@/lib/content';
import { DIM_LABELS, Dim } from '@/lib/engine/types';
import { Locale, siteUrl } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/science', locale);
}

const SOURCES: Record<Dim, { en: string; ar: string }> = {
  scalp: { en: 'Voice · photo (partly) · day-after-wash question · tissue blot test', ar: 'الصوت · الصورة (جزئياً) · سؤال تاني يوم بعد الغسيل · اختبار المحرمة' },
  hijab: { en: 'Voice · one direct question', ar: 'الصوت · سؤال مباشر واحد' },
  texture: { en: 'Photos · hair-type model · voice · air-dry question · single-strand test', ar: 'الصور · نموذج نوع الشعر · الصوت · سؤال النشفان الطبيعي · اختبار الشعرة' },
  thickness: { en: 'Finger-roll test · sewing-thread comparison · how rich products feel', ar: 'اختبار فرك الشعرة · مقارنة بخيط الخياطة · تفاعل الشعر مع المنتجات الثقيلة' },
  porosity: { en: 'Wetting, drying and water-mist questions', ar: 'أسئلة التبلّل والنشفان ورشّ المي' },
  damage: { en: 'Photos of the ends · voice · colour and heat history', ar: 'صور الأطراف · الصوت · تاريخ الصبغة والحرارة' },
};

const STAGES: { key: 'root' | 'strand' | 'story'; dims: Dim[] }[] = [
  { key: 'root', dims: ['scalp', 'hijab'] },
  { key: 'strand', dims: ['texture', 'thickness', 'porosity'] },
  { key: 'story', dims: ['damage'] },
];

export default async function Science({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const ar = locale === 'ar';
  const L = ar ? 'ar' : 'en';
  return (
    <div className="atelier s-page">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: t['science.title'],
          description: t['science.intro'],
          inLanguage: locale,
          url: `${siteUrl()}/${locale}/science`,
          publisher: { '@type': 'Organization', name: 'bemyn' },
          citation: REFERENCES.map((r) => r.label),
        }}
      />
      <section className="s-hero">
        <div className="s-hero-copy">
          <span className="a-eyebrow">{t['nav.science']}</span>
          <h1>{t['science.title']}</h1>
          <p className="r-lede">{t['science.intro']}</p>
        </div>
        <figure className="s-hero-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/campaign/textures-l.webp"
            srcSet="/campaign/textures-800.webp 800w, /campaign/textures-l.webp 1448w"
            sizes="(max-width: 860px) 100vw, 50vw"
            alt={t['science.photo_alt']}
            width={1448}
            height={1086}
          />
        </figure>
      </section>

      <section className="s-method">
        <div className="r-wrap">
          <span className="a-eyebrow">{t['science.method_eyebrow']}</span>
          <h2>{t['science.method_title']}</h2>
          <p className="r-lede">{t['science.method_body']}</p>
          <ol className="s-steps">
            {[1, 2, 3].map((n) => (
              <li key={n}>
                <span>0{n}</span>
                <h3>{t[`science.step${n}_title`]}</h3>
                <p>{t[`science.step${n}_body`]}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="s-sources">
        <div className="r-wrap">
          <h2>{t['science.sources_title']}</h2>
          {STAGES.map((st, si) => (
            <div className="r-stage" key={st.key}>
              <div className="r-stage-head">
                <span>0{si + 1}</span>
                <h3>{t[`at.${st.key}_title`]}</h3>
              </div>
              <dl className="s-rows">
                {st.dims.map((d) => (
                  <div key={d}>
                    <dt>{DIM_LABELS[d][L]}</dt>
                    <dd>
                      {SOURCES[d][L]}
                      {!ar && <small>From a photo: {RUBRIC[d].photo}</small>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>

      <section className="s-limits">
        <div className="r-wrap">
          <span className="a-eyebrow">{t['science.limits_eyebrow']}</span>
          <h2>{t['science.limits_title']}</h2>
          <p>{t['science.limits_body']}</p>
        </div>
      </section>

      <section className="s-refs">
        <div className="r-wrap">
          <h2>{t['science.refs_title']}</h2>
          <ol>
            {REFERENCES.map((r) => (
              <li key={r.label}>
                {r.url ? (
                  <a href={r.url} rel="noopener" target="_blank">
                    {r.label}
                  </a>
                ) : (
                  r.label
                )}
              </li>
            ))}
          </ol>
          <Link className="a-btn" href={`/${locale}/hair-id`}>
            {t['at.hero_cta']} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
