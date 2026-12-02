import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { saveSeo } from '../../actions';

export default async function Seo({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('seo.write');
  const sp = await searchParams;
  const rows = await q<{ path: string; locale: string; title: string; description: string; og_image: string | null; noindex: boolean }>(
    'SELECT * FROM seo_pages ORDER BY path, locale',
  );
  return (
    <>
      <h1>SEO and AI visibility</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <p className="muted">
        Titles under ~60 characters, descriptions under ~155. The site also publishes sitemap.xml, robots.txt (AI assistants allowed on public
        pages), llms.txt, hreflang links between English and Arabic, and structured data (Organization, HowTo, FAQPage, Article).
      </p>
      {rows.map((r) => (
        <form key={`${r.path}|${r.locale}`} action={saveSeo} className="card form-grid" style={{ marginBottom: 12 }}>
          <input type="hidden" name="path" value={r.path} />
          <input type="hidden" name="locale" value={r.locale} />
          <div className="full mono small">{r.locale}{r.path}</div>
          <label className="field"><span>Title ({r.title.length})</span><input type="text" name="title" defaultValue={r.title} dir="auto" /></label>
          <label className="field"><span>Social image URL</span><input type="text" name="og_image" defaultValue={r.og_image ?? ''} placeholder="/api/media/…" /></label>
          <label className="field full"><span>Description ({r.description.length})</span><textarea name="description" defaultValue={r.description} dir="auto" style={{ minHeight: 70 }} /></label>
          <label className="check"><input type="checkbox" name="noindex" defaultChecked={r.noindex} /> Hide from search engines</label>
          <div><button className="btn small ghost">Save</button></div>
        </form>
      ))}
    </>
  );
}
