import { Flash, fmtDate, Pager } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { restoreFromAudit } from '../../actions';

const PAGE = 100;
const RESTORABLE = ['question', 'product', 'content'];

export default async function Audit({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('audit.read');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const who = (sp.who ?? '').trim();
  const action = (sp.action ?? '').trim();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(sp.from ?? '') ? sp.from! : '';
  const to = /^\d{4}-\d{2}-\d{2}$/.test(sp.to ?? '') ? sp.to! : '';
  const rows = await q<{ id: number; created_at: string; admin_email: string | null; action: string; entity: string | null; entity_id: string | null; ip: string | null; user_agent: string | null; before: unknown; after: unknown; meta: unknown }>(
    `SELECT * FROM audit_log
      WHERE ($1 = '' OR admin_email ILIKE '%' || $1 || '%')
        AND ($2 = '' OR action ILIKE $2 || '%')
        AND ($3 = '' OR created_at >= NULLIF($3, '')::date)
        AND ($4 = '' OR created_at < NULLIF($4, '')::date + 1)
      ORDER BY id DESC LIMIT $5 OFFSET $6`,
    [who, action, from, to, PAGE + 1, (page - 1) * PAGE],
  );
  return (
    <>
      <h1>Audit log</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <p className="muted">
        Every sign-in, failed sign-in, change, export and view of customer photos or health answers. The log is append-only: the database
        rejects edits and deletes.
      </p>
      <div className="toolbar">
        <form>
          <input type="search" name="who" placeholder="Admin email" defaultValue={who} />
          <input type="search" name="action" placeholder="Action, e.g. media.view" defaultValue={action} />
          <input type="date" name="from" defaultValue={from} />
          <input type="date" name="to" defaultValue={to} />
          <button className="btn small">Filter</button>
        </form>
        <a className="btn ghost small" href="/api/admin/export/audit">Export CSV</a>
      </div>
      <table className="t">
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Entity</th><th>From</th><th>Details</th></tr></thead>
        <tbody>
          {rows.slice(0, PAGE).map((r) => (
            <tr key={r.id}>
              <td className="small">{fmtDate(r.created_at)}</td>
              <td className="small">{r.admin_email ?? 'system'}</td>
              <td><span className={`pill ${r.action.includes('failed') ? 'err' : ''}`}>{r.action}</span></td>
              <td className="mono small">{r.entity}{r.entity_id ? ` · ${r.entity_id}` : ''}</td>
              <td className="small mono" title={r.user_agent ?? ''}>{r.ip}</td>
              <td>
                {(r.before != null || r.after != null || r.meta != null) && (
                  <details>
                    <summary className="linkbtn small">View</summary>
                    {r.before != null && <><div className="small">Before</div><pre className="json">{JSON.stringify(r.before, null, 2)}</pre></>}
                    {r.after != null && <><div className="small">After</div><pre className="json">{JSON.stringify(r.after, null, 2)}</pre></>}
                    {r.meta != null && <><div className="small">Meta</div><pre className="json">{JSON.stringify(r.meta, null, 2)}</pre></>}
                    {r.before != null && RESTORABLE.includes(r.entity ?? '') && (
                      <form action={restoreFromAudit}>
                        <input type="hidden" name="audit_id" value={r.id} />
                        <input type="hidden" name="return_to" value="/admin/audit" />
                        <button className="btn small ghost">Restore “before”</button>
                      </form>
                    )}
                  </details>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager page={page} hasMore={rows.length > PAGE} base={`/admin/audit?who=${encodeURIComponent(who)}&action=${encodeURIComponent(action)}&from=${from}&to=${to}`} />
    </>
  );
}
