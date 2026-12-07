'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { audit } from '@/lib/audit';
import { hashPassword, passwordProblems, verifyPassword } from '@/lib/auth/password';
import { Role } from '@/lib/auth/permissions';
import { requireAdmin } from '@/lib/auth/session';
import { newTotpSecret, verifyTotp } from '@/lib/auth/totp';
import { parseCsv } from '@/lib/csv';
import { one, q } from '@/lib/db';
import { parseHairId } from '@/lib/engine/engine';
import { DIM_CLASSES, DIMS, Dim } from '@/lib/engine/types';
import { routineSkus } from '@/lib/mapping';
import type { AnswerRecord } from '@/lib/engine/types';
import { looksLikeImage, saveMedia, validImage } from '@/lib/media';
import { normalizePhone } from '@/lib/otp';
import { clearSettingsCache, DEFAULT_SETTINGS } from '@/lib/settings';

const s = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const b = (fd: FormData, k: string) => fd.get(k) === 'on' || fd.get(k) === 'true';
const n = (fd: FormData, k: string, d = 0) => {
  const v = Number(fd.get(k));
  return Number.isFinite(v) ? v : d;
};
const back = (path: string, err?: string): never =>
  redirect(`${path}${path.includes('?') ? '&' : '?'}${err ? `error=${encodeURIComponent(err)}` : 'ok=1'}`);

// ── Leads ────────────────────────────────────────────────
export async function saveLead(fd: FormData) {
  const admin = await requireAdmin('leads.write');
  const id = s(fd, 'id');
  const data = {
    name: s(fd, 'name') || null,
    email: s(fd, 'email') || null,
    city: s(fd, 'city') || null,
    stage: s(fd, 'stage') || 'lead',
    notes: s(fd, 'notes') || null,
    marketing_consent: b(fd, 'marketing_consent'),
  };
  if (!['lead', 'verified', 'customer', 'subscriber', 'lost'].includes(data.stage)) back('/admin/leads', 'Invalid stage');
  if (id) {
    const before = await one('SELECT name, email, city, stage, notes, marketing_consent FROM customers WHERE id = $1', [id]);
    await q(
      `UPDATE customers SET name=$2, email=$3, city=$4, stage=$5, notes=$6, marketing_consent=$7, updated_at=now() WHERE id=$1`,
      [id, data.name, data.email, data.city, data.stage, data.notes, data.marketing_consent],
    );
    await audit({ admin, action: 'lead.update', entity: 'customer', entityId: id, before, after: data });
  } else {
    const phone = normalizePhone(s(fd, 'phone'));
    if (!phone) back('/admin/leads', 'Invalid phone number');
    const row = await one<{ id: string }>(
      `INSERT INTO customers (phone, name, email, city, stage, notes, marketing_consent, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'manual') ON CONFLICT (phone) DO NOTHING RETURNING id`,
      [phone, data.name, data.email, data.city, data.stage, data.notes, data.marketing_consent],
    );
    if (!row) back('/admin/leads', 'A lead with this phone already exists');
    await audit({ admin, action: 'lead.create', entity: 'customer', entityId: row!.id, after: { phone, ...data } });
  }
  revalidatePath('/admin/leads');
  back('/admin/leads');
}

export async function importLeads(fd: FormData) {
  const admin = await requireAdmin('leads.write');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) back('/admin/leads', 'Choose a CSV file');
  const f = file as File;
  if (f.size > 5 * 1024 * 1024) back('/admin/leads', 'CSV is larger than 5 MB');
  const rows = parseCsv(await f.text());
  let created = 0;
  let skipped = 0;
  for (const r of rows.slice(0, 20000)) {
    const phone = normalizePhone(r.phone ?? r.mobile ?? '');
    if (!phone) {
      skipped++;
      continue;
    }
    const res = await one<{ id: string }>(
      `INSERT INTO customers (phone, name, email, city, notes, source, marketing_consent)
       VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (phone) DO NOTHING RETURNING id`,
      [
        phone,
        r.name || null,
        r.email || null,
        r.city || null,
        r.notes || null,
        r.source || 'import',
        ['yes', 'true', '1'].includes((r.marketing_consent ?? '').toLowerCase()),
      ],
    );
    if (res) created++;
    else skipped++;
  }
  await audit({ admin, action: 'lead.import', entity: 'customer', meta: { file: f.name, rows: rows.length, created, skipped } });
  revalidatePath('/admin/leads');
  redirect(`/admin/leads?ok=1&imported=${created}&skipped=${skipped}`);
}

