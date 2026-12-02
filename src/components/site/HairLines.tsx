// Animated line drawings of hair textures (straight, wavy, curly, covered).
// Pure SVG + CSS: no images to load, and the motion stops under prefers-reduced-motion.

export type Texture = 'straight' | 'wavy' | 'curly' | 'covered';

export const TEXTURE_TINT: Record<Texture, string> = {
  straight: '#FBEBDD',
  wavy: '#EEE8F6',
  curly: '#F6E3E6',
  covered: '#E8F0EA',
};

function paths(kind: Texture): { d: string; poly?: boolean; cls: string; delay: number }[] {
  const out: { d: string; poly?: boolean; cls: string; delay: number }[] = [];
  if (kind === 'straight') {
    for (let i = 0; i < 15; i++) {
      const x = 95 + i * 15;
      out.push({ d: `M${x} 70 C${x + 4} 200 ${x - 4} 330 ${x + 2} 440`, cls: 'hl-s', delay: i * 0.35 });
    }
  } else if (kind === 'wavy') {
    for (let i = 0; i < 11; i++) {
      const x0 = 110 + i * 18;
      const pts: string[] = [];
      for (let k = 0; k <= 40; k++) pts.push(`${(x0 + 16 * Math.sin(k * 0.42 + i * 0.25)).toFixed(1)},${(70 + k * 9.25).toFixed(1)}`);
      out.push({ d: pts.join(' '), poly: true, cls: 'hl-s', delay: i * 0.4 });
    }
  } else if (kind === 'curly') {
    for (let i = 0; i < 6; i++) {
      const x0 = 95 + i * 42;
      const r = 13 + 2 * Math.sin(i);
      const pts: string[] = [];
      for (let k = 0; k < 260; k++) {
        const t = k * 0.11;
        const y = 70 + t * 13.5 + r * Math.sin(t * 2.2);
        if (y > 445) break;
        pts.push(`${(x0 + r * Math.cos(t * 2.2)).toFixed(1)},${y.toFixed(1)}`);
      }
      out.push({ d: pts.join(' '), poly: true, cls: 'hl-c', delay: i * 0.6 });
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const a = 60 + i * 14;
      out.push({
        d:
          `M200 ${a} C ${60 - i * 6} ${a + 60} ${130 - i * 10} ${300 + i * 8} ${90 - i * 4} 450 ` +
          `M200 ${a} C ${340 + i * 6} ${a + 60} ${270 + i * 10} ${300 + i * 8} ${310 + i * 4} 450`,
        cls: 'hl-f',
        delay: i * 0.5,
      });
    }
  }
  return out;
}

export default function HairLines({ kind, label }: { kind: Texture; label: string }) {
  return (
    <svg className="hairlines" viewBox="0 0 400 500" role="img" aria-label={label}>
      <rect width="400" height="500" fill={TEXTURE_TINT[kind]} />
      {paths(kind).map((p, i) =>
        p.poly ? (
          <polyline key={i} className={p.cls} style={{ animationDelay: `-${p.delay}s` }} points={p.d} />
        ) : (
          <path key={i} className={p.cls} style={{ animationDelay: `-${p.delay}s` }} d={p.d} />
        ),
      )}
    </svg>
  );
}
