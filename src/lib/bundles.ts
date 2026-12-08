// Routine prices, applied the same way on the result page, in the cart and when the order is
// saved (the server always recomputes; the browser only displays). Founder rules, 2026-12-07:
//
//   - Hijab scalp care is a free gift when she takes 3 or more other products (it is not counted).
//   - 4 products: 70 JOD.
//   - 5 or more products: 80 JOD, the full haircare journey.
//   - 1 to 3 products: catalog prices, with an offer to add one product for 70 JOD in total.
// One unit of each product is in the offer; extra units are charged at catalog price.

import { SKU } from './routine';

export interface PriceLine {
  sku: string;
  kind: string;
  price: number;
  qty?: number;
  name?: string;
}

export interface Bundle {
  id: 'routine4' | 'routine5';
  price: number;
  /** What the same products cost one by one. */
  regular: number;
  skus: string[];
}

export interface Priced {
  bundle: Bundle | null;
  /** The free hijab scalp care, when she has earned it. */
  gift: { sku: string; price: number } | null;
  /** Lines (or extra units) outside the offer, at catalog price. */
  extras: { sku: string; qty: number; price: number }[];
  total: number;
  /** The same basket at catalog prices. */
  regular: number;
  saving: number;
  /** With 3 products: what adding one more costs in total (70 JOD). */
  upsell: { total: number } | null;
}

export const ROUTINE_PRICES = { routine4: 70, routine5: 80 } as const;
export const GIFT_FROM = 3;

const round = (n: number) => Math.round(n * 100) / 100;

export function priceBasket(lines: PriceLine[]): Priced {
  const qty = new Map<string, number>();
  const unit = new Map<string, PriceLine>();
  for (const l of lines) {
    const n = Math.max(0, Math.floor(l.qty ?? 1));
    if (!n) continue;
    qty.set(l.sku, (qty.get(l.sku) ?? 0) + n);
    unit.set(l.sku, l);
  }
  // Products that count toward the offer: one unit of each, the hijab scalp care aside.
  const counted = [...qty.keys()].filter((s) => s !== SKU.hijabi);
  const n = counted.length;
  const gift = qty.has(SKU.hijabi) && n >= GIFT_FROM ? { sku: SKU.hijabi, price: unit.get(SKU.hijabi)!.price } : null;

  let bundle: Bundle | null = null;
  if (n >= 5) bundle = { id: 'routine5', price: ROUTINE_PRICES.routine5, regular: 0, skus: counted };
  else if (n === 4) bundle = { id: 'routine4', price: ROUTINE_PRICES.routine4, regular: 0, skus: counted };

  const left = new Map(qty);
  if (bundle) {
    for (const s of bundle.skus) left.set(s, (left.get(s) ?? 0) - 1);
    bundle.regular = round(bundle.skus.reduce((t, s) => t + (unit.get(s)?.price ?? 0), 0));
  }
  if (gift) left.set(SKU.hijabi, (left.get(SKU.hijabi) ?? 0) - 1);
  const extras = [...left.entries()].filter(([, k]) => k > 0).map(([sku, k]) => ({ sku, qty: k, price: unit.get(sku)?.price ?? 0 }));
  const extraTotal = extras.reduce((t, e) => t + e.price * e.qty, 0);
  const regular = round([...qty.entries()].reduce((t, [s, k]) => t + (unit.get(s)?.price ?? 0) * k, 0));
  const total = round((bundle?.price ?? 0) + extraTotal);
  // only when the 4-product price really is cheaper than what she pays now plus one product
  const upsell = n === 3 ? { total: round(ROUTINE_PRICES.routine4 + (extraTotal - counted.reduce((t, s) => t + (unit.get(s)?.price ?? 0), 0))) } : null;
  return { bundle, gift, extras, total, regular, saving: round(regular - total), upsell };
}

/** On average a routine lasts 1.5 to 2 months; the founder asked us to count 2 months. */
export const ROUTINE_DAYS = 60;
