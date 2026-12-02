import { Flash, fmtDate } from '@/components/admin/Flash';
import { ROLE_LABELS, ROLE_PERMISSIONS, Role } from '@/lib/auth/permissions';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { revokeSessions, saveUser } from '../../actions';

const ROLES = Object.keys(ROLE_LABELS) as Role[];

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('users.manage');
  const sp = await searchParams;
  const users = await q<{ id: string; email: string; name: string; role: Role; is_active: boolean; totp_enabled: boolean; last_login_at: string | null; locked_until: string | null; active_sessions: number }>(
    `SELECT u.*, (SELECT count(*)::int FROM admin_sessions s WHERE s.admin_id = u.id AND s.revoked_at IS NULL AND s.expires_at > now()) AS active_sessions
       FROM admin_users u ORDER BY u.created_at`,
  );
  return (
    <>
      <h1>Admin users</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <table className="t">
        <thead><tr><th>User</th><th>Role · status</th><th>2FA</th><th>Last sign-in</th><th>Sessions</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name}<div className="mono small">{u.email}</div></td>
              <td>
                <form action={saveUser} style={{ display: 'grid', gap: 6, minWidth: 220 }}>
                  <input type="hidden" name="id" value={u.id} />
                  <input type="text" name="name" defaultValue={u.name} />
                  <select name="role" defaultValue={u.role}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
                  <label className="check" style={{ padding: 0 }}><input type="checkbox" name="is_active" defaultChecked={u.is_active} /> Active</label>
                  <input type="password" name="password" placeholder="New password (optional)" autoComplete="new-password" />
                  <button className="btn small ghost">Save</button>
                </form>
                {u.locked_until && new Date(u.locked_until) > new Date() && <span className="pill err">locked</span>}
              </td>
              <td>{u.totp_enabled ? <span className="pill ok">on</span> : <span className="pill warn">off</span>}</td>
              <td className="small">{fmtDate(u.last_login_at)}</td>
              <td>
                {u.active_sessions}
                {u.active_sessions > 0 && (
                  <form action={revokeSessions}>
                    <input type="hidden" name="id" value={u.id} />
                    <button className="linkbtn small">Sign out everywhere</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 style={{ marginTop: 26 }}>Invite a user</h3>
      <form action={saveUser} className="card form-grid">
        <label className="field"><span>Email</span><input type="email" name="email" required /></label>
        <label className="field"><span>Name</span><input type="text" name="name" required /></label>
        <label className="field"><span>Role</span><select name="role">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></label>
        <label className="field"><span>Temporary password (12+ characters, letters and numbers)</span><input type="password" name="password" required autoComplete="new-password" /></label>
        <div><button className="btn small">Create user</button></div>
      </form>

      <h3 style={{ marginTop: 26 }}>What each role can do</h3>
      <table className="t">
        <tbody>
          {ROLES.map((r) => (
            <tr key={r}><td style={{ width: 220 }}>{ROLE_LABELS[r]}</td><td className="small mono">{ROLE_PERMISSIONS[r].join(' · ')}</td></tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Users are deactivated, never deleted, so the audit trail stays complete.</p>
    </>
  );
}
