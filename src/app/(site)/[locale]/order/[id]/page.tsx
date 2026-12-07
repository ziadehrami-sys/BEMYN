import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { realBottleHtml } from '@/lib/real-bottle';
import { getContent } from '@/lib/content';
import { one } from '@/lib/db';
import { ownedIds, SESSION_COOKIE } from '@/lib/diagnosis';
import { Locale } from '@/lib/i18n';

export const metadata = { robots: { index: false, follow: false } };

export default async function OrderPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { id } = await params;
  const locale = (await params).locale as Locale;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const jar = await cookies();
  const order = await one<{
    order_number: string;
    session_id: string;
    total: string;
    discount: string;
    delivery_fee: string;
    status: string;
    payment_status: string;
    type: string;
    hair_id: string | null;
    bottle_name: string | null;
    items: { name: string; unit_price: number; list_price?: number; offer?: 'routine4' | 'routine5' | 'gift' }[];
  }>(
    `SELECT o.order_number, o.session_id, o.total, o.discount, o.delivery_fee, o.status, o.payment_status, o.type, o.items,
            COALESCE(o.hair_id, s.final_hair_id, s.hair_id) AS hair_id, s.profile->>'name' AS bottle_name
       FROM orders o LEFT JOIN diagnosis_sessions s ON s.id = o.session_id
      WHERE o.id = $1`,
    [id],
  );
  if (!order || !ownedIds(jar.get(SESSION_COOKIE)?.value).includes(order.session_id)) notFound();
  const t = await getContent(locale);
  const code = order.hair_id ? order.hair_id.split(' ').join(' · ') : '';
  const steps = [t['order.step1'], t['order.step2'], t['order.step3']];
  return (
    <div className="atelier o-page">
      <section className="o-hero">
        <div
          className="o-bottle"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: realBottleHtml({ level: 1, name: order.bottle_name ?? '', code }) }}
        />
        <div className="o-copy">
          <span className="a-eyebrow" dir="ltr">
            #{order.order_number}
          </span>
          <h1>{t['checkout.thanks_title']}</h1>
          <p className="r-lede">{t['checkout.thanks_body']}</p>
          <dl className="c-totals o-lines">
            {order.items.map((it, i) => (
              <div key={i}>
                <dt>{it.name}</dt>
                <dd dir="ltr">{Number(it.list_price ?? it.unit_price).toFixed(2)} JOD</dd>
              </div>
            ))}
            {(() => {
              const offer = order.items.find((it) => it.offer && it.offer !== 'gift')?.offer;
              const gift = order.items.find((it) => it.offer === 'gift');
              const saving = order.items.reduce((t, it) => t + (it.offer && it.offer !== 'gift' ? Number(it.list_price ?? it.unit_price) - Number(it.unit_price) : 0), 0);
              return (
                <>
                  {offer && saving > 0.005 && (
                    <div className="c-offer">
                      <dt>{t[`offer.${offer}`]}</dt>
                      <dd dir="ltr">−{saving.toFixed(2)} JOD</dd>
                    </div>
                  )}
                  {gift && (
                    <div className="c-offer">
                      <dt>{t['offer.gift']}</dt>
                      <dd dir="ltr">−{Number(gift.list_price ?? 0).toFixed(2)} JOD</dd>
                    </div>
                  )}
                </>
              );
            })()}
            {Number(order.discount) > 0 && (
              <div>
                <dt>{t['checkout.discount']}</dt>
                <dd dir="ltr">−{Number(order.discount).toFixed(2)} JOD</dd>
              </div>
            )}
            <div>
              <dt>{t['checkout.delivery']}</dt>
              <dd dir="ltr">{Number(order.delivery_fee) > 0 ? `${Number(order.delivery_fee).toFixed(2)} JOD` : t['checkout.free']}</dd>
            </div>
            <div className="c-grand">
              <dt>{t['checkout.total']}</dt>
              <dd dir="ltr">{Number(order.total).toFixed(2)} JOD</dd>
            </div>
          </dl>
          <h2>{t['order.next_title']}</h2>
          <ol className="o-steps">
            {steps.map((s, i) => (
              <li key={i}>
                <span>0{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <Link className="a-btn a-btn--ghost" href={`/${locale}`}>
            {t['order.back']}
          </Link>
        </div>
      </section>
    </div>
  );
}
