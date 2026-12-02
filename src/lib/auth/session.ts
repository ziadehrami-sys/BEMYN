import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { one, q } from '../db';
import { clientInfo } from '../http';
import { can, Permission, Role } from './permissions';

export const ADMIN_COOKIE = 'bm_admin';
const SESSION_HOURS = 12;
const IDLE_MINUTES = 60;

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  totp_enabled: boolean;
  session_id: string;
  mfa_passed: boolean;
}

function sha256(s: string) {
  return createHash('sha256').update(s).digest('hex');
}

export async function createAdminSession(adminId: string, mfaPassed: boolean): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const { ip, userAgent } = await clientInfo();
  await q(
    `INSERT INTO admin_sessions (admin_id, token_hash, mfa_passed, ip, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + ($6 || ' hours')::interval)`,
    [adminId, sha256(token), mfaPassed, ip, userAgent, String(SESSION_HOURS)],
  );
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function markMfaPassed(sessionId: string) {
  await q('UPDATE admin_sessions SET mfa_passed = true WHERE id = $1', [sessionId]);
}

export async function destroyAdminSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) await q('UPDATE admin_sessions SET revoked_at = now() WHERE token_hash = $1', [sha256(token)]);
  jar.delete(ADMIN_COOKIE);
}

/** Returns the signed-in admin, or null. Does not require MFA. */
export async function currentAdmin(): Promise<AdminUser | null> {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const row = await one<AdminUser & { last_seen_at: Date }>(
    `SELECT u.id, u.email, u.name, u.role, u.totp_enabled, s.id AS session_id, s.mfa_passed, s.last_seen_at
       FROM admin_sessions s JOIN admin_users u ON u.id = s.admin_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now() AND u.is_active`,
    [sha256(token)],
  );
  if (!row) return null;
  if (Date.now() - new Date(row.last_seen_at).getTime() > IDLE_MINUTES * 60_000) {
    await q('UPDATE admin_sessions SET revoked_at = now() WHERE id = $1', [row.session_id]);
    return null;
  }
  await q('UPDATE admin_sessions SET last_seen_at = now() WHERE id = $1', [row.session_id]);
  return row;
}

/** For pages and server actions: signed in, MFA passed if enabled, and allowed. */
export async function requireAdmin(perm?: Permission): Promise<AdminUser> {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/login');
  if (admin.totp_enabled && !admin.mfa_passed) redirect('/admin/login/mfa');
  if (perm && !can(admin.role, perm)) redirect('/admin?denied=1');
  return admin;
}

/** For route handlers: returns null instead of redirecting. */
export async function adminForApi(perm?: Permission): Promise<AdminUser | null> {
  const admin = await currentAdmin();
  if (!admin) return null;
  if (admin.totp_enabled && !admin.mfa_passed) return null;
  if (perm && !can(admin.role, perm)) return null;
  return admin;
}
