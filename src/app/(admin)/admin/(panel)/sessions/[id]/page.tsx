import { notFound } from 'next/navigation';
import { Flash, fmtDate } from '@/components/admin/Flash';
import { can } from '@/lib/auth/permissions';
import { requireAdmin } from '@/lib/auth/session';
import { one, q } from '@/lib/db';
import { getSession, stateFor } from '@/lib/diagnosis';
import { DIMS, DIM_LABELS } from '@/lib/engine/types';
import { getSettings } from '@/lib/settings';
import { audit } from '@/lib/audit';
import { reviewSession } from '../../../actions';

export default async function SessionDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin('sessions.read');
  const { id } = await params;
  const sp = await searchParams;
  const s = await getSession(id);
  if (!s) notFound();
  const settings = await getSettings();
  const state = stateFor(s.evidence, settings);
  const canMedia = can(admin.role, 'sessions.media');
  const canSensitive = can(admin.role, 'sessions.sensitive');
  const media = canMedia
    ? await q<{ id: string; kind: string; slot: string; mime: string; created_at: string; delete_after: string | null }>(
        'SELECT id, kind, slot, mime, created_at, delete_after FROM media WHERE session_id = $1 ORDER BY created_at',
        [id],
      )
    : [];
  const customer = s.customer_id ? await one<{ name: string; phone: string }>('SELECT name, phone FROM customers WHERE id = $1', [s.customer_id]) : null;
  const { sensitive, ...profile } = (s.profile ?? {}) as Record<string, unknown> & { sensitive?: unknown };
  if (canSensitive && sensitive) await audit({ admin, action: 'session.sensitive_view', entity: 'session', entityId: id });

  return (
    <>
      <h1 className="mono" style={{ fontSize: '1.6rem' }}>{s.final_hair_id ?? s.hair_id ?? 'In progress'}</h1>
      <p className="muted small">
        {fmtDate(s.created_at)} · {s.path} · {s.locale} · status {s.status} · training consent {s.consent_training ? 'yes' : 'no'}
        {customer && <> · {customer.name} <span className="mono">{customer.phone}</span></>}
      </p>
      <Flash ok={sp.ok} error={sp.error} />

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div>
          <h3>Confidence by dimension</h3>
          <table className="t">
            <thead><tr><th>Dimension</th><th>Best</th><th>Confidence</th><th>Distribution</th></tr></thead>
            <tbody>
              {DIMS.map((d) => (
                <tr key={d}>
                  <td>{DIM_LABELS[d].en}{state.conflicts.includes(d) && <span className="pill warn" style={{ marginInlineStart: 6 }}>conflict</span>}</td>
                  <td className="mono">{state.best[d]}</td>
                  <td><span className={`pill ${state.confidence[d] >= settings.confidence_threshold ? 'ok' : 'warn'}`}>{Math.round(state.confidence[d] * 100)}%</span></td>
                  <td className="mono small">{Object.entries(state.posteriors[d]).map(([c, p]) => `${c} ${(p * 100).toFixed(0)}`).join(' · ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.review_reasons.length > 0 && <p className="small muted">Flags: {s.review_reasons.join(', ')}</p>}
          <p className="small">Recommended SKUs: <span className="mono">{s.recommended_skus.join(', ') || '—'}</span></p>

          {can(admin.role, 'sessions.review') && s.hair_id && (
            <form action={reviewSession} className="card" style={{ marginTop: 18 }}>
              <h3>Review</h3>
              <input type="hidden" name="id" value={s.id} />
              <label className="field"><span>Final Hair ID (leave empty to keep the AI result)</span><input type="text" name="final_hair_id" defaultValue={s.final_hair_id ?? ''} placeholder={s.hair_id} className="mono" /></label>
              <label className="field"><span>Note (saved in the audit log)</span><input type="text" name="note" /></label>
              <label className="check"><input type="checkbox" name="resolved" defaultChecked /> Mark as reviewed</label>
              <button className="btn small">Save review</button>
              <p className="muted small" style={{ marginTop: 10 }}>A corrected Hair ID becomes a training label for the in-house model and re-maps the products.</p>
            </form>
          )}
        </div>

        <div>
          <h3>Evidence</h3>
          <table className="t">
            <thead><tr><th>Dim</th><th>Source</th><th>Reading</th><th>Note</th></tr></thead>
            <tbody>
              {s.evidence.map((e) => (
                <tr key={e.id}>
                  <td>{e.dim}</td>
                  <td><span className="pill">{e.source}</span></td>
                  <td className="mono small">{Object.entries(e.likelihood).map(([c, p]) => `${c} ${(p * 100).toFixed(0)}`).join(' · ')}</td>
                  <td className="small">{e.note_en}{e.quote && <div className="muted">“{e.quote}”</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.transcript && (
            <>
              <h3 style={{ marginTop: 20 }}>Transcript</h3>
              <p className="card soft small" dir="auto">{s.transcript}</p>
            </>
          )}
          <h3 style={{ marginTop: 20 }}>Profile</h3>
          <pre className="json">{JSON.stringify(profile, null, 2)}</pre>
          {canSensitive && sensitive ? (
            <>
              <h3>Health answers (restricted)</h3>
              <pre className="json">{JSON.stringify(sensitive, null, 2)}</pre>
            </>
          ) : null}
          {canMedia && media.length > 0 && (
            <>
              <h3 style={{ marginTop: 20 }}>Photos and voice (each view is logged)</h3>
              <div className="thumbs">
                {media.map((m) =>
                  m.kind === 'photo' ? (
                    <a key={m.id} href={`/api/admin/media/${m.id}`} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/admin/media/${m.id}`} alt={m.slot} loading="lazy" />
                    </a>
                  ) : (
                    <audio key={m.id} controls preload="none" src={`/api/admin/media/${m.id}`} />
                  ),
                )}
              </div>
              <p className="muted small">Auto-delete: {media[0]?.delete_after ? fmtDate(media[0].delete_after) : 'kept (training consent)'}</p>
            </>
          )}
          <h3 style={{ marginTop: 20 }}>Answers</h3>
          <pre className="json">{JSON.stringify(s.answers, null, 2)}</pre>
        </div>
      </div>
    </>
  );
}
