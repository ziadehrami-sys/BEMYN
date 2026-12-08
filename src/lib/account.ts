import 'server-only';
import { appSecret } from './secret';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { q } from './db';
import { ownedIds, SESSION_COOKIE, withOwned } from './diagnosis';

// A customer's own account: she signs in with her mobile number and a one-time code, and this
// signed cookie remembers her on this phone for 90 days. It holds only her customer id.
export const ACCOUNT_COOKIE = 'bm_cust';
const DAYS = 90;

function secret(): string {
  return appSecret();
}
function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

export async function signIn(customerId: string): Promise<void> {
  const exp = Date.now() + DAYS * 86_400_000;
  const payload = `${customerId}.${exp}`;
  const jar = await cookies();
  jar.set(ACCOUNT_COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DAYS * 86_400,
  });
  // Her recent fittings become "hers" on this phone too, so her result and checkout pages open.
  const rows = await q<{ id: string }>(
    `SELECT id FROM diagnosis_sessions WHERE customer_id = $1 AND hair_id IS NOT NULL ORDER BY updated_at DESC LIMIT 5`,
    [customerId],
  );
  let owned = jar.get(SESSION_COOKIE)?.value;
  for (const r of rows.reverse()) owned = withOwned(owned, r.id);
  if (owned) jar.set(SESSION_COOKIE, owned, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 180 });
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(ACCOUNT_COOKIE);
}

/** The signed-in customer's id, or null. */
export async function accountId(): Promise<string | null> {
  const v = (await cookies()).get(ACCOUNT_COOKIE)?.value;
  if (!v) return null;
  const [id, exp, sig] = v.split('.');
  if (!id || !exp || !sig || !/^[0-9a-f-]{36}$/i.test(id) || Number(exp) < Date.now()) return null;
  const want = Buffer.from(sign(`${id}.${exp}`));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

/** Whether a fitting this browser already owns belongs to this customer (used when SMS is off). */
export async function browserKnowsCustomer(customerId: string): Promise<boolean> {
  const ids = ownedIds((await cookies()).get(SESSION_COOKIE)?.value);
  if (!ids.length) return false;
  const r = await q<{ n: number }>(`SELECT count(*)::int AS n FROM diagnosis_sessions WHERE id = ANY($1::uuid[]) AND customer_id = $2`, [ids, customerId]);
  return (r[0]?.n ?? 0) > 0;
}
