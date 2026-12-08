// Seeds questions, placeholder products, Hair ID → SKU rules, SEO defaults and the
// first Super Admin. Safe to re-run: it never overwrites rows the team has edited.
// Usage: npm run db:seed            (add -- --force-questions to reset the question bank)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is not set');
  process.exit(1);
}
const forceQuestions = process.argv.includes('--force-questions');
const ssl = /sslmode=require|neon\.tech|replit/.test(url) ? { rejectUnauthorized: false } : undefined;
const db = new pg.Client({ connectionString: url, ssl });
await db.connect();

// ── Questions ─────────────────────────────────────────────
const bank = JSON.parse(readFileSync(join(root, 'data/question-bank.json'), 'utf8'));
let qCount = 0;
for (const qn of bank) {
  const sql = `INSERT INTO questions (id, dimension, prompt_en, prompt_ar, help_en, help_ar, effort_seconds, decisive, is_microtest, active, sort, options, requires, always, settles, multi, after, data_only)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$12,$10,$11,$13,$14,$15,$16,$17,$18)
     ON CONFLICT (id) DO ${forceQuestions ? `UPDATE SET dimension=EXCLUDED.dimension, prompt_en=EXCLUDED.prompt_en, prompt_ar=EXCLUDED.prompt_ar,
        help_en=EXCLUDED.help_en, help_ar=EXCLUDED.help_ar, effort_seconds=EXCLUDED.effort_seconds, decisive=EXCLUDED.decisive,
        is_microtest=EXCLUDED.is_microtest, active=EXCLUDED.active, sort=EXCLUDED.sort, options=EXCLUDED.options,
        requires=EXCLUDED.requires, always=EXCLUDED.always, settles=EXCLUDED.settles, multi=EXCLUDED.multi,
        after=EXCLUDED.after, data_only=EXCLUDED.data_only, updated_at=now()` : 'NOTHING'}`;
  const r = await db.query(sql, [
    qn.id, qn.dimension, qn.prompt_en, qn.prompt_ar, qn.help_en ?? null, qn.help_ar ?? null,
    qn.effort_seconds, qn.decisive, qn.is_microtest, qn.sort, JSON.stringify(qn.options), qn.active !== false,
    qn.requires ? JSON.stringify(qn.requires) : null, qn.always === true, qn.settles === true,
    qn.multi === true, qn.after ?? null, qn.data_only === true,
  ]);
  qCount += r.rowCount;
}
console.log(`Questions: ${qCount} inserted/updated (${bank.length} in bank).`);

// ── Placeholder products: 12 shampoos + 12 conditioners ──
// Shampoo = scalp (O/B/D) × hijab (covered / uncovered) × care (gentle / repair)  = 12
// Conditioner = texture (S/W/C) × porosity (1/2) × weight (light for fine / rich) = 12
const scalpName = { O: ['Balancing', 'موازن'], B: ['Gentle', 'لطيف'], D: ['Comfort', 'مرطّب'] };
const texName = { S: ['Smooth', 'للشعر الناعم'], W: ['Wave', 'للشعر المموّج'], C: ['Curl', 'للشعر الكيرلي'] };
const products = [];
const rules = [];
for (const s of ['O', 'B', 'D']) {
  for (const h of ['H', 'N']) {
    for (const care of ['G', 'R']) {
      const sku = `SH-${s}${h}-${care}`;
      products.push({
        sku,
        kind: 'shampoo',
        name_en: `${scalpName[s][0]} Shampoo · ${h === 'H' ? 'Hijab' : 'No hijab'} · ${care === 'R' ? 'Repair' : 'Daily'}`,
        name_ar: `شامبو ${scalpName[s][1]} · ${h === 'H' ? 'للحجاب' : 'بدون حجاب'} · ${care === 'R' ? 'ترميم' : 'يومي'}`,
        size_ml: 295,
      });
      const token = h === 'H' ? `${s}1` : s;
      rules.push({ kind: 'shampoo', pattern: `${token} * * ${care === 'R' ? 'D2' : '*'}`, sku, priority: care === 'R' ? 20 : 10 });
    }
  }
}
for (const t of ['S', 'W', 'C']) {
  for (const p of ['1', '2']) {
    for (const w of ['L', 'R']) {
      const sku = `CO-${t}${p}-${w}`;
      products.push({
        sku,
        kind: 'conditioner',
        name_en: `${texName[t][0]} Conditioner · Porosity ${p} · ${w === 'L' ? 'Light' : 'Rich'}`,
        name_ar: `بلسم ${texName[t][1]} · مسامية ${p} · ${w === 'L' ? 'خفيف' : 'غني'}`,
        size_ml: 295,
      });
      rules.push({ kind: 'conditioner', pattern: `* ${t}${w === 'L' ? '1' : '?'} P${p} *`, sku, priority: w === 'L' ? 20 : 10 });
    }
  }
}
// The routine around the named bottles (see migrations/007_routine_and_prices.sql)
products.push(
  { sku: 'MK-01', kind: 'mask', name_en: 'Hair Mask', name_ar: 'ماسك الشعر', size_ml: 250 },
  { sku: 'LI-01', kind: 'leave_in', name_en: 'Leave-in', name_ar: 'ليف إن', size_ml: 150 },
  { sku: 'HJ-01', kind: 'other', name_en: 'Hijab Scalp Care', name_ar: 'عناية فروة المحجبات', size_ml: 150 },
  { sku: 'GT-01', kind: 'serum', name_en: 'Growth Serum', name_ar: 'سيروم النمو', size_ml: 100 },
);
rules.push(
  { kind: 'leave_in', pattern: '* * * *', sku: 'LI-01', priority: 10 },
  { kind: 'hijabi', pattern: '?1 * * *', sku: 'HJ-01', priority: 10 },
  { kind: 'mask', pattern: '* ?1 * *', sku: 'MK-01', priority: 10 },
  { kind: 'mask', pattern: '* C? * *', sku: 'MK-01', priority: 10 },
  { kind: 'mask', pattern: '* * * D2', sku: 'MK-01', priority: 10 },
);
// Prices in JOD
const PRICE = { shampoo: 23, conditioner: 23, mask: 26, leave_in: 17, other: 17, serum: 29 };
const IMAGE = { shampoo: '/images/bottle-shampoo.webp', conditioner: '/images/product-conditioner.webp' };
let pCount = 0;
for (const p of products) {
  const r = await db.query(
    `INSERT INTO products (sku, kind, name_en, name_ar, size_ml, price_jod, image_url) VALUES ($1,$2,$3,$4,$5,$6,$7)
     ON CONFLICT (sku) DO NOTHING`,
    [p.sku, p.kind, p.name_en, p.name_ar, p.size_ml, PRICE[p.kind], IMAGE[p.kind] ?? null],
  );
  pCount += r.rowCount;
}
console.log(`Products: ${pCount} inserted.`);

