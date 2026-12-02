'use client';

import { useMemo, useState } from 'react';

interface Props {
  sessionId: string;
  locale: 'en' | 'ar';
  t: Record<string, string>;
  products: { sku: string; name: string; price: number; image?: string | null }[];
  providers: { id: string; label: string }[];
  cities: string[];
  deliveryFee: number;
  freeOver: number;
  subDiscountPct: number;
  intervalWeeks: number;
  prefill: { name: string; phone: string };
}

export default function Checkout(p: Props) {
  const { t } = p;
  const [skus, setSkus] = useState<string[]>(p.products.map((x) => x.sku));
  const [type, setType] = useState<'one_time' | 'subscription'>('one_time');
  const [provider, setProvider] = useState(p.providers[0]?.id ?? 'cod');
  const [ship, setShip] = useState({ name: p.prefill.name, phone: p.prefill.phone, city: p.cities[0] ?? '', area: '', address: '', notes: '' });
  const [referral, setReferral] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totals = useMemo(() => {
    const subtotal = p.products.filter((x) => skus.includes(x.sku)).reduce((s, x) => s + x.price, 0);
    const discount = type === 'subscription' ? (subtotal * p.subDiscountPct) / 100 : 0;
    const delivery = p.freeOver > 0 && subtotal - discount >= p.freeOver ? 0 : p.deliveryFee;
    return { subtotal, discount, delivery, total: subtotal - discount + delivery };
  }, [skus, type, p]);

  const fmt = (n: number) => `${n.toFixed(2)} JOD`;
  const set = (k: keyof typeof ship) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setShip((s) => ({ ...s, [k]: e.target.value }));

  async function place() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: p.sessionId, skus, type, provider, referralCode: referral, shipping: ship }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error');
      window.location.href = data.redirect;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  const valid = skus.length > 0 && ship.name.trim().length > 1 && ship.phone.length > 7 && ship.area.trim() && ship.address.trim().length > 3;

  return (
    <div className="grid g2" style={{ gap: 36, alignItems: 'start' }}>
      <div>
        <div className="card">
          {p.products.map((x) => (
            <label className="product" key={x.sku}>
              <input
                type="checkbox"
                checked={skus.includes(x.sku)}
                onChange={() => setSkus((s) => (s.includes(x.sku) ? s.filter((y) => y !== x.sku) : [...s, x.sku]))}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {x.image && <img src={x.image} alt="" className="product-thumb" />}
              <span>{x.name}</span>
              <span className="price">{fmt(x.price)}</span>
            </label>
          ))}
          <div className="seg" style={{ marginTop: 18 }}>
            <button type="button" className={`option ${type === 'one_time' ? 'sel' : ''}`} onClick={() => setType('one_time')}>
              {t['checkout.one_time']}
            </button>
            <button type="button" className={`option ${type === 'subscription' ? 'sel' : ''}`} onClick={() => setType('subscription')}>
              {t['checkout.subscription']} · −{p.subDiscountPct}%
              <div className="muted small">
                {t['checkout.every']} {p.intervalWeeks} {t['checkout.weeks']}
              </div>
            </button>
          </div>
          <div className="totals">
            <div>
              <span>{t['checkout.subtotal']}</span>
              <span>{fmt(totals.subtotal)}</span>
            </div>
            {totals.discount > 0 && (
              <div>
                <span>{t['checkout.discount']}</span>
                <span>−{fmt(totals.discount)}</span>
              </div>
            )}
            <div>
              <span>{t['checkout.delivery']}</span>
              <span>{fmt(totals.delivery)}</span>
            </div>
            <div className="grand">
              <span>{t['checkout.total']}</span>
              <span>{fmt(totals.total)}</span>
            </div>
          </div>
        </div>
      </div>

      <div>
        <label className="field">
          <span>{t['checkout.name']}</span>
          <input type="text" value={ship.name} onChange={set('name')} autoComplete="name" />
        </label>
        <label className="field">
          <span>{t['checkout.phone']}</span>
          <input type="tel" value={ship.phone} onChange={set('phone')} autoComplete="tel" dir="ltr" />
        </label>
        <div className="grid g2" style={{ gap: 12 }}>
          <label className="field">
            <span>{t['checkout.city']}</span>
            <select value={ship.city} onChange={set('city')}>
              {p.cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t['checkout.area']}</span>
            <input type="text" value={ship.area} onChange={set('area')} />
          </label>
        </div>
        <label className="field">
          <span>{t['checkout.address']}</span>
          <input type="text" value={ship.address} onChange={set('address')} autoComplete="street-address" />
        </label>
        <label className="field">
          <span>{t['checkout.notes']}</span>
          <input type="text" value={ship.notes} onChange={set('notes')} />
        </label>
        <label className="field">
          <span>{t['checkout.referral']}</span>
          <input type="text" value={referral} onChange={(e) => setReferral(e.target.value.toUpperCase())} dir="ltr" maxLength={20} />
        </label>
        <div className="field">
          <span className="muted small">{t['checkout.payment']}</span>
          <div className="chips" style={{ marginTop: 8 }}>
            {p.providers.map((pr) => (
              <button key={pr.id} type="button" className={`chip ${provider === pr.id ? 'sel' : ''}`} onClick={() => setProvider(pr.id)}>
                {pr.label}
              </button>
            ))}
          </div>
        </div>
        {error && <div className="alert err">{error}</div>}
        <button className="btn block" disabled={!valid || busy} onClick={place}>
          {busy ? '…' : `${t['checkout.place']} · ${fmt(totals.total)}`}
        </button>
      </div>
    </div>
  );
}
