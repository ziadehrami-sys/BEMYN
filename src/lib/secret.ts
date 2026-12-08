import 'server-only';

/**
 * The secret that signs account cookies and hashes text codes. APP_SECRET wins;
 * Replit creates SESSION_SECRET for every app, so that is used when APP_SECRET is not set.
 */
export function appSecret(): string {
  return process.env.APP_SECRET || process.env.SESSION_SECRET || 'bemyn-dev-secret';
}
