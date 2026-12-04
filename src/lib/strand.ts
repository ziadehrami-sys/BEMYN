// The Hair Identity Lab's strand: a double helix drawn from a Hair ID sketch.
// Texture sets how tightly it coils, thickness its weight, porosity whether the
// rungs are closed or open, damage how the ends fray, scalp the root bed, and
// covered hair a veil over the root. Pure geometry so the server can render the
// first frame and the browser can animate it.

export interface StrandSketch {
  scalp: 'O' | 'B' | 'D';
  hijab: '0' | '1';
  texture: 'S' | 'W' | 'C';
  thickness: '1' | '2' | '3';
  porosity: '1' | '2';
  damage: '0' | '1' | '2';
}

export const DEFAULT_SKETCH: StrandSketch = { scalp: 'B', hijab: '0', texture: 'W', thickness: '2', porosity: '1', damage: '0' };

export function sketchCode(s: StrandSketch): string {
  return `${s.scalp}${s.hijab === '1' ? '1' : ''} ${s.texture}${s.thickness} P${s.porosity} D${s.damage}`;
}

const W = 400;
const TOP = 112;
const BOTTOM = 668;
const AMP = { S: 16, W: 50, C: 78 } as const;
const TURNS = { S: 1.1, W: 2.1, C: 4.1 } as const;
const WEIGHT = { '1': 2, '2': 3.6, '3': 5.6 } as const;

function rnd(seed: number) {
  const x = Math.sin(seed * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export interface StrandFrame {
  a: string;
  b: string;
  rungs: string;
  rungsBack: string;
  frays: string;
}

/** Path data for one animation frame. `phase` is in radians. */
export function strandFrame(s: StrandSketch, phase: number): StrandFrame {
  const amp = AMP[s.texture];
  const turns = TURNS[s.texture];
  const n = 140;
  const frayFrom = s.damage === '0' ? 1 : s.damage === '1' ? 0.9 : 0.8;
  const pa: [number, number][] = [];
  const pb: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = TOP + (BOTTOM - TOP) * t;
    const taper = t < 0.06 ? 0.35 + (t / 0.06) * 0.65 : 1;
    const ang = t * turns * Math.PI * 2 + phase;
    // Damaged ends lose their regular rhythm.
    const rough = t > frayFrom ? ((t - frayFrom) / (1 - frayFrom)) * (s.damage === '2' ? 16 : 9) : 0;
    pa.push([W / 2 + Math.sin(ang) * amp * taper + (rnd(i) - 0.5) * rough, y]);
    pb.push([W / 2 + Math.sin(ang + Math.PI) * amp * taper + (rnd(i + 71) - 0.5) * rough, y]);
  }
  const path = (pts: [number, number][]) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
  let rungs = '';
  let rungsBack = '';
  const step = s.texture === 'C' ? 4 : s.texture === 'W' ? 6 : 8;
  const rungEnd = Math.floor(n * Math.min(frayFrom, 0.97));
  for (let i = 6; i < rungEnd; i += step) {
    const t = i / n;
    const ang = t * turns * Math.PI * 2 + phase;
    const seg = `M${pa[i][0].toFixed(1)} ${pa[i][1].toFixed(1)} L${pb[i][0].toFixed(1)} ${pb[i][1].toFixed(1)}`;
    if (Math.cos(ang) >= 0) rungs += seg;
    else rungsBack += seg;
  }
  let frays = '';
  if (s.damage !== '0') {
    const count = s.damage === '1' ? 2 : 4;
    for (const [pts, side] of [
      [pa, 1],
      [pb, -1],
    ] as const) {
      const [x, y] = pts[n];
      for (let k = 0; k < count; k++) {
        const spread = (k + 1) * (s.damage === '1' ? 7 : 6) * side * (k % 2 ? -1 : 1);
        const len = 14 + rnd(k * 3 + side) * (s.damage === '1' ? 10 : 22);
        frays += `M${x.toFixed(1)} ${(y - 6).toFixed(1)} Q${(x + spread * 0.4).toFixed(1)} ${(y + len * 0.4).toFixed(1)} ${(x + spread).toFixed(1)} ${(y + len).toFixed(1)}`;
      }
    }
  }
  return { a: path(pa), b: path(pb), rungs, rungsBack, frays };
}

/** Full SVG markup for the first frame. Classes are styled in lab.css. */
export function strandSvg(s: StrandSketch, phase = 0.6, label = 'Hair strand sketch'): string {
  const f = strandFrame(s, phase);
  const w = WEIGHT[s.thickness];
  const flakes =
    s.scalp === 'D'
      ? Array.from({ length: 14 }, (_, i) => `<circle cx="${(130 + rnd(i) * 140).toFixed(0)}" cy="${(96 + rnd(i + 30) * 14).toFixed(0)}" r="${(1 + rnd(i + 9) * 1.4).toFixed(1)}"/>`).join('')
      : '';
  return `<svg class="strand" viewBox="0 0 ${W} 720" role="img" aria-label="${label}" data-scalp="${s.scalp}" data-porosity="${s.porosity}" data-hijab="${s.hijab}">
<defs>
  <radialGradient id="st-root" cx="50%" cy="40%" r="60%"><stop offset="0" class="st-root-a"/><stop offset="1" class="st-root-b"/></radialGradient>
  <linearGradient id="st-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="1"/><stop offset=".85" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="${s.damage === '2' ? 0.35 : 0.8}"/></linearGradient>
  <mask id="st-mask"><rect width="${W}" height="720" fill="url(#st-fade)"/></mask>
</defs>
<path class="st-veil" d="M80 92 Q200 4 320 92" />
<ellipse class="st-root" cx="200" cy="104" rx="120" ry="18" fill="url(#st-root)"/>
<g class="st-flakes">${flakes}</g>
<ellipse class="st-sheen" cx="170" cy="98" rx="44" ry="4"/>
<g mask="url(#st-mask)">
  <path class="st-rungs st-back" d="${f.rungsBack}" stroke-width="${(w * 0.45).toFixed(1)}"/>
  <path class="st-b" d="${f.b}" stroke-width="${w}"/>
  <path class="st-a" d="${f.a}" stroke-width="${w}"/>
  <path class="st-rungs" d="${f.rungs}" stroke-width="${(w * 0.6).toFixed(1)}"/>
  <path class="st-frays" d="${f.frays}" stroke-width="${Math.max(1, w * 0.45).toFixed(1)}"/>
</g>
</svg>`;
}
