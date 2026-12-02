import { mfaAction } from '../../auth-actions';

export default async function Mfa({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <div className="login-wrap">
      <form className="card" action={mfaAction}>
        <h2 style={{ fontSize: '1.5rem' }}>Two-step verification</h2>
        <p className="muted small">Enter the 6-digit code from your authenticator app.</p>
        {e && <div className="alert err">{e === 'rate' ? 'Too many attempts.' : 'That code is not correct.'}</div>}
        <label className="field">
          <span>Code</span>
          <input type="text" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus />
        </label>
        <button className="btn block" type="submit">
          Verify
        </button>
      </form>
    </div>
  );
}
