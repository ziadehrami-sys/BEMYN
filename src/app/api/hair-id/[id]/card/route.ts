import { one } from '@/lib/db';
import { effectiveHairId, ownedSession } from '@/lib/diagnosis';
import { parseHairId } from '@/lib/engine/engine';
import { CLASS_LABELS } from '@/lib/engine/types';

// Shareable Hair ID card (1080×1350, Instagram portrait). Contains the first name,
// the code and its plain meaning — never health answers or photos.

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  const hairId = s ? effectiveHairId(s) : null;
  if (!s || !hairId || !s.customer_id) return new Response('Not found', { status: 404 });
  const parts = parseHairId(hairId);
  const cust = await one<{ referral_code: string | null }>('SELECT referral_code FROM customers WHERE id = $1', [s.customer_id]);
  const ar = s.locale === 'ar';
  const name = esc(String(s.profile?.name ?? '').slice(0, 24));
  const lines = parts
    ? [
        CLASS_LABELS.scalp[parts.scalp][ar ? 'ar' : 'en'] + (parts.hijab === '1' ? (ar ? ' · مغطّى' : ' · covered') : ''),
        `${CLASS_LABELS.texture[parts.texture][ar ? 'ar' : 'en']} · ${CLASS_LABELS.thickness[parts.thickness][ar ? 'ar' : 'en']}`,
        CLASS_LABELS.porosity[parts.porosity][ar ? 'ar' : 'en'],
        CLASS_LABELS.damage[parts.damage][ar ? 'ar' : 'en'],
      ]
    : [];
  const anchor = ar ? 'end' : 'start';
  const x = ar ? 980 : 100;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FEF5EE"/><stop offset="1" stop-color="#F2DFE2"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1350" fill="url(#g)"/>
  <rect x="60" y="60" width="960" height="1230" rx="36" fill="none" stroke="#582932" stroke-opacity="0.18" stroke-width="2"/>
  <text x="540" y="200" text-anchor="middle" font-family="Caladea, Georgia, serif" font-size="64" fill="#582932">bemyn</text>
  <text x="540" y="300" text-anchor="middle" font-family="'Source Sans 3', 'Readex Pro', Arial, sans-serif" font-size="34" fill="#271312" fill-opacity="0.7">${ar ? 'هويّة شعر' : 'The hair identity of'}</text>
  <text x="540" y="380" text-anchor="middle" font-family="Caladea, 'Readex Pro', Georgia, serif" font-size="72" fill="#271312">${name}</text>
  <text x="540" y="620" text-anchor="middle" font-family="Caladea, Georgia, serif" font-size="150" letter-spacing="6" fill="#582932">${esc(hairId)}</text>
  <line x1="200" y1="700" x2="880" y2="700" stroke="#582932" stroke-opacity="0.25"/>
  ${lines
    .map(
      (l, i) =>
        `<text x="${x}" y="${800 + i * 70}" text-anchor="${anchor}" font-family="'Source Sans 3', 'Readex Pro', Arial, sans-serif" font-size="40" fill="#271312">${esc(l)}</text>`,
    )
    .join('\n  ')}
  <text x="540" y="1170" text-anchor="middle" font-family="'Source Sans 3', 'Readex Pro', Arial, sans-serif" font-size="32" fill="#582932">${ar ? 'مش نوع. هويّة.' : 'Not a type. An identity.'}</text>
  ${cust?.referral_code ? `<text x="540" y="1230" text-anchor="middle" font-family="'Source Sans 3', Arial, sans-serif" font-size="28" fill="#271312" fill-opacity="0.6">${ar ? 'كود الإحالة' : 'Referral code'}: ${esc(cust.referral_code)}</text>` : ''}
</svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'private, no-store' } });
}