// ── Sessions review ──────────────────────────────────────
export async function reviewSession(fd: FormData) {
  const admin = await requireAdmin('sessions.review');
  const id = s(fd, 'id');
  const finalId = s(fd, 'final_hair_id').replace(/\s+/g, ' ');
  const path = `/admin/sessions/${id}`;
  if (finalId && !parseHairId(finalId)) back(path, 'Hair ID format must look like "O1 C2 P1 D1"');
  const before = await one<{ hair_id: string; final_hair_id: string | null; needs_review: boolean; recommended_skus: string[]; answers: AnswerRecord[]; profile: { goals?: string[] } | null }>(
    'SELECT hair_id, final_hair_id, needs_review, recommended_skus, answers, profile FROM diagnosis_sessions WHERE id = $1',
    [id],
  );
  if (!before) back('/admin/sessions', 'Session not found');
  const effective = finalId || before!.hair_id;
  const skus = effective ? await routineSkus(effective, before!.answers, before!.profile?.goals ?? []) : before!.recommended_skus;
  const after = { final_hair_id: finalId || null, needs_review: !b(fd, 'resolved'), recommended_skus: skus };
  await q(
    `UPDATE diagnosis_sessions SET final_hair_id=$2, needs_review=$3, recommended_skus=$4, reviewed_by=$5, reviewed_at=now(), updated_at=now() WHERE id=$1`,
    [id, after.final_hair_id, after.needs_review, skus, admin.id],
  );
  await audit({ admin, action: 'session.review', entity: 'session', entityId: id, before, after, meta: { note: s(fd, 'note') } });
  revalidatePath(path);
  back(path);
}

// ── Questions ────────────────────────────────────────────
const OptionSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/),
  label_en: z.string().min(1),
  label_ar: z.string().min(1),
  likelihoods: z.record(z.string(), z.record(z.string(), z.number().min(0).max(1))),
});

export async function saveQuestion(fd: FormData) {
  const admin = await requireAdmin('questions.write');
  const isNew = s(fd, 'is_new') === '1';
  const id = s(fd, 'id');
  const path = isNew ? '/admin/questions/new' : `/admin/questions/${id}`;
  if (!/^[a-z0-9_]{3,60}$/.test(id)) back(path, 'ID must be 3–60 lowercase letters, digits or _');
  const dimension = s(fd, 'dimension') as Dim;
  if (!DIMS.includes(dimension)) back(path, 'Invalid dimension');

  // Options come from the matrix editor: opt_<i>_id, opt_<i>_en, opt_<i>_ar, lik_<i>_<dim>_<class>
  const options: z.infer<typeof OptionSchema>[] = [];
  for (let i = 0; i < 8; i++) {
    const oid = s(fd, `opt_${i}_id`);
    if (!oid) continue;
    const likelihoods: Record<string, Record<string, number>> = {};
    for (const d of DIMS) {
      const vals: Record<string, number> = {};
      let any = false;
      for (const c of DIM_CLASSES[d]) {
        const raw = s(fd, `lik_${i}_${d}_${c}`);
        if (raw === '') continue;
        vals[c] = Math.min(1, Math.max(0, Number(raw)));
        any = true;
      }
      if (any) {
        for (const c of DIM_CLASSES[d]) if (vals[c] === undefined) vals[c] = 0.01;
        likelihoods[d] = vals;
      }
    }
    options.push({ id: oid, label_en: s(fd, `opt_${i}_en`), label_ar: s(fd, `opt_${i}_ar`), likelihoods });
  }
  const parsed = z.array(OptionSchema).min(2).safeParse(options);
  if (!parsed.success) back(path, 'Each question needs at least 2 options with ids, English and Arabic labels and valid weights (0–1)');
  if (!options.some((o) => o.likelihoods[dimension])) back(path, `At least one option must carry weights for "${dimension}"`);

  const data = {
    id,
    dimension,
    prompt_en: s(fd, 'prompt_en'),
    prompt_ar: s(fd, 'prompt_ar'),
    help_en: s(fd, 'help_en') || null,
    help_ar: s(fd, 'help_ar') || null,
    effort_seconds: Math.max(2, Math.min(120, n(fd, 'effort_seconds', 6))),
    decisive: b(fd, 'decisive'),
    is_microtest: b(fd, 'is_microtest'),
    active: b(fd, 'active'),
    sort: n(fd, 'sort', 100),
    options,
  };
  if (!data.prompt_en || !data.prompt_ar) back(path, 'Prompt is required in English and Arabic');
  const before = await one('SELECT * FROM questions WHERE id = $1', [id]);
  if (isNew && before) back(path, 'A question with this ID already exists');
  await q(
    `INSERT INTO questions (id, dimension, prompt_en, prompt_ar, help_en, help_ar, effort_seconds, decisive, is_microtest, active, sort, options)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (id) DO UPDATE SET dimension=$2, prompt_en=$3, prompt_ar=$4, help_en=$5, help_ar=$6, effort_seconds=$7,
       decisive=$8, is_microtest=$9, active=$10, sort=$11, options=$12, updated_at=now()`,
    [id, dimension, data.prompt_en, data.prompt_ar, data.help_en, data.help_ar, data.effort_seconds, data.decisive, data.is_microtest, data.active, data.sort, JSON.stringify(options)],
  );
  await audit({ admin, action: isNew ? 'question.create' : 'question.update', entity: 'question', entityId: id, before, after: data });
  revalidatePath('/admin/questions');
  back(`/admin/questions/${id}`);
}

