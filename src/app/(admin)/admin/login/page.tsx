import { loginAction } from '../auth-actions';

const ERRORS: Record<string, string> = {
  bad: 'Email or password is not correct.',
  locked: 'Too many failed attempts. This account is locked for 15 minutes.',
  rate: 'Too many attempts. Please wait a few minutes.',
};

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <div className="login-wrap">
      <form className="card" action={loginAction}>
        <div className="wordmark" style={{ marginBottom: 18, display: 'flex', alignItems: 'end', gap: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-fig-london.png" alt="bemyn London" height={42} width={82} />
          <span className="muted small">admin</span>
        </div>
        {e && ERRORS[e] && <div className="alert err">{ERRORS[e]}</div>}
        <label className="field">
          <span>Email</span>
          <input type="email" name="email" required autoComplete="username" />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" name="password" required autoComplete="current-password" />
        </label>
        <button className="btn block" type="submit">
          Sign in
        </button>
      </form>
    </div>
  );
}
