import 'server-only';
import { siteUrl } from '../i18n';

// Payment providers behind one interface. Cash on delivery works today; Stripe
// works once a supported legal entity is set up; a Jordanian gateway (HyperPay,
// Network International / N-Genius, MEPS, Tap…) is added by implementing the
// same interface and listing its id in Admin → Settings → payment_providers.

export interface OrderForPayment {
  id: string;
  order_number: number;
  total: number;
  currency: string;
  locale: string;
  items: { sku: string; name: string; qty: number; unit_price: number }[];
}

export interface PaymentStart {
  status: 'cod_pending' | 'pending';
  redirectUrl?: string;
  providerRef?: string;
}

export interface PaymentProvider {
  id: string;
  label_en: string;
  label_ar: string;
  available(): boolean;
  start(order: OrderForPayment): Promise<PaymentStart>;
}

const cod: PaymentProvider = {
  id: 'cod',
  label_en: 'Cash on delivery',
  label_ar: 'الدفع عند الاستلام',
  available: () => true,
  async start() {
    return { status: 'cod_pending' };
  },
};

const stripe: PaymentProvider = {
  id: 'stripe',
  label_en: 'Card',
  label_ar: 'بطاقة',
  available: () => !!process.env.STRIPE_SECRET_KEY,
  async start(order) {
    const key = process.env.STRIPE_SECRET_KEY!;
    const base = siteUrl();
    const form = new URLSearchParams();
    form.set('mode', 'payment');
    form.set('success_url', `${base}/${order.locale}/order/${order.id}?paid=1`);
    form.set('cancel_url', `${base}/${order.locale}/order/${order.id}?cancelled=1`);
    form.set('client_reference_id', order.id);
    form.set('metadata[order_id]', order.id);
    // JOD has 3 decimal places; Stripe expects the smallest unit (fils).
    const factor = order.currency.toUpperCase() === 'JOD' ? 1000 : 100;
    order.items.forEach((it, i) => {
      form.set(`line_items[${i}][quantity]`, String(it.qty));
      form.set(`line_items[${i}][price_data][currency]`, order.currency.toLowerCase());
      form.set(`line_items[${i}][price_data][unit_amount]`, String(Math.round(it.unit_price * factor)));
      form.set(`line_items[${i}][price_data][product_data][name]`, it.name);
    });
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Stripe ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = (await res.json()) as { id: string; url: string };
    return { status: 'pending', redirectUrl: data.url, providerRef: data.id };
  },
};

export const PROVIDERS: Record<string, PaymentProvider> = { cod, stripe };

export function enabledProviders(ids: string[]): PaymentProvider[] {
  return ids.map((id) => PROVIDERS[id]).filter((p): p is PaymentProvider => !!p && p.available());
}
