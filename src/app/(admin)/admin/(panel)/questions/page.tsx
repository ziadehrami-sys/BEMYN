import Link from 'next/link';
import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { DIMS, DIM_LABELS } from '@/lib/engine/types';

export default async function Questions({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('questions.write');
  const sp = await searchParams;
  const rows = await q<{ id: string; dimension: string; prompt_en: string; prompt_ar: string; effort_seconds: number; decisive: boolean; is_microtest: boolean; active: boolean; sort: number; asked: number }>(
    `SELECT qn.*, (SELECT count(*)::int FROM diagnosis_sessions s, jsonb_array_elements(s.answers) a
                    WHERE a->>'questionId' = qn.id AND s.created_at > now() - interval '30 days') AS asked
       FROM questions qn ORDER BY dimension, sort`,
  );
  return (
    <>
      <h1>Question bank</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <p className="muted">
        The engine picks the next question by expected information gain on the dimensions still below the confidence threshold, divided by the
        effort it asks. Edit wording, options and weights here; changes apply to the next question asked.
      </p>
      <div className="toolbar">
        <Link className="btn small" href="/admin/questions/new">New question</Link>
      </div>
      {DIMS.map((d) => (
        <div key={d} style={{ marginBottom: 26 }}>
          <h3>{DIM_LABELS[d].en}</h3>
          <table className="t">
            <thead><tr><th>ID</th><th>Question</th><th>Effort</th><th>Flags</th><th>Asked (30d)</th><th>Status</th></tr></thead>
            <tbody>
              {rows.filter((r) => r.dimension === d).map((r) => (
                <tr key={r.id}>
                  <td className="mono"><Link href={`/admin/questions/${r.id}`}>{r.id}</Link></td>
                  <td>{r.prompt_en}<div className="muted small" dir="rtl">{r.prompt_ar}</div></td>
                  <td>{r.effort_seconds}s</td>
                  <td>{r.decisive && <span className="pill">decisive</span>} {r.is_microtest && <span className="pill">micro-test</span>}</td>
                  <td>{r.asked}</td>
                  <td>{r.active ? <span className="pill ok">active</span> : <span className="pill">off</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </>
  );
}
