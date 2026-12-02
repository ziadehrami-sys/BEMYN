import { notFound } from 'next/navigation';
import Checkout from '@/components/site/Checkout';
import { getContent } from '@/lib/content';
import { one, q } from '@/lib/db';
import { effectiveHairId, ownedSession } from '@/lib/diagnosis';
import { Locale } from '@/lib/i18n';
import { enabledProviders } from '@/lib/payments';
import { getSettings } from '@/lib/settings';

export const metadata = { robots: { index: false, follow: false } };

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { id } = await params;
  const locale = (await params).locale as Locale;
  const s = await ownedSession(id);
  if (!s || !s.customer_id || !effectiveHairId(s)) notFound();
  const [t, settings, products, customer] = await Promise.all([
    getContent(locale),
    getSettings(),
    q<{ sku: string; name_en: string; name_ar: string; price_jod: string; image_url: string | null }>(
      'SELECT sku, name_en, name_ar, price_jod, image_url FROM products WHERE active AND sku = ANY($1::text[]) ORDER BY kind DESC',
      [s.recommended_skus],
    ),
    one<{ name: string | null; phone: string | null }>('SELECT name, phone FROM customers WHERE id = $1', [s.customer_id]),
  ]);
  const ar = locale === 'ar';
  const providers = enabledProviders(settings.payment_providers).map((p) => ({ id: p.id, label: ar ? p.label_ar : p.label_en }));
  const tt = Object.fromEntries(Object.entries(t).filter(([k]) => k.startsWith('checkout.')));
  const phoneLocal = customer?.phone?.startsWith('+962') ? '0' + customer.phone.slice(4) : customer?.phone ?? '';

  return (
    <section className="section" style={{ paddingTop: 48 }}>
      <div className="container">
        <h1 style={{ fontSize: '2.2rem' }}>{t['checkout.title']}</h1>
        <p className="muted">
          Hair ID <span dir="ltr">{effectiveHairId(s)}</span>
        </p>
        <Checkout
          sessionId={s.id}
          locale={locale}
          t={tt}
          products={products.map((p) => ({ sku: p.sku, name: ar ? p.name_ar : p.name_en, price: Number(p.price_jod), image: p.image_url }))}
          providers={providers}
          cities={settings.cities}
          deliveryFee={settings.delivery_fee_jod}
          freeOver={settings.free_delivery_over_jod}
          subDiscountPct={settings.subscription_discount_pct}
          intervalWeeks={settings.subscription_interval_weeks}
          prefill={{ name: customer?.name ?? String(s.profile?.name ?? ''), phone: phoneLocal }}
        />
      </div>
    </section>
  );
}
