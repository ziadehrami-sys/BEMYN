'use client';

import { useState } from 'react';

/** Sign in to My account: mobile number, then the code we text her. */
export default function AccountLogin({ locale, t }: { locale: 'en' | 'ar'; t: Record<string, string> }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [demo, setDemo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function call(body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/account', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, locale }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || t['journey.err_server']);
      if (data.signedIn) window.location.reload();
      return data;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="acct-login"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!sent) {
          const r = await call({ action: 'send', phone });
          if (r && !r.signedIn) {
            setSent(true);
            setDemo(r.demoCode ?? '');
          }
        } else await call({ action: 'verify', phone, code });
      }}
    >
      <label className="j-field">
        <span>{t['account.phone']}</span>
        <input type="tel" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="07X XXX XXXX" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={sent} required />
      </label>
      {sent && (
        <>
          <p className="j-mute j-small">{t['account.sent']}</p>
          {demo && (
            <div className="j-alert j-alert--soft">
              {t['journey.demo_code']} <b dir="ltr">{demo}</b>
            </div>
          )}
          <label className="j-field">
            <span>{t['journey.code_label']}</span>
            <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required />
          </label>
        </>
      )}
      {error && (
        <div className="j-alert" role="alert">
          <p>{error}</p>
        </div>
      )}
      <div className="j-actions">
        <button className="a-btn" type="submit" disabled={busy || (sent ? code.length !== 6 : phone.replace(/\D/g, '').length < 8)}>
          {sent ? t['account.verify'] : t['account.send']} <span aria-hidden="true">↗</span>
        </button>
        {sent && (
          <button
            type="button"
            className="j-link"
            onClick={() => {
              setSent(false);
              setCode('');
              setDemo('');
            }}
          >
            {t['account.change_number']}
          </button>
        )}
      </div>
    </form>
  );
}