/** Restores a question, product, rule, content block or SEO page from an audit entry's "before" snapshot. */
export async function restoreFromAudit(fd: FormData) {
  const admin = await requireAdmin();
  const auditId = n(fd, 'audit_id');
  const entry = await one<{ entity: string; entity_id: string; before: Record<string, unknown> | null }>(
    'SELECT entity, entity_id, before FROM audit_log WHERE id = $1',
    [auditId],
  );
  const returnTo = s(fd, 'return_to') || '/admin/audit';
  if (!entry?.before) back(returnTo, 'Nothing to restore');
  const bf = entry!.before!;
  if (entry!.entity === 'question') {
    await requireAdmin('questions.write');
    await q(
      `UPDATE questions SET dimension=$2, prompt_en=$3, prompt_ar=$4, help_en=$5, help_ar=$6, effort_seconds=$7, decisive=$8,
              is_microtest=$9, active=$10, sort=$11, options=$12, updated_at=now() WHERE id=$1`,
      [entry!.entity_id, bf.dimension, bf.prompt_en, bf.prompt_ar, bf.help_en, bf.help_ar, bf.effort_seconds, bf.decisive, bf.is_microtest, bf.active, bf.sort, JSON.stringify(bf.options)],
    );
  } else if (entry!.entity === 'content') {
    await requireAdmin('content.write');
    const [key, locale] = entry!.entity_id.split('|');
    await q(`INSERT INTO content_blocks (key, locale, value) VALUES ($1,$2,$3) ON CONFLICT (key, locale) DO UPDATE SET value=$3, updated_at=now()`, [
      key,
      locale,
      String(bf.value ?? ''),
    ]);
  } else if (entry!.entity === 'product') {
    await requireAdmin('products.write');
    await q(
      `UPDATE products SET kind=$2, name_en=$3, name_ar=$4, description_en=$5, description_ar=$6, size_ml=$7, price_jod=$8, active=$9, image_url=$10, updated_at=now() WHERE sku=$1`,
      [entry!.entity_id, bf.kind, bf.name_en, bf.name_ar, bf.description_en, bf.description_ar, bf.size_ml, bf.price_jod, bf.active, bf.image_url ?? null],
    );
  } else {
    back(returnTo, 'Restore is available for questions, products and content');
  }
  await audit({ admin, action: `${entry!.entity}.restore`, entity: entry!.entity, entityId: entry!.entity_id, after: bf, meta: { from_audit: auditId } });
  revalidatePath('/admin');
  back(returnTo);
}