// Add any rule that is missing; never touch rules the team has edited in the admin.
let rCount = 0;
for (const r of rules) {
  const res = await db.query(
    `INSERT INTO id_mappings (product_kind, pattern, sku, priority)
     SELECT $1,$2,$3,$4 WHERE NOT EXISTS (SELECT 1 FROM id_mappings WHERE product_kind = $1 AND pattern = $2)`,
    [r.kind, r.pattern, r.sku, r.priority],
  );
  rCount += res.rowCount;
}
console.log(`Mapping rules: ${rCount} added.`);

// ── SEO defaults ──────────────────────────────────────────
const seo = [
  ['/', 'en', 'bemyn — Personalised shampoo and conditioner, built around your Hair ID', 'Tell us about your hair, show us, and we formulate a shampoo and conditioner around your scalp, texture, porosity and damage. Made in Jordan.'],
  ['/', 'ar', 'bemyn — شامبو وبلسم مخصّصين حسب هويّة شعرك', 'احكيلنا عن شعرك وورجينا إياه، ومنركّبلك شامبو وبلسم حسب فروتك وشكل شعرك ومساميته وتلفه. صُنع بالأردن.'],
  ['/hair-id', 'en', 'Find your Hair ID — bemyn', 'A three-minute hair analysis using your voice, guided photos and only the questions that matter.'],
  ['/hair-id', 'ar', 'اكتشفي هويّة شعرك — bemyn', 'تحليل شعر بثلاث دقائق بصوتك وصور موجّهة وبس الأسئلة المهمة.'],
  ['/science', 'en', 'How bemyn reads your hair — the science', 'What every letter of a Hair ID is based on, what a photo can and cannot measure, and our references.'],
  ['/science', 'ar', 'كيف bemyn بتقرأ شعرك — العلم ورا الفكرة', 'على شو مبني كل حرف بهويّة الشعر، وشو الصورة بتقدر تقيس وشو لا، ومراجعنا.'],
  ['/faq', 'en', 'FAQ — bemyn personalised haircare', 'Answers about the Hair ID, privacy, delivery in Jordan and subscriptions.'],
  ['/faq', 'ar', 'أسئلة شائعة — bemyn', 'أجوبة عن هويّة الشعر والخصوصية والتوصيل بالأردن والاشتراك.'],
  ['/privacy', 'en', 'Privacy — bemyn', 'How we handle your voice note, photos and answers.'],
  ['/privacy', 'ar', 'الخصوصية — bemyn', 'كيف منتعامل مع الفويس والصور والأجوبة.'],
];
for (const [path, locale, title, description] of seo) {
  await db.query(
    `INSERT INTO seo_pages (path, locale, title, description) VALUES ($1,$2,$3,$4) ON CONFLICT (path, locale) DO NOTHING`,
    [path, locale, title, description],
  );
}
console.log('SEO defaults ensured.');

// ── First Super Admin ─────────────────────────────────────
const { rows: admins } = await db.query('SELECT count(*)::int AS n FROM admin_users');
if (admins[0].n === 0) {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) {
    console.warn('No admin created: set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (12+ chars) and re-run.');
  } else {
    const salt = randomBytes(16);
    const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const stored = `scrypt$16384$8$1$${salt.toString('base64')}$${hash.toString('base64')}`;
    await db.query(
      `INSERT INTO admin_users (email, name, role, password_hash) VALUES ($1,$2,'super_admin',$3)`,
      [email.toLowerCase(), process.env.SEED_ADMIN_NAME || 'Admin', stored],
    );
    await db.query(
      `INSERT INTO audit_log (admin_email, action, entity, meta) VALUES ($1, 'user.seeded', 'admin_user', $2)`,
      [email.toLowerCase(), JSON.stringify({ role: 'super_admin' })],
    );
    console.log(`Super Admin created: ${email}`);
  }
} else console.log('Admins: kept existing.');

await db.end();
console.log('Seed complete.');
