// The real bemyn bottle (campaign photograph, cut out) as a fillable, nameable
// element. Two layers of the same bottle, one empty and frosted, one full of the
// creamy formula, are revealed by the fill level; her name, Hair ID and the product
// sit on the label as live text. Styled in lab.css (.rb).

export interface RealBottle {
  level: number;
  name?: string;
  code?: string;
  product?: string;
  /** Prefix for asset paths ('' on the site, 'images/' relative in the static preview). */
  base?: string;
  ghost?: string;
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const nameScale = (name: string) => Math.min(1, 7 / Math.max(1, [...name].length)).toFixed(3);

export function realBottleHtml(b: RealBottle): string {
  const base = b.base ?? '/images/';
  const name = (b.name ?? '').trim();
  return `<div class="rb" data-rb style="--lv:${Math.max(0, Math.min(1, b.level)).toFixed(3)};--nf:${nameScale(name || 'your name')}">
  <img class="rb-empty" src="${base}bottle-empty.webp" alt="" draggable="false">
  <div class="rb-fill"><img class="rb-full" src="${base}bottle-full.webp" alt="" draggable="false"><i class="rb-bubbles" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></i></div>
  <svg class="rb-wave" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5 Q12.5 1 25 5 T50 5 T75 5 T100 5 T125 5 T150 5 T175 5 T200 5"/></svg>
  <span class="rb-name${name ? '' : ' ghost'}" data-rb-name>${esc(name || b.ghost || 'your name')}</span>
  <span class="rb-code" data-rb-code>${esc(b.code ?? '')}</span>
  <span class="rb-product" data-rb-product>${esc((b.product ?? 'SHAMPOO').toUpperCase())}</span>
</div>`;
}

/** Update a rendered bottle in place, so the fill and the label animate instead of re-rendering. */
export function setRealBottle(root: Element | null, b: Partial<RealBottle>): void {
  const el = (root?.matches?.('[data-rb]') ? root : root?.querySelector('[data-rb]')) as HTMLElement | null;
  if (!el) return;
  if (b.level !== undefined) {
    el.style.setProperty('--lv', Math.max(0, Math.min(1, b.level)).toFixed(4));
    // A single light pass across the bottle when it is full; going back un-fills it.
    el.classList.toggle('rb--full', b.level >= 0.999);
  }
  if (b.name !== undefined) {
    const n = el.querySelector('[data-rb-name]') as HTMLElement;
    const name = b.name.trim();
    n.textContent = name || b.ghost || 'your name';
    n.classList.toggle('ghost', !name);
    el.style.setProperty('--nf', nameScale(name || 'your name'));
  }
  if (b.code !== undefined) (el.querySelector('[data-rb-code]') as HTMLElement).textContent = b.code;
  if (b.product !== undefined) (el.querySelector('[data-rb-product]') as HTMLElement).textContent = b.product.toUpperCase();
}

const ROUTINE_PHOTO: Record<string, string> = { MK: 'mask', LI: 'leavein', HJ: 'hijabi', GT: 'tonic' };

/**
 * Picture for any product in her routine. The two named products (shampoo, conditioner)
 * get the real bottle with her name; the rest of the routine is shown as photographed.
 */
export function productArtHtml(p: { sku: string; kind: string }, o: Omit<RealBottle, 'product'>): string {
  if (p.kind === 'shampoo' || p.kind === 'conditioner') return realBottleHtml({ ...o, product: p.kind === 'conditioner' ? 'CONDITIONER' : 'SHAMPOO' });
  const file = ROUTINE_PHOTO[p.sku.slice(0, 2)];
  if (!file) return '';
  return `<img class="rp-photo" src="${o.base ?? '/images/'}routine-${file}.webp" alt="" loading="lazy" decoding="async" width="480" height="640">`;
}
