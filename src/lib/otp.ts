import 'server-only';
import { createHash, randomInt } from 'node:crypto';
import { one, q } from './db';
import { appSecret } from './secret';

/**
 * sms  — Twilio configured, real codes by SMS.
 * demo — OTP_DEMO=true: the code is shown on screen (testing only, never in production use).
 * off  — no SMS provider: the number is captured unverified so leads are not lost.
 */
export function otpMode(): 'sms' | 'demo' | 'off' {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM) return 'sms';
  if (process.env.OTP_DEMO === 'true') return 'demo';
  return 'off';
}

export function otpDemoMode(): boolean {
  return otpMode() !== 'sms';
}

/** Normalises Jordanian numbers to E.164 (+9627XXXXXXXX); keeps other international numbers. */
export function normalizePhone(input: string): string | null {
  // Arabic-Indic digits first, then strip spaces, dashes and brackets.
  let p = input.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^\d+]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (/^07\d{8}$/.test(p)) p = '+962' + p.slice(1);
  if (/^7\d{8}$/.test(p)) p = '+962' + p;
  if (/^962\d{9}$/.test(p)) p = '+' + p;
  if (!/^\+\d{9,15}$/.test(p)) return null;
  return p;
}

function hash(code: string, phone: string) {
  return createHash('sha256').update(`${phone}:${code}:${appSecret()}`).digest('hex');
}

export async function sendOtp(phone: string, sessionId: string | null, locale: string): Promise<{ demoCode?: string }> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await q(
    `INSERT INTO otp_codes (phone, session_id, code_hash, expires_at) VALUES ($1,$2,$3, now() + interval '10 minutes')`,
    [phone, sessionId, hash(code, phone)],
  );
  const body =
    locale === 'ar' ? `كود bemyn: ${code}. صالح لمدة ١٠ دقائق.` : `Your bemyn code is ${code}. It expires in 10 minutes.`;
  if (otpDemoMode()) {
    console.log(`[otp:demo] ${phone} → ${code}`);
    return { demoCode: code };
  }
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: phone, From: process.env.TWILIO_FROM!, Body: body }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`SMS failed ${res.status}`);
  return {};
}

export async function checkOtp(phone: string, code: string): Promise<boolean> {
  const row = await one<{ id: string; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts FROM otp_codes
      WHERE phone = $1 AND consumed_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC LIMIT 1`,
    [phone],
  );
  if (!row || row.attempts >= 5) return false;
  if (row.code_hash !== hash(code.trim(), phone)) {
    await q('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [row.id]);
    return false;
  }
  await q('UPDATE otp_codes SET consumed_at = now() WHERE id = $1', [row.id]);
  return true;
}
