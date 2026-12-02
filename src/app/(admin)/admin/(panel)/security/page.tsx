import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { otpauthUri } from '@/lib/auth/totp';
import { one } from '@/lib/db';
import { changeOwnPassword, disableTotp, enableTotp, startTotp } from '../../actions';

export default async function Security({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const row = await one<{ totp_secret: string | null; totp_enabled: boolean }>('SELECT totp_secret, totp_enabled FROM admin_users WHERE id = $1', [admin.id]);
  const settingUp = sp.setup === '1' && row?.totp_secret && !row.totp_enabled;
  return (
    <>
      <h1>Security</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="card">
          <h3>Two-step verification</h3>
          {row?.totp_enabled ? (
            <form action={disableTotp}>
              <p><span className="pill ok">on</span> Your account asks for an authenticator code at sign-in.</p>
              <label className="field"><span>Current code to turn it off</span><input type="text" name="code" inputMode="numeric" maxLength={6} required /></label>
              <button className="btn small ghost">Turn off 2FA</button>
            </form>
          ) : settingUp ? (
            <form action={enableTotp}>
              <p className="small">Add this key to Google Authenticator, Microsoft Authenticator or 1Password (enter manually, time-based):</p>
              <p className="mono" style={{ wordBreak: 'break-all', fontSize: '1.05rem' }}>{row!.totp_secret!.match(/.{1,4}/g)!.join(' ')}</p>
              <p className="muted small" style={{ wordBreak: 'break-all' }}>{otpauthUri(row!.totp_secret!, admin.email)}</p>
              <label className="field"><span>Enter the 6-digit code it shows</span><input type="text" name="code" inputMode="numeric" maxLength={6} required /></label>
              <button className="btn small">Turn on 2FA</button>
            </form>
          ) : (
            <form action={startTotp}>
              <p><span className="pill warn">off</span> Strongly recommended for every admin, required for Super Admins.</p>
              <button className="btn small">Set up 2FA</button>
            </form>
          )}
        </div>
        <form action={changeOwnPassword} className="card">
          <h3>Change password</h3>
          <label className="field"><span>Current password</span><input type="password" name="current" required autoComplete="current-password" /></label>
          <label className="field"><span>New password (12+ characters, letters and numbers)</span><input type="password" name="password" required autoComplete="new-password" /></label>
          <button className="btn small">Change password</button>
          <p className="muted small" style={{ marginTop: 10 }}>Other devices are signed out when you change it.</p>
        </form>
      </div>
    </>
  );
}
