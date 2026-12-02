import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { saveProduct } from '../../actions';

const KINDS = ['shampoo', 'conditioner', 'mask', 'leave_in', 'serum', 'scrub', 'other'];

type P = { sku: string; kind: string; name_en: string; name_ar: string; description_en: string | null; description_ar: string | null; size_ml: number | null; price_jod: string; image_url: string | null; active: boolean };

function ProductForm({ p }: { p?: P }) {
  return (
    <form action={saveProduct} className="form-grid" style={{ marginTop: 10 }}>
      <label className="field"><span>SKU</span><input type="text" name="sku" defaultValue={p?.sku} readOnly={!!p} required className="mono" /></label>
      <label className="field"><span>Kind</span><select name="kind" defaultValue={p?.kind ?? 'shampoo'}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
      <label className="field"><span>Name (English)</span><input type="text" name="name_en" defaultValue={p?.name_en} required /></label>
      <label className="field"><span>Name (Arabic)</span><input type="text" name="name_ar" defaultValue={p?.name_ar} required dir="rtl" /></label>
      <label className="field"><span>Description (English)</span><textarea name="description_en" defaultValue={p?.description_en ?? ''} /></label>
      <label className="field"><span>Description (Arabic)</span><textarea name="description_ar" defaultValue={p?.description_ar ?? ''} dir="rtl" /></label>
      <label className="field"><span>Size (ml)</span><input type="number" name="size_ml" defaultValue={p?.size_ml ?? ''} /></label>
      <label className="field"><span>Price (JOD)</span><input type="number" step="0.001" name="price_jod" defaultValue={p ? Number(p.price_jod) : 24} required /></label>
      <label className="field full"><span>Image (a /images/… path or a Media library URL)</span><input type="text" name="image_url" defaultValue={p?.image_url ?? ''} placeholder="/images/bottle-shampoo.webp" /></label>
      <label className="check"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Active</label>
      <div><button className="btn small">Save product</button></div>
    </form>
  );
}

export default async function Products({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('products.write');
  const sp = await searchParams;
  const rows = await q<P>('SELECT * FROM products ORDER BY kind, sku');
  return (
    <>
      <h1>Products</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="toolbar"><a className="btn ghost small" href="/api/admin/export/products">Export CSV</a></div>
      <details className="card" style={{ marginBottom: 18 }}>
        <summary className="linkbtn">Add a product</summary>
        <ProductForm />
      </details>
      <table className="t">
        <thead><tr><th>SKU</th><th>Kind</th><th>Name</th><th>Size</th><th>Price</th><th>Status</th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.sku}>
              <td className="mono">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image_url && <img src={p.image_url} alt="" className="product-thumb" style={{ display: 'block', marginBottom: 6 }} />}
                {p.sku}
              </td>
              <td>{p.kind}</td>
              <td>
                <details>
                  <summary>{p.name_en}<div className="muted small" dir="rtl">{p.name_ar}</div></summary>
                  <ProductForm p={p} />
                </details>
              </td>
              <td>{p.size_ml ? `${p.size_ml} ml` : '—'}</td>
              <td>{Number(p.price_jod).toFixed(2)} JOD</td>
              <td>{p.active ? <span className="pill ok">active</span> : <span className="pill">off</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
