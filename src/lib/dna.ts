// The bemyn DNA, as drawn in the Brand Bible's pattern page: a horizontal double
// helix of thin vertical rungs with a dot at each end, the dots growing as they turn
// towards you. Here it is driven by a Hair Identity sketch: texture sets how tightly
// it turns, thickness its weight, porosity opens the rungs, damage breaks the ends,
// scalp fills or hollows the dots, and hijab draws a soft veil over the top.

export type SketchVal = string; // a class id, or '?' for "not sure"
export interface DnaSketch {
  scalp: SketchVal;
  hijab: SketchVal;
  texture: SketchVal;
  thickness: SketchVal;
  porosity: SketchVal;
  damage: SketchVal;
}
export interface DnaParams {
  turns: number;
  weight: number;
  open: number;
  broken: number;
  fill: number;
  veil: number;
}

export const DNA_DEFAULT: DnaSketch = { scalp: 'B', hijab: '0', texture: 'W', thickness: '2', porosity: '1', damage: '0' };

const VB_W = 1200;
const VB_H = 320;
const N = 46;
const MID = 168;

/** Target parameters for a sketch. "Not sure" values drift between their options over time. */
export function dnaTarget(s: DnaSketch, t = 0): DnaParams {
  const wobble = (a: number, b: number, speed: number) => a + (b - a) * (0.5 + 0.5 * Math.sin(t * speed));
  const turns = s.texture === 'S' ? 0.9 : s.texture === 'W' ? 1.6 : s.texture === 'C' ? 2.5 : wobble(0.9, 2.5, 0.0011);
  const weight = s.thickness === '1' ? 1.6 : s.thickness === '2' ? 2.8 : s.thickness === '3' ? 4.4 : wobble(1.6, 4.4, 0.0016);
  const open = s.porosity === '1' ? 0 : s.porosity === '2' ? 1 : wobble(0, 1, 0.0019);
  const broken = s.damage === '0' ? 0 : s.damage === '1' ? 0.5 : s.damage === '2' ? 1 : wobble(0, 1, 0.0013);
  const fill = s.scalp === 'O' ? 1 : s.scalp === 'B' ? 0.72 : s.scalp === 'D' ? 0 : wobble(0, 1, 0.0021);
  const veil = s.hijab === '1' ? 1 : 0;
  return { turns, weight, open, broken, fill, veil };
}

export const lerpParams = (a: DnaParams, b: DnaParams, k: number): DnaParams => ({
  turns: a.turns + (b.turns - a.turns) * k,
  weight: a.weight + (b.weight - a.weight) * k,
  open: a.open + (b.open - a.open) * k,
  broken: a.broken + (b.broken - a.broken) * k,
  fill: a.fill + (b.fill - a.fill) * k,
  veil: a.veil + (b.veil - a.veil) * k,
});

interface Rung {
  x: number;
  y1: number;
  y2: number;
  r1: number;
  r2: number;
  op: number;
  dash: string;
  /** depth: dots on the far side of the helix are fainter */
  o1?: number;
  o2?: number;
}

/** Geometry for one frame. `pulse` (0..1) adds a travelling swell after a change. */
/** `near` (0..1, or -1 for none) is where a pointer rests: the helix opens a little there. */
export function dnaRungs(p: DnaParams, phase: number, pulse = 0, time = 0, near = -1, nearK = 0): Rung[] {
  const out: Rung[] = [];
  const amp = 104;
  // Scalp: an oily scalp shows full, glossy dots; a dry one smaller, matte dots.
  const dot = 0.72 + 0.28 * p.fill;
  const rMax = (6 + p.weight * 2) * dot;
  const rMin = (2 + p.weight * 0.45) * dot;
  const breakFrom = 1 - p.broken * 0.32;
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    const x = 30 + u * (VB_W - 60);
    const th = u * p.turns * Math.PI * 2 + phase;
    const lift = near >= 0 ? nearK * 0.16 * Math.exp(-(((u - near) / 0.11) ** 2)) : 0;
    const swell = 1 + pulse * 0.28 * Math.sin(u * 9 - time * 0.012) + lift;
    const s = Math.sin(th) * amp * swell;
    const front = (1 + Math.cos(th)) / 2;
    let y1 = MID - s;
    let y2 = MID + s;
    let r1 = rMin + (rMax - rMin) * front;
    let r2 = rMin + (rMax - rMin) * (1 - front);
    let op = 1;
    if (u > breakFrom) {
      const k = (u - breakFrom) / (1 - breakFrom);
      y1 -= 14 * k * p.broken;
      y2 += 22 * k * p.broken;
      r1 *= 1 - 0.35 * k;
      r2 *= 1 - 0.45 * k;
      op = 1 - 0.65 * k;
    }
    const gap = p.open * 7;
    const o1 = 0.42 + 0.58 * front;
    const o2 = 0.42 + 0.58 * (1 - front);
    out.push({ x, y1, y2, r1, r2, op, o1, o2, dash: gap > 0.4 ? `2.5 ${gap.toFixed(1)}` : 'none' });
  }
  return out;
}

