import { JsonLd } from '@/components/site/Chrome';
import { RUBRIC, REFERENCES } from '@/lib/ai/rubric';
import { getContent } from '@/lib/content';
import { DIMS, DIM_LABELS } from '@/lib/engine/types';
import { Locale, siteUrl } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/science', locale);
}

const SOURCES: Record<string, { en: string; ar: string }> = {
  scalp: { en: 'Voice · photo (partly) · day-after-wash question · tissue blot test', ar: 'الصوت · الصورة (جزئياً) · سؤال تاني يوم بعد الغسيل · اختبار المحرمة' },
  hijab: { en: 'Voice · one direct question', ar: 'الصوت · سؤال مباشر واحد' },
  texture: { en: 'Photos · hair-type model · voice · air-dry question · single-strand test', ar: 'الصور · نموذج نوع الشعر · الصوت · سؤال النشفان الطبيعي · اختبار الشعرة' },
  thickness: { en: 'Finger-roll test · sewing-thread comparison · how rich products feel', ar: 'اختبار فرك الشعرة · مقارنة بخيط الخياطة · تفاعل الشعر مع المنتجات الثقيلة' },
  porosity: { en: 'Wetting, drying and water-mist questions', ar: 'أسئلة التبلّل والنشفان ورشّ المي' },
  damage: { en: 'Photos of the ends · voice · colour and heat history', ar: 'صور الأطراف · الصوت · تاريخ الصبغة والحرارة' },
};

export default async function Science({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const ar = locale === 'ar';
  return (
    <section className="section">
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
      <div className="container narrow">
        <span className="eyebrow">{t['nav.science']}</span>
        <h1>{t['science.title']}</h1>
        <p className="muted" style={{ fontSize: '1.15rem' }}>
          {t['science.intro']}
        </p>

        <h2 style={{ marginTop: 56 }}>{t['science.sources_title']}</h2>
        <div className="id-legend">
          {DIMS.map((d) => (
            <div className="row" key={d} style={{ gridTemplateColumns: '150px 1fr' }}>
              <strong>{DIM_LABELS[d][ar ? 'ar' : 'en']}</strong>
              <span>
                {SOURCES[d][ar ? 'ar' : 'en']}
                {!ar && (
                  <span className="muted small" style={{ display: 'block', marginTop: 6 }}>
                    {RUBRIC[d].photo}
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>

        <h2 style={{ marginTop: 56 }}>{t['science.limits_title']}</h2>
        <p>{t['science.limits_body']}</p>

        <h2 style={{ marginTop: 56 }}>{t['science.refs_title']}</h2>
        <ol className="small muted" style={{ paddingInlineStart: 20 }}>
          {REFERENCES.map((r) => (
            <li key={r.label} style={{ marginBottom: 8 }}>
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
      </div>
    </section>
  );
}
