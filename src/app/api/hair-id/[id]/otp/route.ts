import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { one, q } from '@/lib/db';
import { ownedSession } from '@/lib/diagnosis';
import { bad, clientInfo, json } from '@/lib/http';
import { checkOtp, normalizePhone, otpMode, sendOtp } from '@/lib/otp';
import { rateLimit } from '@/lib/ratelimit';
import { signIn } from '@/lib/account';

const Send = z.object({ action: z.literal('send'), phone: z.string().min(6).max(25) });
const Verify = z.object({
  action: z.literal('verify'),
  phone: z.string().min(6).max(25),
  code: z.string().regex(/^\d{6}$/),
  marketing: z.boolean().default(false),
});

function referralCode(): string {
  return 'BM' + randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  const { ip } = await clientInfo();
  const body = await req.json().catch(() => null);

  const send = Send.safeParse(body);
  if (send.success) {
    const phone = normalizePhone(send.data.phone);
    if (!phone) return bad(s.locale === 'ar' ? 'رقم الموبايل غير صحيح' : 'Please enter a valid mobile number.');
    if (!rateLimit(`otp:ip:${ip}`, 8, 60 * 60_000) || !rateLimit(`otp:ph:${phone}`, 4, 30 * 60_000)) {
      return bad(s.locale === 'ar' ? 'محاولات كثيرة، جرّبي بعد شوي.' : 'Too many attempts, try again shortly.', 429);
    }
    if (otpMode() === 'off') return json({ ok: true, skip: true });
    try {
      const r = await sendOtp(phone, s.id, s.locale);
      return json({ ok: true, demo: otpMode() === 'demo', demoCode: otpMode() === 'demo' ? r.demoCode : undefined });
    } catch (e) {
      console.error('[otp] send failed', e);
      return bad('We could not send the code. Please try again.', 502);
    }
  }

  const verify = Verify.safeParse(body);
  if (!verify.success) return bad('Invalid request');
  const phone = normalizePhone(verify.data.phone);
  if (!phone) return bad('Invalid phone');
  if (!rateLimit(`otpv:${ip}`, 20, 30 * 60_000)) return bad('Too many attempts', 429);
  const mode = otpMode();
  if (mode !== 'off' && !(await checkOtp(phone, verify.data.code))) {
    return bad(s.locale === 'ar' ? 'الكود غير صحيح أو انتهت صلاحيته.' : 'That code is wrong or has expired.', 401);
  }
  const stage = mode === 'off' ? 'lead' : 'verified';

  const name = typeof s.profile?.name === 'string' ? s.profile.name : null;
  const customer = await one<{ id: string; referral_code: string }>(
    `INSERT INTO customers (phone, name, locale, stage, marketing_consent, referral_code)
     VALUES ($1, $2, $3, $6, $4, $5)
     ON CONFLICT (phone) DO UPDATE
       SET name = COALESCE(EXCLUDED.name, customers.name),
           locale = EXCLUDED.locale,
           stage = CASE WHEN customers.stage = 'lead' THEN EXCLUDED.stage ELSE customers.stage END,
           marketing_consent = customers.marketing_consent OR EXCLUDED.marketing_consent,
           referral_code = COALESCE(customers.referral_code, EXCLUDED.referral_code),
           updated_at = now()
     RETURNING id, referral_code`,
    [phone, name, s.locale, verify.data.marketing, referralCode(), stage],
  );
  await q(
    `UPDATE diagnosis_sessions SET customer_id = $2, status = 'completed', completed_at = now(), updated_at = now() WHERE id = $1`,
    [s.id, customer!.id],
  );
  // a confirmed number opens her account on this phone straight away
  if (mode !== 'off') await signIn(customer!.id);
  return json({ ok: true, redirect: `/${s.locale}/result/${s.id}` });
}
