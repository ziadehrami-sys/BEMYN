import { notFound } from 'next/navigation';
import { Flash, fmtDate } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { one, q } from '@/lib/db';
import { likelihoodMatrix } from '@/lib/engine/engine';
import { DIM_CLASSES, DIMS, Question } from '@/lib/engine/types';
import { restoreFromAudit, saveQuestion } from '../../../actions';

export default async function QuestionEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('questions.write');
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === 'new';
  const qn = isNew ? null : await one<Question>('SELECT * FROM questions WHERE id = $1', [id]);
  if (!isNew && !qn) notFound();
  const options = [...(qn?.options ?? [])];
  const target = Math.min(8, Math.max(3, options.length + 2)); // room for two new options
  while (options.length < target) options.push({ id: '', label_en: '', label_ar: '', likelihoods: {} });
  const history = isNew
    ? []
    : await q<{ id: number; created_at: string; admin_email: string; action: string }>(
        `SELECT id, created_at, admin_email, action FROM audit_log WHERE entity = 'question' AND entity_id = $1 ORDER BY id DESC LIMIT 20`,
        [id],
      );
  const matrices = qn ? Object.fromEntries(DIMS.map((d) => [d, likelihoodMatrix(qn, d)])) : {};

  return (
    <>
      <h1>{isNew ? 'New question' : <span className="mono">{id}</span>}</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <form action={saveQuestion}>
        <input type="hidden" name="is_new" value={isNew ? '1' : '0'} />
        <div className="card form-grid">
          <label className="field"><span>ID (lowercase, permanent)</span><input type="text" name="id" defaultValue={qn?.id ?? ''} readOnly={!isNew} required className="mono" /></label>
          <label className="field"><span>Dimension it mainly settles</span>
            <select name="dimension" defaultValue={qn?.dimension ?? 'scalp'}>{DIMS.map((d) => <option key={d}>{d}</option>)}</select>
          </label>
          <label className="field"><span>Question (English)</span><input type="text" name="prompt_en" defaultValue={qn?.prompt_en ?? ''} required /></label>
          <label className="field"><span>Question (Arabic)</span><input type="text" name="prompt_ar" defaultValue={qn?.prompt_ar ?? ''} required dir="rtl" /></label>
          <label className="field"><span>Why we ask (English)</span><input type="text" name="help_en" defaultValue={qn?.help_en ?? ''} /></label>
          <label className="field"><span>Why we ask (Arabic)</span><input type="text" name="help_ar" defaultValue={qn?.help_ar ?? ''} dir="rtl" /></label>
          <label className="field"><span>Effort (seconds to answer)</span><input type="number" name="effort_seconds" min={2} max={120} defaultValue={qn?.effort_seconds ?? 6} /></label>
          <label className="field"><span>Sort (tie-break)</span><input type="number" name="sort" defaultValue={qn?.sort ?? 100} /></label>
          <label className="check"><input type="checkbox" name="decisive" defaultChecked={qn?.decisive ?? false} /> Decisive — preferred when sources disagree</label>
          <label className="check"><input type="checkbox" name="is_microtest" defaultChecked={qn?.is_microtest ?? false} /> At-home micro-test</label>
          <label className="check"><input type="checkbox" name="active" defaultChecked={qn?.active ?? true} /> Active</label>
        </div>

        <h3 style={{ marginTop: 26 }}>Options and weights</h3>
        <p className="muted small">
          For each option, type how likely a customer of each class is to choose it (0–1). Leave a dimension empty if the option says nothing about
          it. Weights are normalised across options per class, so only their proportions matter. Leave the option ID empty to remove an option.
        </p>
        {options.map((o, i) => (
          <div className="card" key={i} style={{ marginBottom: 12 }}>
            <div className="form-grid">
              <label className="field"><span>Option ID</span><input type="text" name={`opt_${i}_id`} defaultValue={o.id} className="mono" /></label>
              <span />
              <label className="field"><span>Label (English)</span><input type="text" name={`opt_${i}_en`} defaultValue={o.label_en} /></label>
              <label className="field"><span>Label (Arabic)</span><input type="text" name={`opt_${i}_ar`} defaultValue={o.label_ar} dir="rtl" /></label>
            </div>
            <table className="t matrix" style={{ marginTop: 8 }}>
              <tbody>
                {DIMS.map((d) => (
                  <tr key={d}>
                    <td style={{ width: 110 }}>{d}</td>
                    {DIM_CLASSES[d].map((c) => {
                      const m = (matrices as Record<string, Record<string, Record<string, number>> | null>)[d];
                      const eff = o.id && m?.[o.id]?.[c];
                      return (
                        <td key={c}>
                          <span className="mono small">{c}</span>{' '}
                          <input type="number" step="0.01" min={0} max={1} name={`lik_${i}_${d}_${c}`} defaultValue={o.likelihoods[d]?.[c] ?? ''} />
                          {o.likelihoods[d] && typeof eff === 'number' && <div className="muted small">P={eff.toFixed(2)}</div>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        <button className="btn">Save question</button>
      </form>

      {history.length > 0 && (
        <>
          <h3 style={{ marginTop: 30 }}>Version history</h3>
          <table className="t">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th /></tr></thead>
            <tbody>
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="small">{fmtDate(h.created_at)}</td>
                  <td>{h.admin_email}</td>
                  <td>{h.action}</td>
                  <td>
                    <form action={restoreFromAudit}>
                      <input type="hidden" name="audit_id" value={h.id} />
                      <input type="hidden" name="return_to" value={`/admin/questions/${id}`} />
                      <button className="linkbtn small">Restore version before this change</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
