import { z } from 'zod';
import { one, q } from '@/lib/db';
import { effectiveHairId, ownedSession } from '@/lib/diagnosis';
import { bad, clientInfo, json } from '@/lib/http';
import { normalizePhone } from '@/lib/otp';
import { enabledProviders, PROVIDERS } from '@/lib/payments';
import { rateLimit } from '@/lib/ratelimit';
import { priceBasket } from '@/lib/bundles';
import { ADD_ONS } from '@/lib/routine';
import { getSettings } from '@/lib/settings';

const Body = z.object({
  sessionId: z.string().uuid(),
  skus: z.array(z.string().max(40)).min(1).max(6),
  type: z.enum(['one_time', 'subscription']),
  provider: z.string().max(30),
  referralCode: z.string().max(20).optional().default(''),
  shipping: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().min(6).max(25),
    city: z.string().min(2).max(40),
    area: z.string().trim().min(2).max(80),
    // no street needed: the courier calls her for the exact address
    email: z.string().trim().toLowerCase().email().max(160),
    address: z.string().trim().max(200).optional().default(''),
    notes: z.string().max(300).optional().default(''),
  }),
});

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export async function POST(req: Request) {
  const { ip } = await clientInfo();
  if (!rateLimit(`order:${ip}`, 10, 60 * 60_000)) return bad('Too many orders, try again later.', 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad('Please check your delivery details.');
  const b = parsed.data;

  const s = await ownedSession(b.sessionId);
  if (!s || !s.customer_id) return bad('Session not found', 404);

  // A double tap, or the checkout retrying after a slow first answer, must not create a
  // second order: return the one this Hair ID placed in the last few minutes.
  const recent = await one<{ id: string; payment_provider: string }>(
    `SELECT id, payment_provider FROM orders WHERE session_id = $1 AND created_at > now() - interval '3 minutes' ORDER BY created_at DESC LIMIT 1`,
    [s.id],
  );
  if (recent && recent.payment_provider === 'cod') return json({ ok: true, orderId: recent.id, redirect: `/${s.locale}/order/${recent.id}` });
  const settings = await getSettings();
  if (!settings.cities.includes(b.shipping.city)) return bad('We do not deliver to that city yet.');
  const phone = normalizePhone(b.shipping.phone);
  if (!phone) return bad('Invalid phone number.');
  const providers = enabledProviders(settings.payment_providers);
  const provider = providers.find((p) => p.id === b.provider);
  if (!provider) return bad('Payment method not available.');

  // Only her own formula plus the add-ons; prices always come from the database.
  const allowed = new Set<string>([...(s.recommended_skus ?? []), ...ADD_ONS]);
  if (b.skus.some((x) => !allowed.has(x))) return bad('No products selected.');
  const products = await q<{ sku: string; kind: string; name_en: string; name_ar: string; price_jod: string }>(
    'SELECT sku, kind, name_en, name_ar, price_jod FROM products WHERE active AND sku = ANY($1::text[])',
    [b.skus],
  );
  if (products.length === 0) return bad('No products selected.');
  // The routine offers (70 / 80 JOD, hijab scalp care free with 3+) are applied here, on the server, with the same rules the
  // result page and cart display. Bundled items carry their catalog price for display and a
  // proportional share of the package price, so a card payment charges exactly the total.
  const basket = priceBasket(products.map((p) => ({ sku: p.sku, kind: p.kind, price: Number(p.price_jod) })));
  const inBundle = new Set(basket.bundle?.skus ?? []);
  const items = products.map((p) => {
    const list = Number(p.price_jod);
    const gift = basket.gift?.sku === p.sku;
    const share = gift ? 0 : basket.bundle && inBundle.has(p.sku) ? r3((list * basket.bundle.price) / basket.bundle.regular) : list;
    return {
      sku: p.sku,
      name: s.locale === 'ar' ? p.name_ar : p.name_en,
      qty: 1,
      unit_price: share,
      list_price: list,
      offer: gift ? 'gift' : basket.bundle && inBundle.has(p.sku) ? basket.bundle.id : undefined,
    };
  });
  if (basket.bundle) {
    // Rounding: make the bundled shares add up to the package price exactly.
    const bundled = items.filter((it) => it.offer && it.offer !== 'gift');
    const drift = r3(basket.bundle.price - bundled.reduce((t, it) => t + it.unit_price, 0));
    bundled[bundled.length - 1].unit_price = r3(bundled[bundled.length - 1].unit_price + drift);
  }
  const subtotal = r3(items.reduce((sum, it) => sum + it.unit_price * it.qty, 0));

  let discountPct = 0;
  if (b.type === 'subscription') discountPct += settings.subscription_discount_pct;
  let referral: string | null = null;
  const code = b.referralCode.trim().toUpperCase();
  if (code) {
    const ref = await one<{ id: string }>('SELECT id FROM customers WHERE referral_code = $1', [code]);
    const firstOrder = await one<{ n: number }>('SELECT count(*)::int AS n FROM orders WHERE customer_id = $1', [s.customer_id]);
    if (ref && ref.id !== s.customer_id && firstOrder && firstOrder.n === 0) {
      discountPct += settings.referral_discount_pct;
      referral = code;
    }
  }
  const discount = r3((subtotal * Math.min(discountPct, 50)) / 100);
  const free = settings.free_delivery_over_jod > 0 && subtotal - discount >= settings.free_delivery_over_jod;
  const deliveryFee = free ? 0 : settings.delivery_fee_jod;
  const total = r3(subtotal - discount + deliveryFee);

  const order = await one<{ id: string; order_number: string }>(
    `INSERT INTO orders (customer_id, session_id, hair_id, items, subtotal, discount, delivery_fee, total, type,
                         interval_weeks, next_delivery_at, payment_provider, payment_status, shipping, referral_code)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
             CASE WHEN $9 = 'subscription' THEN (now() + ($10::int || ' weeks')::interval)::date ELSE NULL END,
             $11,'pending',$12,$13)
     RETURNING id, order_number`,
    [
      s.customer_id,
      s.id,
      effectiveHairId(s),
      JSON.stringify(items),
      subtotal,
      discount,
      deliveryFee,
      total,
      b.type,
      b.type === 'subscription' ? settings.subscription_interval_weeks : null,
      provider.id,
      JSON.stringify({ ...b.shipping, phone }),
      referral,
    ],
  );
  if (b.shipping.name) {
    await q(`UPDATE customers SET name = COALESCE(name, $2), city = $3, stage = $4, referred_by = COALESCE(referred_by, $5), email = COALESCE($6, email), updated_at = now() WHERE id = $1`, [
      s.customer_id,
      b.shipping.name,
      b.shipping.city,
      b.type === 'subscription' ? 'subscriber' : 'customer',
      referral,
      b.shipping.email || null,
    ]);
  }

  try {
    const start = await PROVIDERS[provider.id].start({
      id: order!.id,
      order_number: Number(order!.order_number),
      total,
      currency: 'JOD',
      locale: s.locale,
      items,
    });
    await q('UPDATE orders SET payment_status = $2, provider_ref = $3 WHERE id = $1', [order!.id, start.status, start.providerRef ?? null]);
    return json({ ok: true, orderId: order!.id, redirect: start.redirectUrl ?? `/${s.locale}/order/${order!.id}` });
  } catch (e) {
    console.error('[orders] payment start failed', e);
    await q(`UPDATE orders SET payment_status = 'failed' WHERE id = $1`, [order!.id]);
    return bad('Payment could not be started. Please try another method.', 502);
  }
}
