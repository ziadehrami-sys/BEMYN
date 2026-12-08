import Link from 'next/link';
import { notFound } from 'next/navigation';
import ShareCard from '@/components/site/ShareCard';
import { productArtHtml, realBottleHtml } from '@/lib/real-bottle';
import { getContent } from '@/lib/content';
import { one, q } from '@/lib/db';
import { effectiveHairId, ownedSession, REFINE_BELOW } from '@/lib/diagnosis';
import { ROUTINE_DAYS } from '@/lib/bundles';
import { parseHairId } from '@/lib/engine/engine';
import { CLASS_LABELS, DIM_CLASSES, DIM_LABELS, DIMS, Dim, Evidence } from '@/lib/engine/types';
import { Locale } from '@/lib/i18n';
import { priceBasket } from '@/lib/bundles';
import { identityStory } from '@/lib/identity-story';
import { recommendRoutine } from '@/lib/routine';

export const metadata = { robots: { index: false, follow: false } };

const SOURCE_LABEL: Record<string, { en: string; ar: string }> = {
  voice: { en: 'What you said', ar: 'اللي حكيتيه' },
  text: { en: 'What you said', ar: 'اللي حكيتيه' },
  keywords: { en: 'What you said', ar: 'اللي حكيتيه' },
  photo: { en: 'What we saw', ar: 'اللي شفناه' },
  perfectcorp: { en: 'Hair-type model', ar: 'نموذج نوع الشعر' },
  answer: { en: 'What you answered', ar: 'جوابك' },
  microtest: { en: 'Your at-home test', ar: 'اختبارك بالبيت' },
};

const STAGES: { key: 'root' | 'strand' | 'story'; dims: Dim[] }[] = [
  { key: 'root', dims: ['scalp', 'hijab'] },
  { key: 'strand', dims: ['texture', 'thickness', 'porosity'] },
  { key: 'story', dims: ['damage'] },
];

// Answer notes are stored as: You answered "<answer>" to "<question>" (or the Arabic form).
function splitNote(note: string): { answer: string; question: string } | null {
  const m = /^You answered "(.+)" to "(.+)"$/.exec(note) ?? /^جوابك "(.+)" على سؤال "(.+)"$/.exec(note);
  return m ? { answer: m[1], question: m[2] } : null;
}

function tokenFor(dim: Dim, parts: Record<Dim, string>): string {
  switch (dim) {
    case 'scalp':
      return parts.scalp;
    case 'hijab':
      return parts.hijab === '1' ? '1' : '—';
    case 'texture':
      return parts.texture;
    case 'thickness':
      return parts.thickness;
    case 'porosity':
      return `P${parts.porosity}`;
    case 'damage':
      return `D${parts.damage}`;
  }
}

