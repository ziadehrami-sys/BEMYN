import { Flash, fmtDate, Pager } from '@/components/admin/Flash';
import { can } from '@/lib/auth/permissions';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { updateOrder } from '../../actions';

const STATUSES = ['new', 'confirmed', 'in_production', 'shipped', 'delivered', 'cancelled'];
const PAY = ['pending', 'cod_pending', 'paid', 'failed', 'refunded'];
const PAGE = 50;

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin('orders.read');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = STATUSES.includes(sp.status ?? '') ? sp.status! : '';
  const dueOnly = sp.due === '1';
  const rows = await q<{
    id: string; order_number: string; created_at: string; status: string; payment_status: string; payment_provider: string; type: string;
    interval_weeks: number | null; next_delivery_at: string | null; hair_id: string | null; total: string; items: { sku: string; name: string }[];
    shipping: { name: string; phone: string; city: string; area: string; address?: string; email?: string; notes?: string };
  }>(
    `SELECT * FROM orders
      WHERE ($1 = '' OR status = $1)
        AND ($2::boolean = false OR (type = 'subscription' AND status <> 'cancelled' AND next_delivery_at <= current_date + 7))
      ORDER BY created_at DESC LIMIT $3 OFFSET $4`,
    [status, dueOnly, PAGE + 1, (page - 1) * PAGE],
  );
  const canWrite = can(admin.role, 'orders.write');
  return (
    <>
      <h1>Orders</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="toolbar">
        <form>
          <select name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <label className="check" style={{ padding: 0 }}><input type="checkbox" name="due" value="1" defaultChecked={dueOnly} /> Subscriptions due in 7 days</label>
          <button className="btn small">Filter</button>
        </form>
        {can(admin.role, 'orders.export') && <a className="btn ghost small" href="/api/admin/export/orders">Export CSV</a>}
      </div>
      <table className="t">
        <thead><tr><th>#</th><th>Date</th><th>Customer</th><th>Hair ID · items</th><th>Type</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
        <tbody>
          {rows.slice(0, PAGE).map((o) => (
            <tr key={o.id}>
              <td className="mono">{o.order_number}</td>
              <td className="small">{fmtDate(o.created_at)}</td>
              <td>
                {o.shipping.name}
                <div className="mono small">{o.shipping.phone}</div>
                <div className="muted small">{o.shipping.city} · {o.shipping.area}{o.shipping.address ? ` · ${o.shipping.address}` : ''}{o.shipping.email ? ` · ${o.shipping.email}` : ''}{o.shipping.notes ? ` · ${o.shipping.notes}` : ''}</div>
              </td>
              <td><span className="mono">{o.hair_id}</span><div className="small">{o.items.map((i) => i.sku).join(' + ')}</div></td>
              <td>{o.type === 'subscription' ? <>sub · {o.interval_weeks}w<div className="small muted">next {o.next_delivery_at ? new Date(o.next_delivery_at).toISOString().slice(0, 10) : '—'}</div></> : 'one-time'}</td>
              <td>{Number(o.total).toFixed(2)}</td>
              <td colSpan={2}>
                {canWrite ? (
                  <form action={updateOrder} style={{ display: 'grid', gap: 6, minWidth: 170 }}>
                    <input type="hidden" name="id" value={o.id} />
                    <select name="payment_status" defaultValue={o.payment_status}>{PAY.map((p) => <option key={p}>{p}</option>)}</select>
                    <select name="status" defaultValue={o.status}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
                    {o.type === 'subscription' && <input type="date" name="next_delivery_at" defaultValue={o.next_delivery_at ? new Date(o.next_delivery_at).toISOString().slice(0, 10) : ''} />}
                    <button className="btn small ghost">Update</button>
                  </form>
                ) : (
                  <>{o.payment_status} · {o.status}</>
                )}
                <div className="muted small">{o.payment_provider}</div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager page={page} hasMore={rows.length > PAGE} base={`/admin/orders?status=${status}&due=${dueOnly ? 1 : ''}`} />
    </>
  );
}
