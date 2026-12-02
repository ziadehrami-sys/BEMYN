'use server';

import { redirect } from 'next/navigation';
import { audit } from '@/lib/audit';
import { verifyPassword } from '@/lib/auth/password';
import { createAdminSession, currentAdmin, destroyAdminSession, markMfaPassed } from '@/lib/auth/session';
import { verifyTotp } from '@/lib/auth/totp';
import { one, q } from '@/lib/db';
import { clientInfo } from '@/lib/http';
import { rateLimit } from '@/lib/ratelimit';

const MAX_FAILS = 8;

export async function loginAction(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const { ip } = await clientInfo();
  if (!rateLimit(`login:${ip}`, 20, 15 * 60_000) || !rateLimit(`login:${email}`, 10, 15 * 60_000)) {
    redirect('/admin/login?e=rate');
  }
  const user = await one<{ id: string; email: string; password_hash: string; is_active: boolean; locked_until: Date | null; totp_enabled: boolean; failed_attempts: number }>(
    'SELECT id, email, password_hash, is_active, locked_until, totp_enabled, failed_attempts FROM admin_users WHERE email = $1',
    [email],
  );
  const locked = user?.locked_until && new Date(user.locked_until).getTime() > Date.now();
  const ok = !!user && user.is_active && !locked && (await verifyPassword(password, user.password_hash));
  if (!ok) {
    if (user && !locked) {
      await q(
        `UPDATE admin_users SET failed_attempts = failed_attempts + 1,
                locked_until = CASE WHEN failed_attempts + 1 >= $2 THEN now() + interval '15 minutes' ELSE locked_until END
          WHERE id = $1`,
        [user.id, MAX_FAILS],
      );
    }
    await audit({ admin: user ? { id: user.id, email: user.email } : null, action: 'auth.login_failed', meta: { email, locked: !!locked } });
    redirect(`/admin/login?e=${locked ? 'locked' : 'bad'}`);
  }
  await q('UPDATE admin_users SET failed_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [user!.id]);
  await createAdminSession(user!.id, !user!.totp_enabled);
  await audit({ admin: { id: user!.id, email: user!.email }, action: 'auth.login', meta: { mfa_required: user!.totp_enabled } });
  redirect(user!.totp_enabled ? '/admin/login/mfa' : '/admin');
}

export async function mfaAction(formData: FormData) {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/login');
  const code = String(formData.get('code') ?? '');
  const { ip } = await clientInfo();
  if (!rateLimit(`mfa:${admin.id}:${ip}`, 8, 15 * 60_000)) redirect('/admin/login/mfa?e=rate');
  const row = await one<{ totp_secret: string | null }>('SELECT totp_secret FROM admin_users WHERE id = $1', [admin.id]);
  if (!row?.totp_secret || !verifyTotp(row.totp_secret, code)) {
    await audit({ admin, action: 'auth.mfa_failed' });
    redirect('/admin/login/mfa?e=bad');
  }
  await markMfaPassed(admin.session_id);
  await audit({ admin, action: 'auth.mfa_passed' });
  redirect('/admin');
}

export async function logoutAction() {
  const admin = await currentAdmin();
  if (admin) await audit({ admin, action: 'auth.logout' });
  await destroyAdminSession();
  redirect('/admin/login');
}
