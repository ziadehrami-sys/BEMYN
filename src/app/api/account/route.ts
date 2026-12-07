import { z } from 'zod';
import { browserKnowsCustomer, signIn, signOut } from '@/lib/account';
import { one } from '@/lib/db';
import { bad, clientInfo, json } from '@/lib/http';
import { checkOtp, normalizePhone, otpMode, sendOtp } from '@/lib/otp';
import { rateLimit } from '@/lib/ratelimit';

const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('send'), phone: z.string().min(6).max(25), locale: z.enum(['en', 'ar']).default('en') }),
  z.object({ action: z.literal('verify'), phone: z.string().min(6).max(25), code: z.string().regex(/^\d{6}$/), locale: z.enum(['en', 'ar']).default('en') }),
  z.object({ action: z.literal('logout') }),
]);

const msg = (ar: boolean, en: string, a: string) => (ar ? a : en);

/** Sign in to "My account" with a mobile number and a one-time code. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad('Invalid request');
  const b = parsed.data;
  if (b.action === 'logout') {
    await signOut();
    return json({ ok: true });
  }
  const ar = b.locale === 'ar';
  const phone = normalizePhone(b.phone);
  if (!phone) return bad(msg(ar, 'Please enter a valid mobile number.', 'رقم الموبايل غير صحيح.'));
  const { ip } = await clientInfo();
  const customer = await one<{ id: string }>('SELECT id FROM customers WHERE phone = $1', [phone]);

  if (b.action === 'send') {
    if (!rateLimit(`acct:ip:${ip}`, 8, 60 * 60_000) || !rateLimit(`acct:ph:${phone}`, 4, 30 * 60_000))
      return bad(msg(ar, 'Too many attempts, try again shortly.', 'محاولات كثيرة، جرّبي بعد شوي.'), 429);
    // Same answer whether or not the number is ours, so nobody can test which numbers are customers.
    if (otpMode() === 'off') {
      if (customer && (await browserKnowsCustomer(customer.id))) {
        await signIn(customer.id);
        return json({ ok: true, signedIn: true });
      }
      return bad(
        msg(ar, "We can't send codes right now. Please sign in from the phone you used for your fitting.", 'ما منقدر نبعت كود هلأ. ادخلي من نفس الموبايل اللي عملتِ عليه الاختبار.'),
        503,
      );
    }
    if (!customer) return json({ ok: true });
    try {
      const r = await sendOtp(phone, null, b.locale);
      return json({ ok: true, demoCode: otpMode() === 'demo' ? r.demoCode : undefined });
    } catch {
      return bad(msg(ar, 'We could not send the code. Please try again.', 'ما قدرنا نبعت الكود. جرّبي مرة ثانية.'), 502);
    }
  }

  if (!rateLimit(`acctv:${ip}`, 20, 30 * 60_000)) return bad('Too many attempts', 429);
  if (!customer || !(await checkOtp(phone, b.code))) return bad(msg(ar, 'That code is wrong or has expired.', 'الكود غير صحيح أو انتهت صلاحيته.'), 401);
  await signIn(customer.id);
  return json({ ok: true, signedIn: true });
}
