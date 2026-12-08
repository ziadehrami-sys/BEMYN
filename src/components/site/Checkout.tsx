'use client';

import { useMemo, useState } from 'react';
import { priceBasket, ROUTINE_DAYS } from '@/lib/bundles';
import { productArtHtml, realBottleHtml } from '@/lib/real-bottle';

interface Props {
  sessionId: string;
  locale: 'en' | 'ar';
  t: Record<string, string>;
  hairId: string;
  bottleName: string;
  products: { sku: string; kind: string; name: string; price: number }[];
  providers: { id: string; label: string }[];
  cities: string[];
  deliveryFee: number;
  freeOver: number;
  subDiscountPct: number;
  intervalWeeks: number;
  prefill: { name: string; phone: string };
  /** Ticked at the start: her routine (plus anything she chose to add on the result page). */
  initial?: string[];
}

export default function Checkout(p: Props) {
  const { t } = p;
  const [skus, setSkus] = useState<string[]>(p.initial ? p.products.map((x) => x.sku).filter((x) => p.initial!.includes(x)) : p.products.map((x) => x.sku));
  const [type, setType] = useState<'one_time' | 'subscription'>('one_time');
  const [provider, setProvider] = useState(p.providers[0]?.id ?? 'cod');
  const [ship, setShip] = useState({ name: p.prefill.name, phone: p.prefill.phone, city: p.cities[0] ?? '', area: '', email: '', notes: '' });
  const [referral, setReferral] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Same offer rules as the result page and the order API: the totals follow every tick.
  const full = useMemo(() => priceBasket(p.products.filter((x) => !p.initial || p.initial.includes(x.sku)).map((x) => ({ sku: x.sku, kind: x.kind, price: x.price }))), [p.products, p.initial]);
  const totals = useMemo(() => {
    const basket = priceBasket(p.products.filter((x) => skus.includes(x.sku)).map((x) => ({ sku: x.sku, kind: x.kind, price: x.price })));
    const subtotal = basket.total;
    const discount = type === 'subscription' ? (subtotal * p.subDiscountPct) / 100 : 0;
    const delivery = p.freeOver > 0 && subtotal - discount >= p.freeOver ? 0 : p.deliveryFee;
    return { basket, regular: basket.regular, subtotal, discount, delivery, total: subtotal - discount + delivery };
  }, [skus, type, p]);
  const inOffer = new Set(totals.basket.bundle?.skus ?? []);
  // She unticked something that the offer needs: say what it costs her, once, plainly.
  // With 3 products: one tap adds the next product and the 4-product price (70 JOD) applies.
  const nextAdd = totals.basket.upsell ? ['MK-01', 'GT-01', 'LI-01'].map((x) => p.products.find((y) => y.sku === x)).find((x) => x && !skus.includes(x.sku)) : undefined;
  const lostOffer = !nextAdd && full.bundle && (!totals.basket.bundle || totals.basket.bundle.price < full.bundle.price) ? full.bundle : null;

  const fmt = (n: number) => `${n.toFixed(2)} JOD`;
  const set = (k: keyof typeof ship) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setShip((s) => ({ ...s, [k]: e.target.value }));
  const code = p.hairId.split(' ').join(' · ');

  async function place() {
    setBusy(true);
    setError(null);
    try {
      const body = JSON.stringify({ sessionId: p.sessionId, skus, type, provider, referralCode: referral, shipping: ship });
      const send = () => fetch('/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      // A server that is just waking up can answer with an empty page. Try once more before
      // telling her anything, and never show her a raw technical message.
      let res = await send();
      let data = await res.json().catch(() => null);
      if (!data && res.status >= 500) {
        await new Promise((r) => setTimeout(r, 1200));
        res = await send();
        data = await res.json().catch(() => null);
      }
      if (!data) throw new Error(t['checkout.retry']);
      if (!res.ok) throw new Error(data.error || t['checkout.retry']);
      window.location.href = data.redirect;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  const valid = skus.length > 0 && ship.name.trim().length > 1 && ship.phone.replace(/\D/g, '').length > 7 && ship.area.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ship.email.trim());

  return (
    <div className="c-grid">
      <aside className="c-summary" aria-label={t['checkout.items']}>
        <h2>{t['checkout.items']}</h2>
        <ul className="c-items">
          {p.products.map((x) => {
            const on = skus.includes(x.sku);
            return (
              <li key={x.sku} className={on ? '' : 'off'}>
                <label>
                  <input type="checkbox" checked={on} onChange={() => setSkus((s) => (s.includes(x.sku) ? s.filter((y) => y !== x.sku) : [...s, x.sku]))} />
                  <span
                    className="c-bottle"
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{
                      __html: productArtHtml(x, { level: 1, name: p.bottleName, code }),
                    }}
                  />
                  <span className="c-item-copy">
                    <b>{x.name}</b>
                    {p.bottleName && (x.kind === 'shampoo' || x.kind === 'conditioner') && (
                      <small>
                        {t['result.for']} {p.bottleName}
                      </small>
                    )}
                  </span>
                  <span className="c-price" dir="ltr">
                    {fmt(x.price)}
                    {on && inOffer.has(x.sku) && <small className="c-in-offer">{t['checkout.in_offer']}</small>}
                    {on && totals.basket.gift?.sku === x.sku && <small className="c-in-offer">{t['checkout.gift']}</small>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <div className="c-plan" role="radiogroup" aria-label={t['checkout.plan']}>
          <button type="button" role="radio" aria-checked={type === 'one_time'} className={type === 'one_time' ? 'on' : ''} onClick={() => setType('one_time')}>
            <b>{t['checkout.one_time']}</b>
            <small>{t['checkout.one_time_note']}</small>
          </button>
          <button type="button" role="radio" aria-checked={type === 'subscription'} className={type === 'subscription' ? 'on' : ''} onClick={() => setType('subscription')}>
            <b>
              {t['checkout.subscription']} · −{p.subDiscountPct}%
            </b>
            <span className="c-plan-tag">{t['checkout.recommended']}</span>
            <small>
              {t['checkout.every']} {p.intervalWeeks} {t['checkout.weeks']}
            </small>
          </button>
        </div>

        {nextAdd && totals.basket.upsell && (
          <button type="button" className="c-upsell" onClick={() => setSkus((x) => [...x, nextAdd.sku])}>
            {(t['checkout.add_for'] ?? '').replace('{name}', nextAdd.name).replace('{total}', totals.basket.upsell.total.toFixed(0))}
            <span aria-hidden="true">+</span>
          </button>
        )}
        {lostOffer && (
          <p className="c-offer-hint" role="status">
            {(t[lostOffer.id === 'routine5' ? 'checkout.keep_offer5' : 'checkout.keep_offer4'] ?? '').replace('{price}', lostOffer.price.toFixed(0))}
          </p>
        )}
        <dl className="c-totals">
          <div>
            <dt>{t['checkout.subtotal']}</dt>
            <dd dir="ltr">{fmt(totals.regular)}</dd>
          </div>
          {totals.basket.bundle && (
            <div className="c-offer">
              <dt>{t[`offer.${totals.basket.bundle.id}`]}</dt>
              <dd dir="ltr">−{fmt(totals.basket.bundle.regular - totals.basket.bundle.price)}</dd>
            </div>
          )}
          {totals.basket.gift && (
            <div className="c-offer">
              <dt>{t['offer.gift']}</dt>
              <dd dir="ltr">−{fmt(totals.basket.gift.price)}</dd>
            </div>
          )}
          {totals.discount > 0 && (
            <div>
              <dt>{t['checkout.discount']}</dt>
              <dd dir="ltr">−{fmt(totals.discount)}</dd>
            </div>
          )}
          <div>
            <dt>{t['checkout.delivery']}</dt>
            <dd dir="ltr">{totals.delivery ? fmt(totals.delivery) : t['checkout.free']}</dd>
          </div>
          <div className="c-grand">
            <dt>{t['checkout.total']}</dt>
            <dd dir="ltr">{fmt(totals.total)}</dd>
          </div>
        </dl>
        {totals.total > 0 && <p className="c-per-day">{(t['result.per_day'] ?? '').replace('{n}', (totals.total / ROUTINE_DAYS).toFixed(2))}</p>}
        <p className="c-origin">{t['at.origin']}</p>
      </aside>

      <section className="c-form">
        <h2>{t['checkout.details']}</h2>
        <div className="c-fields">
          <label className="j-field">
            <span>{t['checkout.name']}</span>
            <input type="text" value={ship.name} onChange={set('name')} autoComplete="name" />
          </label>
          <label className="j-field">
            <span>{t['checkout.phone']}</span>
            <input type="tel" inputMode="tel" value={ship.phone} onChange={set('phone')} autoComplete="tel" dir="ltr" />
          </label>
          <label className="j-field">
            <span>{t['checkout.city']}</span>
            <select value={ship.city} onChange={set('city')}>
              {p.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="j-field">
            <span>{t['checkout.area']}</span>
            <input type="text" value={ship.area} onChange={set('area')} />
          </label>
          <label className="j-field c-wide">
            <span>{t['checkout.email']}</span>
            <input type="email" inputMode="email" value={ship.email} onChange={set('email')} autoComplete="email" dir="ltr" />
            <small className="j-mute">{t['checkout.email_hint']}</small>
          </label>
          <label className="j-field c-wide">
            <span>{t['checkout.notes']}</span>
            <input type="text" value={ship.notes} onChange={set('notes')} />
          </label>
          <label className="j-field">
            <span>{t['checkout.referral']}</span>
            <input type="text" value={referral} onChange={(e) => setReferral(e.target.value.toUpperCase())} dir="ltr" maxLength={20} />
          </label>
        </div>

        <h2 className="c-pay-title">{t['checkout.payment']}</h2>
        <div className="j-chips" role="radiogroup" aria-label={t['checkout.payment']}>
          {p.providers.map((pr) => (
            <button key={pr.id} type="button" role="radio" aria-checked={provider === pr.id} className={`j-chip${provider === pr.id ? ' on' : ''}`} onClick={() => setProvider(pr.id)}>
              {pr.label}
            </button>
          ))}
        </div>
        {error && (
          <div className="j-alert" role="alert">
            {error}
          </div>
        )}
        <button type="button" className="a-btn c-place" disabled={!valid || busy} onClick={place}>
          {busy ? '…' : `${t['checkout.place']} · ${fmt(totals.total)}`}
        </button>
        <p className="c-mute">{t['checkout.confirm_note']}</p>
      </section>
    </div>
  );
}
