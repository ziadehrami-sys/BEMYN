// The bemyn bottle as an SVG string, shared by the homepage (demo fill) and the
// Hair Identity journey (live fill). No framework imports, so it also runs in the
// static preview.

export interface BottleOptions {
  /** 0..1 */
  level: number;
  name?: string;
  /** e.g. "O1 · C2 · P1 · D0"; unknown parts can be "··" */
  code?: string;
  product?: string;
  logoSrc?: string;
  /** adds the looping demo animation used on the homepage */
  demo?: boolean;
  id?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Liquid surface offset for a fill level 0..1 (the body runs y 116..430). */
export function liquidTop(level: number): number {
  return 428 - Math.max(0, Math.min(1, level)) * 300;
}

export function bottleSvg(o: BottleOptions): string {
  const id = o.id ?? 'b';
  const lvl = Math.max(0, Math.min(1, o.level));
  const top = liquidTop(lvl);
  const name = o.name?.trim() ? esc(o.name.trim().slice(0, 18)) : '';
  const code = esc(o.code ?? '·· · ·· · ·· · ··');
  const product = esc(o.product ?? 'SHAMPOO');
  const logo = o.logoSrc ?? '/brand/logo-fig.png';
  return `<svg class="bottle${o.demo ? ' bottle--demo' : ''}" viewBox="0 0 240 450" direction="ltr" style="direction:ltr" role="img" aria-label="bemyn bottle ${Math.round(lvl * 100)}% full">
<defs>
  <clipPath id="${id}-body"><rect x="42" y="116" width="156" height="316" rx="24"/></clipPath>
  <linearGradient id="${id}-glass" x1="0" x2="1"><stop offset="0" stop-color="#e7e1e4"/><stop offset=".38" stop-color="#f9f7f8"/><stop offset=".62" stop-color="#f4f1f3"/><stop offset="1" stop-color="#ddd5da"/></linearGradient>
  <linearGradient id="${id}-liq" x1="0" x2="1"><stop offset="0" stop-color="#ece1cf"/><stop offset=".4" stop-color="#fdf9f1"/><stop offset=".7" stop-color="#f8f0e2"/><stop offset="1" stop-color="#e4d7c2"/></linearGradient>
  <linearGradient id="${id}-frost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient>
</defs>
<ellipse cx="120" cy="440" rx="92" ry="7" fill="#231014" opacity=".12"/>
<rect x="98" y="40" width="44" height="30" rx="5" fill="#f6f4f6" stroke="#d6cfd3"/>
<rect x="136" y="44" width="62" height="12" rx="4" fill="#f6f4f6" stroke="#d6cfd3"/>
<rect x="90" y="68" width="60" height="52" rx="7" fill="#f6f4f6" stroke="#d6cfd3"/>
<rect x="42" y="116" width="156" height="316" rx="24" fill="url(#${id}-glass)" fill-opacity=".72" stroke="#d9d0d5"/>
<g clip-path="url(#${id}-body)">
  <g class="bottle-liquid" style="transform:translateY(${top.toFixed(1)}px)">
    <path class="bottle-wave" d="M-120 6 Q-90 -4 -60 6 T0 6 T60 6 T120 6 T180 6 T240 6 T300 6 T360 6 V340 H-120 Z" fill="url(#${id}-liq)"/>
    <path class="bottle-wave" d="M-120 6 Q-90 -4 -60 6 T0 6 T60 6 T120 6 T180 6 T240 6 T300 6 T360 6" fill="none" stroke="#d8c4a4" stroke-width="1.6"/>
  </g>
  <rect x="42" y="116" width="156" height="316" fill="url(#${id}-frost)"/>
  <rect x="52" y="126" width="8" height="296" rx="4" fill="#fff" opacity=".7"/>
  <rect x="184" y="132" width="4" height="280" rx="2" fill="#fff" opacity=".35"/>
</g>
<image href="${logo}" x="80" y="150" width="80" height="33"/>
<text x="120" y="197" text-anchor="middle" class="bt-sans" font-size="6.5" letter-spacing="2.4">LONDON</text>
<text x="120" y="232" text-anchor="middle" class="bt-sans" font-size="8.5">made for</text>
<text x="120" y="258" text-anchor="middle" class="bt-name" font-size="${name.length > 10 ? 18 : 23}">${name || '<tspan class="bt-ghost">your name</tspan>'}</text>
<text x="120" y="290" text-anchor="middle" class="bt-sans" font-size="7" letter-spacing="1.1">HAIR IDENTITY</text>
<text x="120" y="304" text-anchor="middle" class="bt-sans bt-code" font-size="8.5" letter-spacing=".6">${code}</text>
<text x="120" y="338" text-anchor="middle" class="bt-serif" font-size="9.5">Mine, not yours.</text>
<text x="120" y="388" text-anchor="middle" class="bt-sans" font-size="7.5" letter-spacing="3">${product}</text>
</svg>`;
}
