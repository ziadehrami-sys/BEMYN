import Link from 'next/link';
import LabScenes from '@/components/site/LabScenes';
import { getContent } from '@/lib/content';
import { DIM_LABELS, Dim } from '@/lib/engine/types';
import { Locale } from '@/lib/i18n';
import { SIGNAL_SOURCES } from '@/lib/science';
import { pageMetadata } from '@/lib/seo';

// "The thinking": what each reading changes in her formula. Moved off the homepage so the
// homepage tells one story, and this stays one tap away in the menu.
const SCIENCE_DIMS: Dim[] = ['scalp', 'hijab', 'texture', 'thickness', 'porosity', 'damage'];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  return pageMetadata('/thinking', locale, { title: `${t['lab.s_title']} · bemyn`, description: t['lab.s_body'] });
}

export default async function Thinking({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const ar = locale === 'ar';
  const L = ar ? 'ar' : 'en';
  const ingredients = (t['lab.s_ingredients'] || '').split('\n').filter((x) => x.includes('—'));
  const dimLabel = (d: Dim) => (d === 'hijab' ? t['lab.h_eyebrow'] : DIM_LABELS[d][L]);
  return (
    <div className="lab lab--page" data-locale={locale}>

      <section className="l-sci" id="thinking" aria-labelledby="l-sci-title" data-scene="science">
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

      <div className="l-wrap l-page-foot">
        <Link className="l-btn l-btn--plum" href={`/${locale}/hair-id`}>
          {t['v.hero_cta']} <span aria-hidden="true">{ar ? '↖' : '↗'}</span>
        </Link>
      </div>
      <LabScenes locale={locale} ghost={t['lab.fx_name_ph']} />
    </div>
  );
}