export default async function ResultPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams?: Promise<{ refined?: string }>;
}) {
  const refined = (await searchParams)?.refined === '1';
  const { id } = await params;
  const locale = (await params).locale as Locale;
  const s = await ownedSession(id);
  const hairId = s ? effectiveHairId(s) : null;
  if (!s || !hairId || !s.customer_id) notFound();
  const parts = parseHairId(hairId);
  if (!parts) notFound();
  const t = await getContent(locale);
  const ar = locale === 'ar';
  const L = ar ? 'ar' : 'en';

  const [products, customer] = await Promise.all([
    q<{ sku: string; kind: string; name_en: string; name_ar: string; description_en: string | null; description_ar: string | null; price_jod: string; image_url: string | null }>(
      `SELECT sku, kind, name_en, name_ar, description_en, description_ar, price_jod, image_url FROM products WHERE sku = ANY($1::text[]) AND active ORDER BY array_position(ARRAY['shampoo','conditioner','mask','leave_in','other','serum'], kind)`,
      [s.recommended_skus],
    ),
    one<{ referral_code: string | null }>('SELECT referral_code FROM customers WHERE id = $1', [s.customer_id]),
  ]);
  // Why each product is in her routine, and the routine offer she gets (same rules as the cart).
  const goals = Array.isArray(s.profile?.goals) ? (s.profile.goals as string[]) : [];
  const { reasons } = recommendRoutine({ hairId, mapped: products.filter((p) => p.kind === 'shampoo' || p.kind === 'conditioner'), answers: s.answers, goals });
  const basket = priceBasket(products.map((p) => ({ sku: p.sku, kind: p.kind, price: Number(p.price_jod) })));
  const inOffer = new Set(basket.bundle?.skus ?? []);
  // With 3 products she is offered one more (mask first) for 70 JOD in total.
  const upsellPick = basket.upsell
    ? await one<{ sku: string; name_en: string; name_ar: string }>(
        `SELECT sku, name_en, name_ar FROM products WHERE active AND sku = ANY($1::text[]) AND NOT (sku = ANY($2::text[])) ORDER BY array_position($1::text[], sku) LIMIT 1`,
        [['MK-01', 'GT-01', 'LI-01'], s.recommended_skus],
      )
    : null;
  const pname = (sku: string) => {
    const p = products.find((x) => x.sku === sku);
    return p ? (ar ? p.name_ar : p.name_en) : sku;
  };

  // For each dimension, show the evidence that supports the class we chose.
  const support = (dim: Dim): Evidence[] => {
    const chosen = parts[dim];
    return s.evidence
      .filter((e) => e.dim === dim)
      .filter((e) => {
        const vals = DIM_CLASSES[dim].map((c) => e.likelihood[c] ?? 0);
        return (e.likelihood[chosen] ?? 0) >= Math.max(...vals) - 1e-9;
      })
      .slice(0, 3);
  };
  const name = typeof s.profile?.name === 'string' ? s.profile.name : '';
  const tokens = hairId.split(' ');
  const tokenLabels = [DIM_LABELS.scalp[L], DIM_LABELS.texture[L], DIM_LABELS.porosity[L], DIM_LABELS.damage[L]];
  const code = tokens.join(' · ');

  return (
    <div className="atelier r-page">
      <section className="r-hero">
        <div className="r-bottles" aria-hidden="true">
          <div dangerouslySetInnerHTML={{ __html: realBottleHtml({ level: 1, name, code, product: 'CONDITIONER' }) }} />
          <div dangerouslySetInnerHTML={{ __html: realBottleHtml({ level: 1, name, code, product: 'SHAMPOO' }) }} />
        </div>
        <div className="r-hero-copy">
          <span className="a-eyebrow">
            {name ? `${name} · ` : ''}
            {t['result.eyebrow']}
          </span>
          <h1>{t['result.title']}</h1>
          <p className="r-lede">{t['result.lede']}</p>
          <ol className="r-code" dir="ltr">
            {tokens.map((tok, i) => (
              <li key={i}>
                <b>{tok}</b>
                <span dir={ar ? 'rtl' : 'ltr'}>{tokenLabels[i]}</span>
              </li>
            ))}
          </ol>
          {s.needs_review && <p className="r-note">{t['result.review_note']}</p>}
          <div className="r-actions">
            <Link className="a-btn" href={`/${locale}/checkout/${s.id}`}>
              {t['result.buy']} <span aria-hidden="true">↗</span>
            </Link>
            <a className="r-link" href="#why">
              {t['result.why']}
            </a>
          </div>
        </div>
      </section>

      {/* Her Hair Identity in plain words: what her hair is like and what it needs */}
      <section className="r-story" aria-labelledby="r-story-title">
        <div className="r-wrap r-story-grid">
          <span className="a-eyebrow" id="r-story-title">
            {t['result.story_eyebrow']}
          </span>
          <div className="r-story-text">
            {identityStory(hairId, ar ? 'ar' : 'en', name, s.answers).map((para, i) => (
              <p key={i} className={i === 0 ? 'r-story-open' : undefined}>
                {para}
              </p>
            ))}
          </div>
        </div>
      </section>

      <section className="r-why" id="why">
        <div className="r-wrap">
          <span className="a-eyebrow">{t['result.why_eyebrow']}</span>
          <h2>{t['result.why']}</h2>
          <p className="r-lede">{t['result.why_body']}</p>
          {refined && <p className="r-refined" role="status">{t['result.refined']}</p>}
          {(() => {
            // Readings below 80%: offer a few more questions (worded as precision, not doubt)
            const low = DIMS.filter((d) => typeof s.confidence?.[d] === 'number' && s.confidence[d] < REFINE_BELOW);
            return low.length ? (
              <div className="r-refine">
                <div>
                  <b>{t['result.refine_title']}</b>
                  <span>{(t['result.refine_body'] ?? '').replace('{dims}', low.map((d) => DIM_LABELS[d][L]).join(ar ? ' و' : ' & '))}</span>
                </div>
                <Link className="a-btn" href={`/${locale}/hair-id?refine=${s.id}`}>
                  {t['result.refine_go']} <span aria-hidden="true">↗</span>
                </Link>
              </div>
            ) : null;
          })()}
          {STAGES.map((st, si) => (
            <div className="r-stage" key={st.key}>
              <div className="r-stage-head">
                <span>0{si + 1}</span>
                <h3>{t[`at.${st.key}_title`]}</h3>
              </div>
              <div className="r-dims">
                {st.dims.map((d) => {
                  const ev = support(d);
                  const conf = s.confidence?.[d];
                  return (
                    <article className="r-dim" key={d}>
                      <header>
                        <span className="r-tok" dir="ltr">
                          {tokenFor(d, parts)}
                        </span>
                        <div>
                          <span className="r-dim-label">{DIM_LABELS[d][L]}</span>
                          <strong>
                            {CLASS_LABELS[d][parts[d]][L]}
                          </strong>
                        </div>
                      </header>
                      {typeof conf === 'number' && (
                        <div className="r-conf">
                          <i>
                            <b style={{ transform: `scaleX(${Math.min(1, conf).toFixed(3)})` }} />
                          </i>
                          <span>
                            {/* words first: "74% confidence" reads as "26% wrong about me" */}
                            {t[conf >= 0.95 ? 'result.conf_certain' : conf >= REFINE_BELOW ? 'result.conf_very' : 'result.conf_likely']}{' '}
                            <small dir="ltr">{Math.round(conf * 100)}%</small>
                          </span>
                        </div>
                      )}
                      {ev.length > 0 ? (
                        <ul>
                          {ev.map((e) => {
                            const note = (ar ? e.note_ar ?? e.note_en : e.note_en) ?? '';
                            const qa = splitNote(note);
                            return (
                              <li key={e.id}>
                                <em>{SOURCE_LABEL[e.source]?.[L] ?? e.source}</em>
                                {qa ? (
                                  <>
                                    <b>{ar ? `«${qa.answer}»` : `“${qa.answer}”`}</b>
                                    <small>{qa.question}</small>
                                  </>
                                ) : (
                                  <>
                                    {note}
                                    {e.quote && (e.source === 'voice' || e.source === 'text' || e.source === 'keywords') ? (ar ? ` — «${e.quote}»` : ` — “${e.quote}”`) : ''}
                                  </>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="r-mute">{t['result.no_evidence']}</p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="r-formula">
        <div className="r-wrap">
          <span className="a-eyebrow">{t['result.formula_eyebrow']}</span>
          <h2>{t['result.formula']}</h2>
          <p className="r-lede">{t['result.formula_body']}</p>
          <div className="r-products">
            {products.map((p) => (
              <article className="r-product" key={p.sku}>
                <div
                  className="r-product-bottle"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{
                    __html: productArtHtml(p, { level: 1, name, code }),
                  }}
                />
                <div className="r-product-copy">
                  <span className="r-mute r-small" dir="ltr">
                    {p.sku}
                  </span>
                  <h3>{ar ? p.name_ar : p.name_en}</h3>
                  {reasons[p.sku] ? <p className="r-reason">{reasons[p.sku][L]}</p> : (ar ? p.description_ar : p.description_en) && <p>{ar ? p.description_ar : p.description_en}</p>}
                  {name && (p.kind === 'shampoo' || p.kind === 'conditioner') && (
                    <p className="r-made">
                      {t['result.for']} <b>{name}</b>
                    </p>
                  )}
                  <span className="r-price" dir="ltr">
                    {Number(p.price_jod).toFixed(2)} JOD
                  </span>
                  {inOffer.has(p.sku) && <span className="r-in-offer">{t['result.in_offer']}</span>}
                  {basket.gift?.sku === p.sku && <span className="r-in-offer">{t['result.gift']}</span>}
                </div>
              </article>
            ))}
          </div>
          {basket.bundle && (
            <div className="r-offer">
              <div>
                <span className="a-eyebrow">{t['offer.label']}</span>
                <strong className="r-offer-name">{t[`offer.${basket.bundle.id}`]}</strong>
                <p>
                  {basket.bundle.skus.map(pname).join(' · ')}
                </p>
              </div>
              <div className="r-offer-price" dir="ltr">
                <s>{basket.bundle.regular.toFixed(2)}</s> <b>{basket.bundle.price.toFixed(2)} JOD</b>
              </div>
            </div>
          )}
          {basket.upsell && upsellPick && (
            <Link className="r-upsell" href={`/${locale}/checkout/${s.id}?add=${upsellPick.sku}`}>
              {(t['checkout.add_for'] ?? '').replace('{name}', ar ? upsellPick.name_ar : upsellPick.name_en).replace('{total}', basket.upsell.total.toFixed(0))}
              <span aria-hidden="true">+</span>
            </Link>
          )}
          {basket.bundle && basket.extras.length > 0 && (
            <p className="r-extras">
              {t['result.extras']}{' '}
              {basket.extras.map((x) => `${pname(x.sku)} ${x.price.toFixed(2)} JOD`).join(' · ')}
            </p>
          )}
          <div className="r-buy">
            <div>
              <span className="r-mute">{t['checkout.total']}</span>
              <b dir="ltr">{basket.total.toFixed(2)} JOD</b>
              {basket.saving > 0 && (
                <span className="r-save">
                  {(t['result.saving'] ?? '').replace('{n}', basket.saving.toFixed(0))}
                </span>
              )}
              {basket.total > 0 && (
                <span className="r-mute r-small">{(t['result.per_day'] ?? '').replace('{n}', (basket.total / ROUTINE_DAYS).toFixed(2))}</span>
              )}
              <span className="r-mute r-small">{t['result.free_delivery']}</span>
            </div>
            <Link className="a-btn" href={`/${locale}/checkout/${s.id}`}>
              {t['result.buy']} <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <p className="r-origin">{t['at.origin']}</p>
        </div>
      </section>

      <section className="r-share">
        <div className="r-wrap">
          <div>
            <span className="a-eyebrow">{t['result.share_eyebrow']}</span>
            <h2>{t['result.share_title']}</h2>
            <p>{t['result.referral']}</p>
          </div>
          <ShareCard sessionId={s.id} label={t['result.share']} code={customer?.referral_code ?? null} copyLabel={t['result.copy']} />
        </div>
      </section>

      <p className="r-retake">
        <Link href={`/${locale}/hair-id`}>{t['result.retake']}</Link>
      </p>
    </div>
  );
}
