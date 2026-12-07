// The two routine offers, applied the same way on the result page, in the cart and when the
// order is saved (the server always recomputes; the browser only displays).
//
//   Full routine, 4 products, 70 JOD: shampoo + conditioner + hair mask + a leave-in
//     (the Leave-in, or the Hijabi Leave-In when that is her leave-in).
//   Full routine with hijab care, 5 products, 80 JOD: the 4 above + both leave-ins.
// Anything else (the Growth Serum, a second unit, a smaller routine) is charged at its
// catalog price and shown separately. No other package price exists.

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
  /** Lines (or extra units) outside the bundle, at catalog price. */
  extras: { sku: string; qty: number; price: number }[];
  total: number;
  /** The same basket at catalog prices. */
  regular: number;
  saving: number;
}

export const ROUTINE_PRICES = { routine4: 70, routine5: 80 } as const;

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
  const has = (sku: string) => (qty.get(sku) ?? 0) > 0;
  const firstOfKind = (kind: string) => [...unit.values()].find((l) => l.kind === kind && has(l.sku))?.sku;

  const shampoo = firstOfKind('shampoo');
  const conditioner = firstOfKind('conditioner');
  const core = shampoo && conditioner && has(SKU.mask);
  let bundle: Bundle | null = null;
  if (core && has(SKU.leaveIn) && has(SKU.hijabi)) {
    bundle = { id: 'routine5', price: ROUTINE_PRICES.routine5, regular: 0, skus: [shampoo!, conditioner!, SKU.mask, SKU.leaveIn, SKU.hijabi] };
  } else if (core && (has(SKU.leaveIn) || has(SKU.hijabi))) {
    bundle = { id: 'routine4', price: ROUTINE_PRICES.routine4, regular: 0, skus: [shampoo!, conditioner!, SKU.mask, has(SKU.leaveIn) ? SKU.leaveIn : SKU.hijabi] };
  }

  const left = new Map(qty);
  if (bundle) {
    for (const s of bundle.skus) left.set(s, (left.get(s) ?? 0) - 1);
    bundle.regular = round(bundle.skus.reduce((t, s) => t + (unit.get(s)?.price ?? 0), 0));
  }
  const extras = [...left.entries()].filter(([, n]) => n > 0).map(([sku, n]) => ({ sku, qty: n, price: unit.get(sku)?.price ?? 0 }));
  const extraTotal = extras.reduce((t, e) => t + e.price * e.qty, 0);
  const regular = round([...qty.entries()].reduce((t, [s, n]) => t + (unit.get(s)?.price ?? 0) * n, 0));
  const total = round((bundle?.price ?? 0) + extraTotal);
  return { bundle, extras, total, regular, saving: round(regular - total) };
}
