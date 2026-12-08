import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { anthropicEnabled } from '@/lib/ai/anthropic';
import { perfectCorpEnabled } from '@/lib/ai/perfectcorp';
import { transcriptionEnabled } from '@/lib/ai/transcribe';
import { otpMode } from '@/lib/otp';
import { PROVIDERS } from '@/lib/payments';
import { getSettings } from '@/lib/settings';
import { saveSettings } from '../../actions';

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('settings.write');
  const sp = await searchParams;
  const settings = await getSettings();
  const status: [string, boolean, string][] = [
    ['Vision + language AI (Anthropic)', anthropicEnabled(), 'ANTHROPIC_API_KEY or Replit AI integration'],
    ['Speech-to-text (OpenAI)', transcriptionEnabled(), 'OPENAI_API_KEY'],
    ['Hair-type model (Perfect Corp)', perfectCorpEnabled(), 'PERFECTCORP_API_KEY'],
    [`SMS codes (Twilio) — mode: ${otpMode()}`, otpMode() === 'sms', 'TWILIO_*'],
    ['Card payments (Stripe)', PROVIDERS.stripe.available(), 'STRIPE_SECRET_KEY'],
  ];
  return (
    <>
      <h1>Settings</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <h3>Integrations</h3>
      <table className="t" style={{ marginBottom: 24 }}>
        <tbody>
          {status.map(([label, on, env]) => (
            <tr key={label}>
              <td>{label}</td>
              <td>{on ? <span className="pill ok">connected</span> : <span className="pill warn">not set</span>}</td>
              <td className="mono small">{env}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Keys live in Replit Secrets, never in the database. Without AI keys the journey still works on questions alone.</p>

      <h3>Engine, store and journey settings</h3>
      <p className="muted small">
        <b>confidence_threshold</b>: stop asking when every dimension reaches this (0.95 = 95%). <b>soft_cap_questions</b>: 0 = no cap; otherwise
        a “continue with best estimate” link appears after that many questions. <b>source_reliability</b>: how far each source is trusted per
        dimension (0–1). <b>payment_providers</b>: e.g. [&quot;cod&quot;, &quot;stripe&quot;]. Every change is logged.
      </p>
      <form action={saveSettings}>
        <textarea name="json" className="code" defaultValue={JSON.stringify(settings, null, 2)} style={{ minHeight: 520 }} spellCheck={false} />
        <button className="btn" style={{ marginTop: 10 }}>Save settings</button>
      </form>
    </>
  );
}
