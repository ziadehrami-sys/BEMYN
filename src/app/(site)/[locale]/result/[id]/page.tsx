import Link from 'next/link';
import { notFound } from 'next/navigation';
import ShareCard from '@/components/site/ShareCard';
import { getContent } from '@/lib/content';
import { one, q } from '@/lib/db';
import { effectiveHairId, ownedSession } from '@/lib/diagnosis';
import { parseHairId } from '@/lib/engine/engine';
import { CLASS_LABELS, DIM_CLASSES, DIM_LABELS, DIMS, Dim, Evidence } from '@/lib/engine/types';
import { Locale } from '@/lib/i18n';

export const metadata = { robots: { index: false, follow: false } };

const SOURCE_LABEL: Record<string, { en: string; ar: string }> = {
  voice: { en: 'What you said', ar: 'اللي حكيتيه' },
  text: { en: 'What you wrote', ar: 'اللي كتبتيه' },
  keywords: { en: 'What you said', ar: 'اللي حكيتيه' },
  photo: { en: 'What we saw', ar: 'اللي شفناه' },
  perfectcorp: { en: 'Hair-type model', ar: 'نموذج نوع الشعر' },
  answer: { en: 'What you answered', ar: 'جوابك' },
  microtest: { en: 'Your at-home test', ar: 'اختبارك بالبيت' },
};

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

export default async function ResultPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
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
      'SELECT sku, kind, name_en, name_ar, description_en, description_ar, price_jod, image_url FROM products WHERE sku = ANY($1::text[]) AND active',
      [s.recommended_skus],
    ),
    one<{ referral_code: string | null }>('SELECT referral_code FROM customers WHERE id = $1', [s.customer_id]),
  ]);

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

  return (
    <section className="section" style={{ paddingTop: 48 }}>
      <div className="container narrow">
        <span className="eyebrow">{name ? `${name} · ` : ''}Hair ID</span>
        <h1 style={{ fontSize: '2.2rem' }}>{t['result.title']}</h1>
        <div className="idcode" style={{ margin: '22px 0 30px' }}>
          {hairId}
        </div>

        {s.needs_review && <div className="alert">{t['result.review_note']}</div>}

        <h2 style={{ fontSize: '1.6rem', marginTop: 30 }}>{t['result.why']}</h2>
        <ul className="evidence">
          {DIMS.map((d) => {
            const ev = support(d);
            const conf = s.confidence?.[d];
            return (
              <li key={d}>
                <span className="tok">{tokenFor(d, parts)}</span>
                <div>
                  <strong>
                    {DIM_LABELS[d][L]}: {CLASS_LABELS[d][parts[d]][L]}
                  </strong>
                  {typeof conf === 'number' && <span className="muted small"> · {Math.round(conf * 100)}%</span>}
                  <ul className="src">
                    {ev.map((e) => (
                      <li key={e.id}>
                        <em>{SOURCE_LABEL[e.source]?.[L] ?? e.source}:</em> {ar ? e.note_ar ?? e.note_en : e.note_en}
                        {e.quote && (e.source === 'voice' || e.source === 'text' || e.source === 'keywords') ? ` — “${e.quote}”` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ul>

        <h2 style={{ fontSize: '1.6rem', marginTop: 44 }}>{t['result.formula']}</h2>
        <div className="card">
          {products.map((p) => (
            <div className="product" key={p.sku}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.image_url && <img src={p.image_url} alt="" className="product-thumb" />}
              <div>
                <strong>{ar ? p.name_ar : p.name_en}</strong>
                <div className="muted small">
                  {p.sku} · {name ? `${ar ? 'باسم' : 'For'} ${name}` : ''}
                </div>
              </div>
              <span className="price">{Number(p.price_jod).toFixed(2)} JOD</span>
            </div>
          ))}
          <Link className="btn block" style={{ marginTop: 20 }} href={`/${locale}/checkout/${s.id}`}>
            {t['result.buy']}
          </Link>
        </div>

        <div className="card soft" style={{ marginTop: 28 }}>
          <p style={{ marginBottom: 14 }}>{t['result.referral']}</p>
          <ShareCard sessionId={s.id} label={t['result.share']} code={customer?.referral_code ?? null} />
        </div>

        <p className="center" style={{ marginTop: 30 }}>
          <Link href={`/${locale}/hair-id`}>{t['result.retake']}</Link>
        </p>
      </div>
    </section>
  );
}
