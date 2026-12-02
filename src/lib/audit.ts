import 'server-only';
import { q } from './db';
import { clientInfo } from './http';

export interface AuditInput {
  admin?: { id: string; email: string } | null;
  action: string; // e.g. "question.update", "media.view", "auth.login_failed"
  entity?: string;
  entityId?: string | number | null;
  before?: unknown;
  after?: unknown;
  meta?: Record<string, unknown>;
}

/** Append-only audit trail. Never throws: a failed audit write is logged to the console. */
export async function audit(input: AuditInput): Promise<void> {
  try {
    const { ip, userAgent } = await clientInfo();
    await q(
      `INSERT INTO audit_log (admin_id, admin_email, action, entity, entity_id, before, after, meta, ip, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        input.admin?.id ?? null,
        input.admin?.email ?? null,
        input.action,
        input.entity ?? null,
        input.entityId == null ? null : String(input.entityId),
        input.before === undefined ? null : JSON.stringify(stripSecrets(input.before)),
        input.after === undefined ? null : JSON.stringify(stripSecrets(input.after)),
        input.meta ? JSON.stringify(input.meta) : null,
        ip,
        userAgent,
      ],
    );
  } catch (e) {
    console.error('[audit] failed', input.action, e);
  }
}

function stripSecrets(v: unknown): unknown {
  if (!v || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(stripSecrets);
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (/password|totp_secret|token|bytes/i.test(k)) continue;
    out[k] = stripSecrets(val);
  }
  return out;
}
