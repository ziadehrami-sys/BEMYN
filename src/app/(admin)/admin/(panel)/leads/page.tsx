import { Flash, fmtDate, Pager } from '@/components/admin/Flash';
import { can } from '@/lib/auth/permissions';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { importLeads, saveLead } from '../../actions';

const STAGES = ['lead', 'verified', 'customer', 'subscriber', 'lost'];
const PAGE = 50;

export default async function Leads({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin('leads.read');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const term = (sp.q ?? '').trim();
  const stage = STAGES.includes(sp.stage ?? '') ? sp.stage! : '';
  const rows = await q<{
    id: string; name: string | null; phone: string | null; email: string | null; city: string | null; stage: string;
    source: string; marketing_consent: boolean; referral_code: string | null; notes: string | null; created_at: string; hair_id: string | null; orders: number;
  }>(
    `SELECT c.*, (SELECT COALESCE(s.final_hair_id, s.hair_id) FROM diagnosis_sessions s WHERE s.customer_id = c.id ORDER BY s.created_at DESC LIMIT 1) AS hair_id,
            (SELECT count(*)::int FROM orders o WHERE o.customer_id = c.id) AS orders
       FROM customers c
      WHERE ($1 = '' OR c.name ILIKE '%' || $1 || '%' OR c.phone ILIKE '%' || $1 || '%' OR c.email ILIKE '%' || $1 || '%')
        AND ($2 = '' OR c.stage = $2)
      ORDER BY c.created_at DESC LIMIT $3 OFFSET $4`,
    [term, stage, PAGE + 1, (page - 1) * PAGE],
  );
  const canWrite = can(admin.role, 'leads.write');
  return (
    <>
      <h1>Leads</h1>
      <Flash ok={sp.ok} error={sp.error} />
      {sp.imported && <div className="alert ok">Imported {sp.imported} · skipped {sp.skipped} (duplicates or invalid phone).</div>}
      <div className="toolbar">
        <form>
          <input type="search" name="q" placeholder="Name, phone or email" defaultValue={term} />
          <select name="stage" defaultValue={stage}>
            <option value="">All stages</option>
            {STAGES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button className="btn small">Filter</button>
        </form>
        {can(admin.role, 'leads.export') && <a className="btn ghost small" href="/api/admin/export/leads">Export CSV</a>}
        {canWrite && (
          <form action={importLeads}>
            <input type="file" name="file" accept=".csv,text/csv" required />
            <button className="btn ghost small">Import CSV</button>
          </form>
        )}
      </div>
      {canWrite && (
        <details style={{ marginBottom: 16 }}>
          <summary className="linkbtn">Add a lead manually</summary>
          <form action={saveLead} className="card form-grid" style={{ marginTop: 10 }}>
            <label className="field"><span>Phone</span><input type="tel" name="phone" required /></label>
            <label className="field"><span>Name</span><input type="text" name="name" /></label>
            <label className="field"><span>Email</span><input type="email" name="email" /></label>
            <label className="field"><span>City</span><input type="text" name="city" /></label>
            <label className="field"><span>Stage</span><select name="stage">{STAGES.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="check"><input type="checkbox" name="marketing_consent" /> Marketing consent</label>
            <label className="field full"><span>Notes</span><input type="text" name="notes" /></label>
            <button className="btn small">Add lead</button>
          </form>
        </details>
      )}
      <p className="muted small">CSV import columns: phone, name, email, city, notes, source, marketing_consent (yes/no).</p>
      <table className="t">
        <thead>
          <tr><th>Name</th><th>Phone</th><th>Hair ID</th><th>Stage</th><th>Orders</th><th>Source</th><th>Created</th>{canWrite && <th>Edit</th>}</tr>
        </thead>
        <tbody>
          {rows.slice(0, PAGE).map((r) => (
            <tr key={r.id}>
              <td>{r.name ?? '—'}<div className="muted small">{r.email}</div></td>
              <td className="mono">{r.phone}</td>
              <td className="mono">{r.hair_id ?? '—'}</td>
              <td><span className="pill">{r.stage}</span>{r.marketing_consent && <span className="pill ok" style={{ marginInlineStart: 4 }}>opt-in</span>}</td>
              <td>{r.orders}</td>
              <td>{r.source}{r.referral_code && <div className="muted small mono">{r.referral_code}</div>}</td>
              <td className="small">{fmtDate(r.created_at)}</td>
              {canWrite && (
                <td>
                  <details>
                    <summary className="linkbtn">Edit</summary>
                    <form action={saveLead} style={{ display: 'grid', gap: 6, minWidth: 220, marginTop: 6 }}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="text" name="name" defaultValue={r.name ?? ''} placeholder="Name" />
                      <input type="email" name="email" defaultValue={r.email ?? ''} placeholder="Email" />
                      <input type="text" name="city" defaultValue={r.city ?? ''} placeholder="City" />
                      <select name="stage" defaultValue={r.stage}>{STAGES.map((s) => <option key={s}>{s}</option>)}</select>
                      <input type="text" name="notes" defaultValue={r.notes ?? ''} placeholder="Notes" />
                      <label className="check" style={{ padding: 0 }}><input type="checkbox" name="marketing_consent" defaultChecked={r.marketing_consent} /> Opt-in</label>
                      <button className="btn small">Save</button>
                    </form>
                  </details>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <Pager page={page} hasMore={rows.length > PAGE} base={`/admin/leads?q=${encodeURIComponent(term)}&stage=${stage}`} />
    </>
  );
}
