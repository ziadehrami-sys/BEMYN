import { notFound } from 'next/navigation';
import Checkout from '@/components/site/Checkout';
import { getContent } from '@/lib/content';
import { one, q } from '@/lib/db';
import { effectiveHairId, ownedSession } from '@/lib/diagnosis';
import { ADD_ONS } from '@/lib/routine';
import { Locale } from '@/lib/i18n';
import { enabledProviders } from '@/lib/payments';
import { getSettings } from '@/lib/settings';

export const metadata = { robots: { index: false, follow: false } };

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams?: Promise<{ add?: string }>;
}) {
  const { id } = await params;
  const add = (await searchParams)?.add;
  const locale = (await params).locale as Locale;
  const s = await ownedSession(id);
  const hairId = s ? effectiveHairId(s) : null;
  if (!s || !s.customer_id || !hairId) notFound();
  const [t, settings, products, customer] = await Promise.all([
    getContent(locale),
    getSettings(),
    q<{ sku: string; kind: string; name_en: string; name_ar: string; price_jod: string }>(
      `SELECT sku, kind, name_en, name_ar, price_jod FROM products WHERE active AND sku = ANY($1::text[]) ORDER BY array_position(ARRAY['shampoo','conditioner','mask','leave_in','other','serum'], kind)`,
      [[...s.recommended_skus, ...ADD_ONS]],
    ),
    one<{ name: string | null; phone: string | null }>('SELECT name, phone FROM customers WHERE id = $1', [s.customer_id]),
  ]);
  const ar = locale === 'ar';
  const providers = enabledProviders(settings.payment_providers).map((p) => ({ id: p.id, label: ar ? p.label_ar : p.label_en }));
  const tt = Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith('checkout.') || k.startsWith('offer.') || k === 'result.for' || k === 'result.per_day' || k === 'at.origin'));
  const phoneLocal = customer?.phone?.startsWith('+962') ? '0' + customer.phone.slice(4) : customer?.phone ?? '';
  const bottleName = String(s.profile?.name ?? '');

  return (
    <div className="atelier c-page">
      <header className="c-head">
        <span className="a-eyebrow">{t['checkout.eyebrow']}</span>
        <h1>{t['checkout.title']}</h1>
        <p className="c-id">
          Hair ID <b dir="ltr">{hairId.split(' ').join(' · ')}</b>
        </p>
      </header>
      <Checkout
        sessionId={s.id}
        locale={locale}
        t={tt}
        hairId={hairId}
        bottleName={bottleName}
        products={products.map((p) => ({
          sku: p.sku,
          kind: p.kind,
          name: ar ? p.name_ar : p.name_en,
          price: Number(p.price_jod),
        }))}
        initial={[...s.recommended_skus, ...(add && (ADD_ONS as readonly string[]).includes(add) ? [add] : [])]}
        providers={providers}
        cities={settings.cities}
        deliveryFee={settings.delivery_fee_jod}
        freeOver={settings.free_delivery_over_jod}
        subDiscountPct={settings.subscription_discount_pct}
        intervalWeeks={settings.subscription_interval_weeks}
        prefill={{ name: customer?.name ?? bottleName, phone: phoneLocal }}
      />
    </div>
  );
}
