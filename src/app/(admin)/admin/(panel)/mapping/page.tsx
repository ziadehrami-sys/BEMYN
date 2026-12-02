import { Flash } from '@/components/admin/Flash';
import { requireAdmin } from '@/lib/auth/session';
import { q } from '@/lib/db';
import { parseHairId } from '@/lib/engine/engine';
import { patternMatches, resolveSkus } from '@/lib/mapping';
import { deleteRule, saveRule } from '../../actions';

export default async function Mapping({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin('mapping.write');
  const sp = await searchParams;
  const rules = await q<{ id: string; product_kind: string; pattern: string; sku: string; priority: number; note: string | null; active: boolean }>(
    'SELECT * FROM id_mappings ORDER BY product_kind, priority DESC, created_at',
  );
  const skus = await q<{ sku: string; kind: string; name_en: string }>('SELECT sku, kind, name_en FROM products ORDER BY kind, sku');
  const test = (sp.test ?? '').trim().replace(/\s+/g, ' ');
  const valid = test ? !!parseHairId(test) : false;
  const testSkus = valid ? await resolveSkus(test) : [];

  return (
    <>
      <h1>Hair ID → product rules</h1>
      <Flash ok={sp.ok} error={sp.error} />
      <p className="muted">
        Each rule matches the four tokens of a Hair ID. <span className="mono">?</span> = one character, <span className="mono">*</span> = anything.
        Example: <span className="mono">O1 * * D2</span> = oily scalp, covered hair, any texture and porosity, high damage. For each product kind
        the highest-priority matching rule wins.
      </p>
      <div className="card toolbar">
        <form>
          <input type="text" name="test" placeholder="Test a Hair ID, e.g. O1 C2 P1 D1" defaultValue={test} className="mono" />
          <button className="btn small">Test</button>
        </form>
        {test && (valid ? <span>→ <b className="mono">{testSkus.join(' + ') || 'no match'}</b></span> : <span className="pill err">invalid Hair ID</span>)}
      </div>

      <table className="t">
        <thead><tr><th>Kind</th><th>Pattern</th><th>SKU</th><th>Priority</th><th>Note</th><th>Active</th><th /></tr></thead>
        <tbody>
          {rules.map((r) => (
            <tr key={r.id} style={valid && patternMatches(r.pattern, test) ? { background: '#f2dfe2' } : undefined}>
              <td>{r.product_kind}</td>
              <td colSpan={5}>
                <form action={saveRule} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input type="hidden" name="id" value={r.id} />
                  <input type="text" name="pattern" defaultValue={r.pattern} className="mono" style={{ width: 150 }} />
                  <select name="sku" defaultValue={r.sku} style={{ width: 170 }}>
                    {skus.map((p) => <option key={p.sku} value={p.sku}>{p.sku}</option>)}
                  </select>
                  <input type="number" name="priority" defaultValue={r.priority} style={{ width: 80 }} />
                  <input type="text" name="note" defaultValue={r.note ?? ''} placeholder="note" style={{ width: 160 }} />
                  <label className="check" style={{ padding: 0 }}><input type="checkbox" name="active" defaultChecked={r.active} /> on</label>
                  <button className="btn small ghost">Save</button>
                </form>
              </td>
              <td>
                <form action={deleteRule}>
                  <input type="hidden" name="id" value={r.id} />
                  <button className="linkbtn small">Delete</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 style={{ marginTop: 26 }}>Add a rule</h3>
      <form action={saveRule} className="card toolbar">
        <input type="text" name="pattern" placeholder="O1 * * D2" required className="mono" />
        <select name="sku">{skus.map((p) => <option key={p.sku} value={p.sku}>{p.sku} — {p.name_en}</option>)}</select>
        <input type="number" name="priority" defaultValue={10} style={{ width: 90 }} />
        <input type="text" name="note" placeholder="note" />
        <input type="hidden" name="active" value="on" />
        <button className="btn small">Add rule</button>
      </form>
    </>
  );
}