/** Full SVG markup (first frame). `lit` (0..1) colours the rungs from the start as a progress fill. */
export function dnaSvg(p: DnaParams, opts: { phase?: number; lit?: number; label?: string; cls?: string } = {}): string {
  const rungs = dnaRungs(p, opts.phase ?? 0.4);
  const lit = opts.lit ?? 1;
  const g = rungs
    .map((r, i) => {
      const on = i / (N - 1) <= lit + 1e-6;
      return `<g class="dna-r${on ? '' : ' dim'}" style="opacity:${r.op.toFixed(2)}"><line x1="${r.x.toFixed(1)}" y1="${r.y1.toFixed(1)}" x2="${r.x.toFixed(1)}" y2="${r.y2.toFixed(1)}" stroke-width="${p.weight.toFixed(2)}" stroke-dasharray="${r.dash}"/><circle cx="${r.x.toFixed(1)}" cy="${r.y1.toFixed(1)}" r="${r.r1.toFixed(1)}" fill-opacity="${((0.5 + 0.5 * p.fill) * (r.o1 ?? 1)).toFixed(2)}"/><circle cx="${r.x.toFixed(1)}" cy="${r.y2.toFixed(1)}" r="${r.r2.toFixed(1)}" fill-opacity="${((0.5 + 0.5 * p.fill) * (r.o2 ?? 1)).toFixed(2)}"/></g>`;
    })
    .join('');
  return `<svg class="dna ${opts.cls ?? ''}" viewBox="0 0 ${VB_W} ${VB_H}" ${opts.label ? `role="img" aria-label="${opts.label}"` : 'aria-hidden="true"'} preserveAspectRatio="xMidYMid meet">
<path class="dna-veil" d="M20 52 Q600 -34 1180 52" style="opacity:${p.veil.toFixed(2)}"/>${g}</svg>`;
}

/** Move an already-rendered DNA to a new frame without rebuilding it. */
export function paintDna(svg: SVGSVGElement, p: DnaParams, phase: number, pulse = 0, time = 0, near = -1, nearK = 0): void {
  const rungs = dnaRungs(p, phase, pulse, time, near, nearK);
  const groups = svg.querySelectorAll<SVGGElement>('.dna-r');
  const fill = 0.5 + 0.5 * p.fill;
  const sw = p.weight.toFixed(2);
  groups.forEach((g, i) => {
    const r = rungs[i];
    if (!r) return;
    g.style.opacity = r.op.toFixed(2);
    const line = g.children[0] as SVGLineElement;
    const c1 = g.children[1] as SVGCircleElement;
    const c2 = g.children[2] as SVGCircleElement;
    line.setAttribute('y1', r.y1.toFixed(1));
    line.setAttribute('y2', r.y2.toFixed(1));
    line.setAttribute('stroke-width', sw);
    line.setAttribute('stroke-dasharray', r.dash);
    c1.setAttribute('cy', r.y1.toFixed(1));
    c1.setAttribute('r', r.r1.toFixed(1));
    c1.setAttribute('fill-opacity', (fill * (r.o1 ?? 1)).toFixed(2));
    c2.setAttribute('cy', r.y2.toFixed(1));
    c2.setAttribute('r', r.r2.toFixed(1));
    c2.setAttribute('fill-opacity', (fill * (r.o2 ?? 1)).toFixed(2));
  });
  const veil = svg.querySelector('.dna-veil') as SVGPathElement | null;
  if (veil) veil.style.opacity = p.veil.toFixed(2);
}

export function dnaCode(s: DnaSketch): string {
  const q = (v: string) => (v === '?' ? '?' : v);
  return `${q(s.scalp)}${s.hijab === '1' ? '1' : ''} ${q(s.texture)}${q(s.thickness)} P${q(s.porosity)} D${q(s.damage)}`;
}