// ── Mapping rules ────────────────────────────────────────
export async function saveRule(fd: FormData) {
  const admin = await requireAdmin('mapping.write');
  const id = s(fd, 'id');
  const pattern = s(fd, 'pattern').replace(/\s+/g, ' ');
  if (pattern.split(' ').length !== 4 || !/^[OBDSWCP0-9?* ]+$/.test(pattern)) back('/admin/mapping', 'Pattern needs 4 tokens, e.g. "O1 * * D2"');
  const sku = s(fd, 'sku');
  const prod = await one<{ kind: string }>('SELECT kind FROM products WHERE sku = $1', [sku]);
  if (!prod) back('/admin/mapping', `Unknown SKU ${sku}`);
  const data = { product_kind: prod!.kind, pattern, sku, priority: n(fd, 'priority', 10), note: s(fd, 'note') || null, active: b(fd, 'active') };
  if (id) {
    const before = await one('SELECT product_kind, pattern, sku, priority, note, active FROM id_mappings WHERE id = $1', [id]);
    await q('UPDATE id_mappings SET product_kind=$2, pattern=$3, sku=$4, priority=$5, note=$6, active=$7, updated_at=now() WHERE id=$1', [
      id, data.product_kind, data.pattern, data.sku, data.priority, data.note, data.active,
    ]);
    await audit({ admin, action: 'mapping.update', entity: 'mapping', entityId: id, before, after: data });
  } else {
    const row = await one<{ id: string }>(
      'INSERT INTO id_mappings (product_kind, pattern, sku, priority, note, active) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [data.product_kind, data.pattern, data.sku, data.priority, data.note, data.active],
    );
    await audit({ admin, action: 'mapping.create', entity: 'mapping', entityId: row!.id, after: data });
  }
  revalidatePath('/admin/mapping');
  back('/admin/mapping');
}

export async function deleteRule(fd: FormData) {
  const admin = await requireAdmin('mapping.write');
  const id = s(fd, 'id');
  const before = await one('SELECT * FROM id_mappings WHERE id = $1', [id]);
  await q('DELETE FROM id_mappings WHERE id = $1', [id]);
  await audit({ admin, action: 'mapping.delete', entity: 'mapping', entityId: id, before });
  revalidatePath('/admin/mapping');
  back('/admin/mapping');
}

