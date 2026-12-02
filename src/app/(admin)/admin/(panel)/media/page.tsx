import { Flash, fmtDate } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { deleteMedia, uploadMedia } from '../../actions';

export default async function Media({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('media.write');
  const sp = await searchParams;
  const rows = await q<{ id: string; mime: string; size: number; alt_en: string | null; alt_ar: string | null; created_at: string }>(
    `SELECT id, mime, size, alt_en, alt_ar, created_at FROM media WHERE kind = 'site' ORDER BY created_at DESC`,
  );
  return (
    <>
      <h1>Media library</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <form action={uploadMedia} className="card toolbar">
        <input type="file" name="file" accept="image/jpeg,image/png,image/webp" required />
        <input type="text" name="alt_en" placeholder="Alt text (English)" />
        <input type="text" name="alt_ar" placeholder="النص البديل" dir="rtl" />
        <button className="btn small">Upload</button>
      </form>
      <p className="muted small">Use the URL in content, SEO social images or product pages. Customer photos never appear here.</p>
      <div className="thumbs">
        {rows.map((m) => (
          <div key={m.id} className="card" style={{ padding: 10, width: 180 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/media/${m.id}`} alt={m.alt_en ?? ''} style={{ width: '100%', height: 140 }} />
            <input type="text" readOnly value={`/api/media/${m.id}`} className="mono" style={{ fontSize: 11, minHeight: 30, marginTop: 6 }} />
            <div className="muted small">{Math.round(m.size / 1024)} KB · {fmtDate(m.created_at)}</div>
            <form action={deleteMedia}>
              <input type="hidden" name="id" value={m.id} />
              <button className="linkbtn small">Delete</button>
            </form>
          </div>
        ))}
      </div>
    </>
  );
}
