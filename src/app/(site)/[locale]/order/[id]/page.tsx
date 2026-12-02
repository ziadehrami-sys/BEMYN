import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getContent } from '@/lib/content';
import { one } from '@/lib/db';
import { SESSION_COOKIE } from '@/lib/diagnosis';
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
    status: string;
    payment_status: string;
    type: string;
    items: { name: string; unit_price: number }[];
  }>('SELECT order_number, session_id, total, status, payment_status, type, items FROM orders WHERE id = $1', [id]);
  if (!order || jar.get(SESSION_COOKIE)?.value !== order.session_id) notFound();
  const t = await getContent(locale);
  return (
    <section className="section center">
      <div className="container narrow">
        <span className="eyebrow">#{order.order_number}</span>
        <h1 style={{ fontSize: '2.3rem' }}>{t['checkout.thanks_title']}</h1>
        <p className="muted">{t['checkout.thanks_body']}</p>
        <div className="card" style={{ textAlign: 'start', marginTop: 24 }}>
          {order.items.map((it, i) => (
            <div className="product" key={i}>
              <span>{it.name}</span>
              <span className="price">{Number(it.unit_price).toFixed(2)} JOD</span>
            </div>
          ))}
          <div className="totals">
            <div className="grand">
              <span>{t['checkout.total']}</span>
              <span>{Number(order.total).toFixed(2)} JOD</span>
            </div>
          </div>
        </div>
        <p style={{ marginTop: 24 }}>
          <Link href={`/${locale}`}>bemyn</Link>
        </p>
      </div>
    </section>
  );
}