// ── Products ─────────────────────────────────────────────
export async function saveProduct(fd: FormData) {
  const admin = await requireAdmin('products.write');
  const sku = s(fd, 'sku').toUpperCase();
  if (!/^[A-Z0-9-]{2,40}$/.test(sku)) back('/admin/products', 'SKU must be letters, digits and dashes');
  const kind = s(fd, 'kind');
  if (!['shampoo', 'conditioner', 'mask', 'leave_in', 'serum', 'scrub', 'other'].includes(kind)) back('/admin/products', 'Invalid kind');
  const data = {
    kind,
    name_en: s(fd, 'name_en'),
    name_ar: s(fd, 'name_ar'),
    description_en: s(fd, 'description_en') || null,
    description_ar: s(fd, 'description_ar') || null,
    size_ml: n(fd, 'size_ml') || null,
    price_jod: Math.max(0, n(fd, 'price_jod')),
    image_url: s(fd, 'image_url') || null,
    active: b(fd, 'active'),
  };
  if (data.image_url && !/^\/(images|api\/media)\//.test(data.image_url)) back('/admin/products', 'Image must be a /images/... path or a media-library URL');
  if (!data.name_en || !data.name_ar) back('/admin/products', 'Name is required in English and Arabic');
  const before = await one('SELECT kind, name_en, name_ar, description_en, description_ar, size_ml, price_jod, image_url, active FROM products WHERE sku = $1', [sku]);
  await q(
    `INSERT INTO products (sku, kind, name_en, name_ar, description_en, description_ar, size_ml, price_jod, active, image_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
     ON CONFLICT (sku) DO UPDATE SET kind=$2, name_en=$3, name_ar=$4, description_en=$5, description_ar=$6, size_ml=$7, price_jod=$8, active=$9, image_url=$10, updated_at=now()`,
    [sku, data.kind, data.name_en, data.name_ar, data.description_en, data.description_ar, data.size_ml, data.price_jod, data.active, data.image_url],
  );
  await audit({ admin, action: before ? 'product.update' : 'product.create', entity: 'product', entityId: sku, before, after: data });
  revalidatePath('/admin/products');
  back('/admin/products');
}

// ── Content & SEO ────────────────────────────────────────
export async function saveContent(fd: FormData) {
  const admin = await requireAdmin('content.write');
  const key = s(fd, 'key');
  if (!/^[a-z0-9_.]{2,80}$/.test(key)) back('/admin/content', 'Invalid key');
  for (const locale of ['en', 'ar']) {
    const value = String(fd.get(locale) ?? '');
    const before = await one<{ value: string }>('SELECT value FROM content_blocks WHERE key = $1 AND locale = $2', [key, locale]);
    if ((before?.value ?? null) === value) continue;
    await q(
      `INSERT INTO content_blocks (key, locale, value) VALUES ($1,$2,$3) ON CONFLICT (key, locale) DO UPDATE SET value=$3, updated_at=now()`,
      [key, locale, value],
    );
    await audit({ admin, action: 'content.update', entity: 'content', entityId: `${key}|${locale}`, before, after: { value } });
  }
  revalidatePath('/', 'layout');
  back(`/admin/content?q=${encodeURIComponent(s(fd, 'return_q'))}`);
}

export async function importContent(fd: FormData) {
  const admin = await requireAdmin('content.write');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) back('/admin/content', 'Choose a CSV file');
  const rows = parseCsv(await (file as File).text());
  let n2 = 0;
  for (const r of rows) {
    if (!r.key || !['en', 'ar'].includes(r.locale) || r.value === undefined) continue;
    await q(
      `INSERT INTO content_blocks (key, locale, value) VALUES ($1,$2,$3) ON CONFLICT (key, locale) DO UPDATE SET value=$3, updated_at=now()`,
      [r.key, r.locale, r.value],
    );
    n2++;
  }
  await audit({ admin, action: 'content.import', entity: 'content', meta: { rows: n2 } });
  revalidatePath('/', 'layout');
  back('/admin/content');
}

export async function saveSeo(fd: FormData) {
  const admin = await requireAdmin('seo.write');
  const path = s(fd, 'path');
  const locale = s(fd, 'locale');
  if (!path.startsWith('/') || !['en', 'ar'].includes(locale)) back('/admin/seo', 'Invalid page');
  const data = { title: s(fd, 'title'), description: s(fd, 'description'), og_image: s(fd, 'og_image') || null, noindex: b(fd, 'noindex') };
  if (!data.title || !data.description) back('/admin/seo', 'Title and description are required');
  const before = await one('SELECT title, description, og_image, noindex FROM seo_pages WHERE path = $1 AND locale = $2', [path, locale]);
  await q(
    `INSERT INTO seo_pages (path, locale, title, description, og_image, noindex) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (path, locale) DO UPDATE SET title=$3, description=$4, og_image=$5, noindex=$6, updated_at=now()`,
    [path, locale, data.title, data.description, data.og_image, data.noindex],
  );
  await audit({ admin, action: 'seo.update', entity: 'seo', entityId: `${path}|${locale}`, before, after: data });
  revalidatePath('/', 'layout');
  back('/admin/seo');
}

// ── Media library ────────────────────────────────────────
export async function uploadMedia(fd: FormData) {
  const admin = await requireAdmin('media.write');
  const file = fd.get('file');
  if (!(file instanceof File) || file.size === 0) back('/admin/media', 'Choose an image');
  const f = file as File;
  if (f.size > 5 * 1024 * 1024 || !validImage(f.type)) back('/admin/media', 'JPEG, PNG or WebP up to 5 MB');
  const bytes = Buffer.from(await f.arrayBuffer());
  if (!looksLikeImage(bytes)) back('/admin/media', 'Not a valid image');
  const id = await saveMedia({ kind: 'site', mime: f.type, bytes, isPrivate: false, altEn: s(fd, 'alt_en'), altAr: s(fd, 'alt_ar') });
  await audit({ admin, action: 'media.upload', entity: 'media', entityId: id, meta: { name: f.name, size: f.size } });
  revalidatePath('/admin/media');
  back('/admin/media');
}

