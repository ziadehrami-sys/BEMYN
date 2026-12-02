import Link from 'next/link';
import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { can } from '@/lib/auth/permissions';
import { one, q } from '@/lib/db';

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const admin = await requireAdmin('dashboard');
  const { denied } = await searchParams;
  const k = await one<{
    sessions_7d: number;
    completed_7d: number;
    ai_path_7d: number;
    review_open: number;
    leads_total: number;
    leads_7d: number;
    orders_7d: number;
    revenue_30d: string | null;
    subscribers: number;
    avg_questions: string | null;
  }>(`
    SELECT
      (SELECT count(*)::int FROM diagnosis_sessions WHERE created_at > now() - interval '7 days') AS sessions_7d,
      (SELECT count(*)::int FROM diagnosis_sessions WHERE status = 'completed' AND created_at > now() - interval '7 days') AS completed_7d,
      (SELECT count(*)::int FROM diagnosis_sessions WHERE path = 'ai' AND created_at > now() - interval '7 days') AS ai_path_7d,
      (SELECT count(*)::int FROM diagnosis_sessions WHERE needs_review AND hair_id IS NOT NULL) AS review_open,
      (SELECT count(*)::int FROM customers) AS leads_total,
      (SELECT count(*)::int FROM customers WHERE created_at > now() - interval '7 days') AS leads_7d,
      (SELECT count(*)::int FROM orders WHERE created_at > now() - interval '7 days') AS orders_7d,
      (SELECT sum(total) FROM orders WHERE status <> 'cancelled' AND created_at > now() - interval '30 days') AS revenue_30d,
      (SELECT count(DISTINCT customer_id)::int FROM orders WHERE type = 'subscription' AND status <> 'cancelled') AS subscribers,
      (SELECT avg(jsonb_array_length(answers)) FROM diagnosis_sessions WHERE hair_id IS NOT NULL AND created_at > now() - interval '30 days') AS avg_questions
  `);
  const funnel = await q<{ status: string; n: number }>(
    `SELECT status, count(*)::int AS n FROM diagnosis_sessions WHERE created_at > now() - interval '30 days' GROUP BY status ORDER BY n DESC`,
  );
  const ids = await q<{ id: string; n: number }>(
    `SELECT COALESCE(final_hair_id, hair_id) AS id, count(*)::int AS n FROM diagnosis_sessions
      WHERE hair_id IS NOT NULL GROUP BY 1 ORDER BY n DESC LIMIT 12`,
  );
  const completion = k && k.sessions_7d ? Math.round((k.completed_7d / k.sessions_7d) * 100) : 0;
  return (
    <>
      <Flash denied={denied} />
      <h1>Good to see you, {admin.name.split(' ')[0]}</h1>
      <p className="muted">Last 7 days unless stated.</p>
      <div className="kpis">
        <div className="kpi"><b>{k?.sessions_7d ?? 0}</b><span>Hair ID sessions started</span></div>
        <div className="kpi"><b>{completion}%</b><span>Completed to verified phone</span></div>
        <div className="kpi"><b>{k?.ai_path_7d ?? 0}</b><span>Chose voice + photos</span></div>
        <div className="kpi"><b>{k?.avg_questions ? Number(k.avg_questions).toFixed(1) : '—'}</b><span>Avg questions answered (30d)</span></div>
        <div className="kpi"><b>{k?.leads_7d ?? 0}</b><span>New leads · {k?.leads_total ?? 0} total</span></div>
        <div className="kpi"><b>{k?.orders_7d ?? 0}</b><span>Orders</span></div>
        <div className="kpi"><b>{k?.revenue_30d ? Number(k.revenue_30d).toFixed(0) : 0} JOD</b><span>Revenue (30d)</span></div>
        <div className="kpi"><b>{k?.subscribers ?? 0}</b><span>Active subscribers</span></div>
      </div>
      {can(admin.role, 'sessions.review') && (k?.review_open ?? 0) > 0 && (
        <div className="alert">
          {k!.review_open} Hair IDs are waiting for review. <Link href="/admin/sessions?review=1">Open the review queue</Link>
        </div>
      )}
      <div className="grid g2" style={{ marginTop: 20 }}>
        <div>
          <h3>Journey funnel (30 days)</h3>
          <table className="t">
            <thead><tr><th>Stage reached</th><th>Sessions</th></tr></thead>
            <tbody>
              {funnel.map((f) => (
                <tr key={f.status}><td>{f.status}</td><td>{f.n}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          <h3>Most common Hair IDs</h3>
          <table className="t">
            <thead><tr><th>Hair ID</th><th>Customers</th></tr></thead>
            <tbody>
              {ids.map((r) => (
                <tr key={r.id}><td className="mono">{r.id}</td><td>{r.n}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
