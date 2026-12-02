import Link from 'next/link';
import { Flash, fmtDate, Pager } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';

const PAGE = 50;

export default async function Sessions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('sessions.read');
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const review = sp.review === '1';
  const term = (sp.q ?? '').trim();
  const rows = await q<{
    id: string; created_at: string; locale: string; path: string; status: string; hair_id: string | null; final_hair_id: string | null;
    needs_review: boolean; review_reasons: string[]; answered: number; name: string | null; phone: string | null;
  }>(
    `SELECT s.id, s.created_at, s.locale, s.path, s.status, s.hair_id, s.final_hair_id, s.needs_review, s.review_reasons,
            jsonb_array_length(s.answers) AS answered, c.name, c.phone
       FROM diagnosis_sessions s LEFT JOIN customers c ON c.id = s.customer_id
      WHERE ($1::boolean = false OR (s.needs_review AND s.hair_id IS NOT NULL))
        AND ($2 = '' OR s.hair_id ILIKE $2 || '%' OR s.final_hair_id ILIKE $2 || '%' OR c.phone ILIKE '%' || $2 || '%')
      ORDER BY s.created_at DESC LIMIT $3 OFFSET $4`,
    [review, term, PAGE + 1, (page - 1) * PAGE],
  );
  return (
    <>
      <h1>{review ? 'Review queue' : 'Hair ID sessions'}</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="toolbar">
        <form>
          {review && <input type="hidden" name="review" value="1" />}
          <input type="search" name="q" placeholder="Hair ID or phone" defaultValue={term} />
          <button className="btn small">Search</button>
        </form>
        <a className="btn ghost small" href="/api/admin/export/sessions">Export CSV</a>
      </div>
      {review && <p className="muted small">Sessions where a dimension stayed below the confidence threshold, sources disagreed, or no product rule matched.</p>}
      <table className="t">
        <thead><tr><th>Created</th><th>Customer</th><th>Path</th><th>Status</th><th>Hair ID</th><th>Questions</th><th>Review</th></tr></thead>
        <tbody>
          {rows.slice(0, PAGE).map((r) => (
            <tr key={r.id}>
              <td className="small"><Link href={`/admin/sessions/${r.id}`}>{fmtDate(r.created_at)}</Link></td>
              <td>{r.name ?? '—'}<div className="mono small">{r.phone}</div></td>
              <td>{r.path} · {r.locale}</td>
              <td><span className="pill">{r.status}</span></td>
              <td className="mono">{r.final_hair_id ? <><s className="muted">{r.hair_id}</s> {r.final_hair_id}</> : r.hair_id ?? '—'}</td>
              <td>{r.answered}</td>
              <td>{r.needs_review ? <span className="pill warn" title={r.review_reasons.join(', ')}>{r.review_reasons.length} flags</span> : r.hair_id ? <span className="pill ok">ok</span> : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Pager page={page} hasMore={rows.length > PAGE} base={`/admin/sessions?review=${review ? 1 : ''}&q=${encodeURIComponent(term)}`} />
    </>
  );
}