export async function deleteMedia(fd: FormData) {
  const admin = await requireAdmin('media.write');
  const id = s(fd, 'id');
  const before = await one(`SELECT id, mime, size, alt_en, alt_ar FROM media WHERE id = $1 AND kind = 'site'`, [id]);
  if (!before) back('/admin/media', 'Not found');
  await q(`DELETE FROM media WHERE id = $1 AND kind = 'site'`, [id]);
  await audit({ admin, action: 'media.delete', entity: 'media', entityId: id, before });
  revalidatePath('/admin/media');
  back('/admin/media');
}

// ── Orders ───────────────────────────────────────────────
export async function updateOrder(fd: FormData) {
  const admin = await requireAdmin('orders.write');
  const id = s(fd, 'id');
  const status = s(fd, 'status');
  const payment = s(fd, 'payment_status');
  if (!['new', 'confirmed', 'in_production', 'shipped', 'delivered', 'cancelled'].includes(status)) back('/admin/orders', 'Invalid status');
  if (!['pending', 'cod_pending', 'paid', 'failed', 'refunded'].includes(payment)) back('/admin/orders', 'Invalid payment status');
  const before = await one('SELECT status, payment_status, next_delivery_at FROM orders WHERE id = $1', [id]);
  const next = s(fd, 'next_delivery_at') || null;
  await q('UPDATE orders SET status=$2, payment_status=$3, next_delivery_at=$4, updated_at=now() WHERE id=$1', [id, status, payment, next]);
  await audit({ admin, action: 'order.update', entity: 'order', entityId: id, before, after: { status, payment_status: payment, next_delivery_at: next } });
  revalidatePath('/admin/orders');
  back(s(fd, 'return_to') || '/admin/orders');
}

// ── Users ────────────────────────────────────────────────
const ROLES: Role[] = ['super_admin', 'marketing', 'formulation', 'orders'];

export async function saveUser(fd: FormData) {
  const admin = await requireAdmin('users.manage');
  const id = s(fd, 'id');
  const role = s(fd, 'role') as Role;
  if (!ROLES.includes(role)) back('/admin/users', 'Invalid role');
  if (id) {
    if (id === admin.id && (role !== 'super_admin' || !b(fd, 'is_active'))) back('/admin/users', 'You cannot demote or deactivate yourself');
    const before = await one('SELECT email, name, role, is_active FROM admin_users WHERE id = $1', [id]);
    const after = { name: s(fd, 'name'), role, is_active: b(fd, 'is_active') };
    await q('UPDATE admin_users SET name=$2, role=$3, is_active=$4, updated_at=now() WHERE id=$1', [id, after.name, after.role, after.is_active]);
    if (!after.is_active) await q('UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = $1 AND revoked_at IS NULL', [id]);
    const pw = String(fd.get('password') ?? '');
    if (pw) {
      const problem = passwordProblems(pw);
      if (problem) back('/admin/users', problem);
      await q('UPDATE admin_users SET password_hash=$2, failed_attempts=0, locked_until=NULL WHERE id=$1', [id, await hashPassword(pw)]);
      await q('UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = $1 AND revoked_at IS NULL', [id]);
      await audit({ admin, action: 'user.password_reset', entity: 'admin_user', entityId: id });
    }
    await audit({ admin, action: 'user.update', entity: 'admin_user', entityId: id, before, after });
  } else {
    const email = s(fd, 'email').toLowerCase();
    const pw = String(fd.get('password') ?? '');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) back('/admin/users', 'Invalid email');
    const problem = passwordProblems(pw);
    if (problem) back('/admin/users', problem);
    const row = await one<{ id: string }>(
      'INSERT INTO admin_users (email, name, role, password_hash) VALUES ($1,$2,$3,$4) ON CONFLICT (email) DO NOTHING RETURNING id',
      [email, s(fd, 'name') || email, role, await hashPassword(pw)],
    );
    if (!row) back('/admin/users', 'That email already has an account');
    await audit({ admin, action: 'user.create', entity: 'admin_user', entityId: row!.id, after: { email, role } });
  }
  revalidatePath('/admin/users');
  back('/admin/users');
}

