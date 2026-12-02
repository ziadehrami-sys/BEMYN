import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { contentDefault, contentKeys } from '@/lib/content';
import { q } from '@/lib/db';
import { importContent, saveContent } from '../../actions';

export default async function Content({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('content.write');
  const sp = await searchParams;
  const term = (sp.q ?? '').trim().toLowerCase();
  const rows = await q<{ key: string; locale: string; value: string }>('SELECT key, locale, value FROM content_blocks');
  const saved = new Map(rows.map((r) => [`${r.key}|${r.locale}`, r.value]));
  const keys = Array.from(new Set([...contentKeys(), ...rows.map((r) => r.key)])).sort();
  const groups = Array.from(new Set(keys.map((k) => k.split('.')[0])));
  const filtered = keys.filter((k) => {
    if (!term) return true;
    const en = saved.get(`${k}|en`) ?? contentDefault(k, 'en');
    const ar = saved.get(`${k}|ar`) ?? contentDefault(k, 'ar');
    return k.includes(term) || en.toLowerCase().includes(term) || ar.includes(term);
  });

  return (
    <>
      <h1>Website content</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <p className="muted">
        Every line of copy on the site, in English and Arabic. Empty means the built-in default is used. Brand voice: second person, full
        sentences, no exclamation marks, none of the banned words in the Brand Bible.
      </p>
      <div className="toolbar">
        <form>
          <input type="search" name="q" placeholder="Search key or text" defaultValue={term} />
          <button className="btn small">Search</button>
        </form>
        {groups.map((g) => (
          <a key={g} className="chip" href={`/admin/content?q=${g}.`}>{g}</a>
        ))}
        <a className="btn ghost small" href="/api/admin/export/content">Export CSV</a>
        <form action={importContent}>
          <input type="file" name="file" accept=".csv" required />
          <button className="btn ghost small">Import CSV</button>
        </form>
      </div>
      <p className="muted small">Add a new FAQ by saving keys faq.q7 and faq.a7 (and so on). Add a new key with the form at the bottom.</p>
      {filtered.slice(0, 120).map((k) => (
        <form action={saveContent} key={k} className="card" style={{ marginBottom: 12, padding: 16 }}>
          <input type="hidden" name="key" value={k} />
          <input type="hidden" name="return_q" value={term} />
          <div className="mono small" style={{ marginBottom: 8 }}>{k}</div>
          <div className="form-grid">
            <textarea name="en" defaultValue={saved.get(`${k}|en`) ?? ''} placeholder={contentDefault(k, 'en')} style={{ minHeight: 70 }} />
            <textarea name="ar" defaultValue={saved.get(`${k}|ar`) ?? ''} placeholder={contentDefault(k, 'ar')} dir="rtl" style={{ minHeight: 70 }} />
          </div>
          <button className="btn small ghost" style={{ marginTop: 8 }}>Save</button>
        </form>
      ))}
      <h3 style={{ marginTop: 24 }}>Add a key</h3>
      <form action={saveContent} className="card">
        <label className="field"><span>Key</span><input type="text" name="key" placeholder="faq.q7" className="mono" required /></label>
        <div className="form-grid">
          <textarea name="en" placeholder="English" />
          <textarea name="ar" placeholder="العربي" dir="rtl" />
        </div>
        <button className="btn small" style={{ marginTop: 8 }}>Add</button>
      </form>
    </>
  );
}
