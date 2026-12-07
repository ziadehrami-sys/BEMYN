import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { bottleSvg } from '@/lib/bottle-svg';
import { one } from '@/lib/db';
import { effectiveHairId, ownedSession } from '@/lib/diagnosis';
import { parseHairId } from '@/lib/engine/engine';
import { CLASS_LABELS, DIM_LABELS } from '@/lib/engine/types';

// Shareable Hair ID card (1080×1350, Instagram portrait): her named bottle, the code
// and its plain meaning. Never health answers or photos. Images are inlined as data
// URIs because an SVG drawn to a canvas cannot load outside files.

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const logoCache: Record<string, string> = {};
async function dataUri(file: string): Promise<string> {
  if (logoCache[file]) return logoCache[file];
  try {
    const buf = await readFile(path.join(process.cwd(), 'public', file));
    return (logoCache[file] = `data:image/png;base64,${buf.toString('base64')}`);
  } catch {
    return '';
  }
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  const hairId = s ? effectiveHairId(s) : null;
  if (!s || !hairId || !s.customer_id) return new Response('Not found', { status: 404 });
  const parts = parseHairId(hairId);
  const cust = await one<{ referral_code: string | null }>('SELECT referral_code FROM customers WHERE id = $1', [s.customer_id]);
  const ar = s.locale === 'ar';
  const L = ar ? 'ar' : 'en';
  const rawName = String(s.profile?.name ?? '').slice(0, 18);
  // the bottle drawing prints LONDON itself, so it gets the plain logo; the card's own mark is the lockup
  const [logoFig, logoMilk] = await Promise.all([dataUri('brand/logo-fig.png'), dataUri('brand/logo-milk-london.png')]);

  const tokens = hairId.split(' ');
  const labels = [DIM_LABELS.scalp[L], DIM_LABELS.texture[L], DIM_LABELS.porosity[L], DIM_LABELS.damage[L]];
  const meanings = parts
    ? [
        CLASS_LABELS.scalp[parts.scalp][L] + (parts.hijab === '1' ? (ar ? ' · شعر مغطّى' : ' · covered') : ''),
        `${CLASS_LABELS.texture[parts.texture][L]} · ${CLASS_LABELS.thickness[parts.thickness][L]}`,
        CLASS_LABELS.porosity[parts.porosity][L],
        CLASS_LABELS.damage[parts.damage][L],
      ]
    : [];

  const bottle = bottleSvg({ level: 1, name: rawName, code: tokens.join(' · '), logoSrc: logoFig || undefined, id: 'card' })
    .replace('<svg ', '<svg x="360" y="214" width="360" height="675" ')
    .replace(/ class="bottle[^"]*"/, '')
    .replace(/ role="img" aria-label="[^"]*"/, '');

  const sans = `'Source Sans 3', 'Readex Pro', Arial, sans-serif`;
  const serif = `Caladea, Georgia, 'Readex Pro', serif`;
  const colW = 880 / 4;
  const name = esc(rawName);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <style>.bt-sans{font-family:${sans};fill:#582932}.bt-serif{font-family:${serif};font-style:italic;fill:#582932}.bt-name{font-family:${serif};font-weight:700;font-style:italic;fill:#582932}.bt-ghost{fill:#582932;opacity:.35}</style>
  <rect width="1080" height="1350" fill="#FEF5EE"/>
  <rect x="0" y="0" width="1080" height="900" fill="#FFFFFF"/>
  <text x="540" y="104" text-anchor="middle" font-family="${sans}" font-size="22" letter-spacing="6" fill="#582932">${ar ? 'هويّة شعر' : 'THE HAIR IDENTITY OF'}</text>
  <text x="540" y="176" text-anchor="middle" font-family="${serif}" font-style="italic" font-weight="700" font-size="${name.length > 10 ? 58 : 72}" fill="#582932">${name || 'bemyn'}</text>
  ${bottle}
  <rect x="0" y="900" width="1080" height="450" fill="#582932"/>
  <g direction="ltr">
  ${tokens
    .map((tok, i) => {
      const cx = 100 + colW * i + colW / 2;
      return `<text x="${cx}" y="1032" text-anchor="middle" font-family="${serif}" font-weight="700" font-size="92" fill="#FEF5EE">${esc(tok)}</text>
  <text x="${cx}" y="1080" text-anchor="middle" font-family="${sans}" font-size="22" letter-spacing="${ar ? 0 : 3}" fill="#E6C6CB">${esc(ar ? labels[i] : labels[i].toUpperCase())}</text>
  ${i ? `<line x1="${100 + colW * i}" y1="960" x2="${100 + colW * i}" y2="1096" stroke="#FEF5EE" stroke-opacity="0.2"/>` : ''}`;
    })
    .join('\n  ')}
  </g>
  <line x1="100" y1="1130" x2="980" y2="1130" stroke="#FEF5EE" stroke-opacity="0.2"/>
  ${meanings
    .map((m, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = ar ? (col ? 540 : 980) : col ? 560 : 100;
      return `<text x="${x}" y="${1178 + row * 46}" text-anchor="${ar ? 'end' : 'start'}" font-family="${sans}" font-size="28" fill="#FEF5EE" fill-opacity="0.9">${esc(m)}</text>`;
    })
    .join('\n  ')}
  ${logoMilk ? `<image href="${logoMilk}" x="${ar ? 860 : 100}" y="1262" width="110" height="56"/>` : `<text x="${ar ? 980 : 100}" y="1306" text-anchor="${ar ? 'end' : 'start'}" font-family="${serif}" font-size="40" fill="#FEF5EE">bemyn</text>`}
  ${cust?.referral_code ? `<text x="${ar ? 100 : 980}" y="1302" text-anchor="${ar ? 'start' : 'end'}" font-family="${sans}" font-size="24" fill="#E6C6CB">${ar ? 'كود الإحالة' : 'Referral code'} · <tspan direction="ltr" font-weight="600" fill="#FEF5EE">${esc(cust.referral_code)}</tspan></text>` : ''}
</svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'private, no-store' } });
}
