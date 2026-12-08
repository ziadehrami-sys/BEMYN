import { accountId } from '@/lib/account';
import AccountLogin from '@/components/site/AccountLogin';
import AccountTabs, { type AccountData } from '@/components/site/AccountTabs';
import { getContent } from '@/lib/content';
import { one, q } from '@/lib/db';
import { effectiveHairId, type SessionRow } from '@/lib/diagnosis';
import { DIM_LABELS } from '@/lib/engine/types';
import { Locale } from '@/lib/i18n';
import { identityStory } from '@/lib/identity-story';
import { pageMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  return { ...(await pageMetadata('/account', locale, { title: `${t['account.title']} · bemyn`, description: t['account.lede'] })), robots: { index: false } };
}

export default async function Account({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  const ar = locale === 'ar';
  const L = ar ? 'ar' : 'en';
  const id = await accountId();

  let data: AccountData | null = null;
  if (id) {
    const customer = await one<{ name: string | null }>('SELECT name FROM customers WHERE id = $1', [id]);
    const s = await one<SessionRow>(
      `SELECT * FROM diagnosis_sessions WHERE customer_id = $1 AND hair_id IS NOT NULL ORDER BY completed_at DESC NULLS LAST, updated_at DESC LIMIT 1`,
      [id],
    );
    const order = await one<{ order_number: string; created_at: string; total: string; items: { name: string }[]; session_id: string }>(
      `SELECT order_number, created_at, total, items, session_id FROM orders WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [id],
    );
    const hairId = s ? effectiveHairId(s) : null;
    const name = (typeof s?.profile?.name === 'string' ? s.profile.name : null) ?? customer?.name ?? '';
    const products = s
      ? await q<{ name_en: string; name_ar: string }>(
          `SELECT name_en, name_ar FROM products WHERE sku = ANY($1::text[]) ORDER BY array_position(ARRAY['shampoo','conditioner','mask','leave_in','other','serum'], kind)`,
          [s.recommended_skus],
        )
      : [];
    const labels = [DIM_LABELS.scalp[L], DIM_LABELS.texture[L], DIM_LABELS.porosity[L], DIM_LABELS.damage[L]];
    // Reorder the routine she last bought, or her current routine if she has not ordered yet.
    const reorderSession = order?.session_id ?? s?.id ?? null;
    data = {
      name,
      hairId,
      tokens: hairId ? hairId.split(' ').map((tok, i) => ({ tok, label: labels[i] })) : [],
      story: hairId ? identityStory(hairId, ar ? 'ar' : 'en', name, s?.answers ?? []) : [],
      resultHref: s && hairId ? `/${locale}/result/${s.id}` : null,
      routine: products.map((p) => (ar ? p.name_ar : p.name_en)),
      reorderHref: reorderSession ? `/${locale}/checkout/${reorderSession}` : null,
      lastOrder: order
        ? {
            number: Number(order.order_number),
            date: new Date(order.created_at).toLocaleDateString(ar ? 'ar-JO' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
            total: order.total,
            items: order.items.map((x) => x.name),
          }
        : null,
      fittingHref: `/${locale}/hair-id`,
    };
  }

  return (
    <div className="atelier acct-page">
      <section className="acct-head">
        <div className="r-wrap">
          <span className="a-eyebrow">{t['account.eyebrow']}</span>
          <h1>{data?.name ? (t['account.hello'] ?? '').replace('{name}', data.name) : t['account.title']}</h1>
          {!data && <p className="r-lede">{t['account.lede']}</p>}
        </div>
      </section>
      <section className="acct-body">
        <div className="r-wrap">{data ? <AccountTabs t={t} d={data} /> : <AccountLogin locale={locale} t={t} />}</div>
      </section>
    </div>
  );
}
