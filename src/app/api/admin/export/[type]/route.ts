import { audit } from '@/lib/audit';
import { adminForApi } from '@/lib/auth/session';
import { Permission } from '@/lib/auth/permissions';
import { toCsv } from '@/lib/csv';
import { q } from '@/lib/db';

const EXPORTS: Record<string, { perm: Permission; sql: string; columns: string[] }> = {
  leads: {
    perm: 'leads.export',
    sql: `SELECT c.id, c.name, c.phone, c.email, c.city, c.locale, c.stage, c.source, c.marketing_consent, c.referral_code,
                 c.referred_by, c.notes, c.created_at,
                 (SELECT COALESCE(s.final_hair_id, s.hair_id) FROM diagnosis_sessions s WHERE s.customer_id = c.id ORDER BY s.created_at DESC LIMIT 1) AS hair_id,
                 (SELECT count(*) FROM orders o WHERE o.customer_id = c.id) AS orders
            FROM customers c ORDER BY c.created_at DESC`,
    columns: ['id', 'name', 'phone', 'email', 'city', 'locale', 'stage', 'source', 'marketing_consent', 'referral_code', 'referred_by', 'notes', 'hair_id', 'orders', 'created_at'],
  },
  orders: {
    perm: 'orders.export',
    sql: `SELECT o.order_number, o.id, o.created_at, o.status, o.payment_provider, o.payment_status, o.type, o.interval_weeks,
                 o.next_delivery_at, o.hair_id, o.subtotal, o.discount, o.delivery_fee, o.total, o.currency, o.referral_code,
                 o.shipping->>'name' AS name, o.shipping->>'phone' AS phone, o.shipping->>'city' AS city,
                 o.shipping->>'area' AS area, o.shipping->>'address' AS address, o.shipping->>'email' AS email, o.shipping->>'notes' AS notes,
                 (SELECT string_agg(i->>'sku', ' + ') FROM jsonb_array_elements(o.items) i) AS skus
            FROM orders o ORDER BY o.created_at DESC`,
    columns: ['order_number', 'id', 'created_at', 'status', 'payment_provider', 'payment_status', 'type', 'interval_weeks', 'next_delivery_at', 'hair_id', 'skus', 'subtotal', 'discount', 'delivery_fee', 'total', 'currency', 'referral_code', 'name', 'phone', 'city', 'area', 'address', 'notes'],
  },
  sessions: {
    perm: 'sessions.read',
    sql: `SELECT id, created_at, locale, path, status, hair_id, final_hair_id, needs_review, review_reasons, confidence,
                 jsonb_array_length(answers) AS questions_answered, consent_training, recommended_skus, utm
            FROM diagnosis_sessions ORDER BY created_at DESC`,
    columns: ['id', 'created_at', 'locale', 'path', 'status', 'hair_id', 'final_hair_id', 'needs_review', 'review_reasons', 'confidence', 'questions_answered', 'consent_training', 'recommended_skus', 'utm'],
  },
  audit: {
    perm: 'audit.read',
    sql: `SELECT id, created_at, admin_email, action, entity, entity_id, ip, user_agent, before, after, meta FROM audit_log ORDER BY id DESC LIMIT 50000`,
    columns: ['id', 'created_at', 'admin_email', 'action', 'entity', 'entity_id', 'ip', 'user_agent', 'before', 'after', 'meta'],
  },
  products: {
    perm: 'products.write',
    sql: `SELECT sku, kind, name_en, name_ar, description_en, description_ar, size_ml, price_jod, active FROM products ORDER BY sku`,
    columns: ['sku', 'kind', 'name_en', 'name_ar', 'description_en', 'description_ar', 'size_ml', 'price_jod', 'active'],
  },
  content: {
    perm: 'content.write',
    sql: `SELECT key, locale, value FROM content_blocks ORDER BY key, locale`,
    columns: ['key', 'locale', 'value'],
  },
};

export async function GET(_req: Request, { params }: { params: Promise<{ type: string }> }) {
  const { type } = await params;
  const def = EXPORTS[type];
  if (!def) return new Response('Not found', { status: 404 });
  const admin = await adminForApi(def.perm);
  if (!admin) return new Response('Forbidden', { status: 403 });
  const rows = await q(def.sql);
  await audit({ admin, action: 'export', entity: type, meta: { rows: rows.length } });
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(rows, def.columns), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="bemyn-${type}-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