export async function revokeSessions(fd: FormData) {
  const admin = await requireAdmin('users.manage');
  const id = s(fd, 'id');
  await q('UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = $1 AND revoked_at IS NULL', [id]);
  await audit({ admin, action: 'user.sessions_revoked', entity: 'admin_user', entityId: id });
  back('/admin/users');
}

// ── Own security ─────────────────────────────────────────
export async function changeOwnPassword(fd: FormData) {
  const admin = await requireAdmin();
  const row = await one<{ password_hash: string }>('SELECT password_hash FROM admin_users WHERE id = $1', [admin.id]);
  if (!row || !(await verifyPassword(String(fd.get('current') ?? ''), row.password_hash))) back('/admin/security', 'Current password is not correct');
  const pw = String(fd.get('password') ?? '');
  const problem = passwordProblems(pw);
  if (problem) back('/admin/security', problem);
  await q('UPDATE admin_users SET password_hash=$2, updated_at=now() WHERE id=$1', [admin.id, await hashPassword(pw)]);
  await q('UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = $1 AND id <> $2 AND revoked_at IS NULL', [admin.id, admin.session_id]);
  await audit({ admin, action: 'auth.password_changed', entity: 'admin_user', entityId: admin.id });
  back('/admin/security');
}

export async function startTotp() {
  const admin = await requireAdmin();
  if (admin.totp_enabled) back('/admin/security', '2FA is already on');
  await q('UPDATE admin_users SET totp_secret=$2 WHERE id=$1', [admin.id, newTotpSecret()]);
  back('/admin/security?setup=1');
}

export async function enableTotp(fd: FormData) {
  const admin = await requireAdmin();
  const row = await one<{ totp_secret: string | null }>('SELECT totp_secret FROM admin_users WHERE id = $1', [admin.id]);
  if (!row?.totp_secret || !verifyTotp(row.totp_secret, s(fd, 'code'))) back('/admin/security?setup=1', 'That code is not correct');
  await q('UPDATE admin_users SET totp_enabled = true WHERE id = $1', [admin.id]);
  await q('UPDATE admin_sessions SET mfa_passed = true WHERE id = $1', [admin.session_id]);
  await audit({ admin, action: 'auth.2fa_enabled', entity: 'admin_user', entityId: admin.id });
  back('/admin/security');
}

export async function disableTotp(fd: FormData) {
  const admin = await requireAdmin();
  const row = await one<{ totp_secret: string | null }>('SELECT totp_secret FROM admin_users WHERE id = $1', [admin.id]);
  if (!row?.totp_secret || !verifyTotp(row.totp_secret, s(fd, 'code'))) back('/admin/security', 'That code is not correct');
  await q('UPDATE admin_users SET totp_enabled = false, totp_secret = NULL WHERE id = $1', [admin.id]);
  await audit({ admin, action: 'auth.2fa_disabled', entity: 'admin_user', entityId: admin.id });
  back('/admin/security');
}

// ── Settings ─────────────────────────────────────────────
export async function saveSettings(fd: FormData) {
  const admin = await requireAdmin('settings.write');
  const raw = String(fd.get('json') ?? '');
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw);
  } catch {
    back('/admin/settings', 'Settings must be valid JSON');
  }
  const allowed = Object.keys(DEFAULT_SETTINGS);
  const th = parsed!.confidence_threshold;
  if (typeof th === 'number' && (th < 0.5 || th > 0.999)) back('/admin/settings', 'confidence_threshold must be between 0.5 and 0.999');
  const before: Record<string, unknown> = {};
  for (const row of await q<{ key: string; value: unknown }>('SELECT key, value FROM settings')) before[row.key] = row.value;
  const changed: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(parsed!)) {
    if (!allowed.includes(k)) continue;
    if (typeof v !== typeof (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[k]) back('/admin/settings', `"${k}" has the wrong type`);
    if (JSON.stringify(before[k] ?? (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[k]) === JSON.stringify(v)) continue;
    await q(`INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO UPDATE SET value=$2, updated_at=now()`, [k, JSON.stringify(v)]);
    changed[k] = v;
  }
  clearSettingsCache();
  if (Object.keys(changed).length) {
    await audit({ admin, action: 'settings.update', entity: 'settings', before: Object.fromEntries(Object.keys(changed).map((k) => [k, before[k]])), after: changed });
  }
  back('/admin/settings');
}
