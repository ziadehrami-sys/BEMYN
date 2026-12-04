// Interactions for the Hair Identity Lab homepage. Progressive enhancement: the
// server-rendered page is complete without this; here we add the slideshow, the
// scroll-driven reveals, the strand sketch, the filling bottle, live naming and
// the science tabs. Reduced-motion visitors get the static versions.

import { bottleSvg, liquidTop } from '@/lib/bottle-svg';
import { DEFAULT_SKETCH, sketchCode, strandFrame, strandSvg, type StrandSketch } from '@/lib/strand';

export interface LabOptions {
  locale: 'en' | 'ar';
  labels: Record<string, string>;
  strandLabel: string;
  logoSrc?: string;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function mountLab(root: HTMLElement, o: LabOptions): () => void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cleanups: (() => void)[] = [];
  const on = <K extends keyof WindowEventMap>(t: Window, ev: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
    t.addEventListener(ev, fn, opts);
    cleanups.push(() => t.removeEventListener(ev, fn));
  };
  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T | null;
  const $$ = <T extends Element>(sel: string) => Array.from(root.querySelectorAll(sel)) as T[];
  document.documentElement.classList.add('lab-live');

  // ── Palette review switch (?palette=proposed) ────────────────────
  try {
    const q = new URLSearchParams(location.search).get('palette');
    if (q) sessionStorage.setItem('bemyn-palette', q);
    const pal = q ?? sessionStorage.getItem('bemyn-palette');
    if (pal === 'proposed') document.documentElement.dataset.palette = 'proposed';
  } catch {
    /* storage unavailable */
  }

  // ── Curtain: once per visit, never blocks ─────────────────────────
  try {
    if (sessionStorage.getItem('bemyn-curtain')) root.classList.add('no-curtain');
    sessionStorage.setItem('bemyn-curtain', '1');
  } catch {
    root.classList.add('no-curtain');
  }

  // ── Header over the hero ─────────────────────────────────────────
  const header = document.querySelector('.a-header') as HTMLElement | null;
  const hero = $<HTMLElement>('.l-hero');
  const sticky = $<HTMLElement>('[data-sticky]');
  const footer = document.querySelector('.a-footer') as HTMLElement | null;

  // ── Hero slideshow ───────────────────────────────────────────────
  const slides = $$<HTMLElement>('.l-slide');
  const dots = $$<HTMLButtonElement>('[data-goto]');
  let current = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  const show = (i: number) => {
    current = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('on', k === current));
    dots.forEach((d, k) => {
      if (k === current) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });
    root.querySelector('.l-dots')?.setAttribute('data-active', String(current));
  };
  const start = () => {
    if (reduce || slides.length < 2) return;
    if (timer) clearInterval(timer);
    timer = setInterval(() => show(current + 1), 6000);
  };
  dots.forEach((d) => d.addEventListener('click', () => (show(Number(d.dataset.goto)), start())));
  start();
  cleanups.push(() => timer && clearInterval(timer));

  // ── Reveal on view ───────────────────────────────────────────────
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
  );
  $$('[data-reveal], .l-coll, .l-hijab').forEach((el) => (reduce ? el.classList.add('in') : io.observe(el)));
  cleanups.push(() => io.disconnect());

  // ── Sketch state shared by the lab, the formula scene and naming ──
  const sketch: StrandSketch = { ...DEFAULT_SKETCH };
  let name = '';

  // ── Hair Identity Lab ────────────────────────────────────────────
  const strandBox = $<HTMLElement>('[data-strand]');
  let paths: Record<string, SVGPathElement | null> = {};
  const bindPaths = () => {
    const svg = strandBox?.querySelector('svg');
    paths = {
      a: svg?.querySelector('.st-a') ?? null,
      b: svg?.querySelector('.st-b') ?? null,
      rungs: svg?.querySelector('.st-rungs:not(.st-back)') ?? null,
      back: svg?.querySelector('.st-back') ?? null,
      frays: svg?.querySelector('.st-frays') ?? null,
    };
  };
  bindPaths();
  const redrawStrand = () => {
    if (!strandBox) return;
    strandBox.innerHTML = strandSvg(sketch, phase, o.strandLabel);
    bindPaths();
    strandBox.classList.remove('pulse');
    void strandBox.offsetWidth;
    strandBox.classList.add('pulse');
  };
  const updateCode = () => {
    const code = sketchCode(sketch);
    $$<HTMLElement>('[data-code]').forEach((el) => (el.textContent = code));
    $$<HTMLElement>('[data-read]').forEach((el) => {
      const d = el.dataset.read as keyof StrandSketch;
      el.textContent = o.labels[`${d}:${sketch[d]}`] ?? '';
    });
    renderNameBottles();
    renderFxBottle();
  };
  $$<HTMLButtonElement>('[data-dim]').forEach((b) =>
    b.addEventListener('click', () => {
      const d = b.dataset.dim as keyof StrandSketch;
      (sketch as unknown as Record<string, string>)[d] = b.dataset.val!;
      $$<HTMLButtonElement>(`[data-dim="${d}"]`).forEach((x) => {
        const sel = x === b;
        x.classList.toggle('on', sel);
        x.setAttribute('aria-pressed', String(sel));
      });
      redrawStrand();
      updateCode();
    }),
  );

  let phase = 0.6;
  let labVisible = false;
  const labSec = $<HTMLElement>('.l-labsec');
  if (labSec) {
    const vio = new IntersectionObserver((es) => (labVisible = es[0].isIntersecting), { threshold: 0.05 });
    vio.observe(labSec);
    cleanups.push(() => vio.disconnect());
  }
  let raf = 0;
  let last = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(64, now - last);
    last = now;
    if (labVisible && !reduce && paths.a) {
      phase += dt * 0.0009;
      const f = strandFrame(sketch, phase);
      paths.a.setAttribute('d', f.a);
      paths.b?.setAttribute('d', f.b);
      paths.rungs?.setAttribute('d', f.rungs);
      paths.back?.setAttribute('d', f.rungsBack);
      paths.frays?.setAttribute('d', f.frays);
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  cleanups.push(() => cancelAnimationFrame(raf));

  // ── Formula creation, driven by scroll ───────────────────────────
  const fx = $<HTMLElement>('.l-fx');
  const fxBottle = $<HTMLElement>('[data-fx-bottle]');
  const fxPct = $<HTMLElement>('[data-fx-pct]');
  const fxSteps = $$<HTMLElement>('[data-step]');
  let fxLevel = 1;
  function renderFxBottle() {
    if (!fxBottle) return;
    fxBottle.innerHTML = bottleSvg({ level: fxLevel, name, code: sketchCode(sketch).split(' ').join(' · '), product: 'SHAMPOO', id: 'fx', logoSrc: o.logoSrc });
  }
  const setFx = (p: number) => {
    fxLevel = 0.03 + 0.97 * clamp(p / 0.9);
    const liquid = fxBottle?.querySelector('.bottle-liquid') as SVGGElement | null;
    if (liquid) liquid.style.transform = `translateY(${liquidTop(fxLevel).toFixed(1)}px)`;
    if (fxPct) fxPct.textContent = String(Math.round(clamp(p / 0.9) * 100));
    const step = p < 0.3 ? 0 : p < 0.6 ? 1 : p < 0.9 ? 2 : 3;
    fxSteps.forEach((s) => {
      const k = Number(s.dataset.step);
      s.classList.toggle('on', k === step);
      s.classList.toggle('past', k < step);
    });
  };
  if (fx && !reduce) {
    fx.classList.add('is-live');
    renderFxBottle();
  }

  // ── Live naming ──────────────────────────────────────────────────
  const nameInput = $<HTMLInputElement>('[data-name-input]');
  const nameBottles = $$<HTMLElement>('[data-name-bottle]');
  function renderNameBottles() {
    const code = sketchCode(sketch).split(' ').join(' · ');
    nameBottles.forEach((el, i) => {
      el.innerHTML = bottleSvg({ level: 1, name, code, product: el.dataset.nameBottle!, id: `nb${i}`, logoSrc: o.logoSrc });
    });
  }
  nameInput?.addEventListener('input', () => {
    name = nameInput.value.replace(/[<>&"']/g, '').slice(0, 14);
    renderNameBottles();
    renderFxBottle();
    setFx(fxProgress());
  });
  const tilt = $<HTMLElement>('[data-tilt]');
  if (tilt && !reduce && window.matchMedia('(pointer: fine)').matches) {
    tilt.addEventListener('pointermove', (e) => {
      const r = tilt.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
      tilt.style.setProperty('--ry', `${(x * 12).toFixed(2)}deg`);
    });
    tilt.addEventListener('pointerleave', () => {
      tilt.style.setProperty('--rx', '0deg');
      tilt.style.setProperty('--ry', '0deg');
    });
  }

  // ── Science tabs ─────────────────────────────────────────────────
  const tabs = $$<HTMLButtonElement>('[data-tab]');
  const panels = $$<HTMLElement>('[data-panel]');
  const sci = $<HTMLElement>('.l-sci');
  sci?.classList.add('is-live');
  const select = (d: string, focus = false) => {
    tabs.forEach((t) => {
      const sel = t.dataset.tab === d;
      t.setAttribute('aria-selected', String(sel));
      t.tabIndex = sel ? 0 : -1;
      if (sel && focus) t.focus();
    });
    panels.forEach((p) => p.classList.toggle('on', p.dataset.panel === d));
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.tab!));
    t.addEventListener('keydown', (e) => {
      const vertical = window.innerWidth > 860;
      const nextKeys = vertical ? ['ArrowDown'] : [o.locale === 'ar' ? 'ArrowLeft' : 'ArrowRight'];
      const prevKeys = vertical ? ['ArrowUp'] : [o.locale === 'ar' ? 'ArrowRight' : 'ArrowLeft'];
      let k = -1;
      if (nextKeys.includes(e.key)) k = (i + 1) % tabs.length;
      else if (prevKeys.includes(e.key)) k = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') k = 0;
      else if (e.key === 'End') k = tabs.length - 1;
      if (k >= 0) {
        e.preventDefault();
        select(tabs[k].dataset.tab!, true);
      }
    });
  });

  // ── Manifesto words light up with scroll ─────────────────────────
  const manifesto = $<HTMLElement>('[data-words]');
  const wordEls = manifesto ? Array.from(manifesto.querySelectorAll<HTMLElement>('.l-w')) : [];
  if (manifesto && !reduce) manifesto.classList.add('is-live');

  // ── One scroll loop for everything scroll-linked ─────────────────
  function fxProgress() {
    if (!fx) return 1;
    const r = fx.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - window.innerHeight));
  }
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      const vh = window.innerHeight;
      if (header && hero) header.classList.toggle('is-over', y < hero.offsetHeight - 90);
      if (sticky) {
        const pastHero = hero ? y > hero.offsetHeight * 0.8 : y > 400;
        const nearEnd = footer ? footer.getBoundingClientRect().top < vh - 40 : false;
        sticky.classList.toggle('show', pastHero && !nearEnd);
      }
      if (manifesto && !reduce) {
        const r = manifesto.getBoundingClientRect();
        const p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.35));
        const lit = Math.round(p * wordEls.length);
        wordEls.forEach((w, i) => w.classList.toggle('lit', i < lit));
      }
      if (fx && !reduce) setFx(fxProgress());
      if (hero && !reduce) hero.style.setProperty('--hero-p', clamp(y / Math.max(1, hero.offsetHeight)).toFixed(3));
    });
  };
  on(window, 'scroll', onScroll, { passive: true });
  on(window, 'resize', onScroll);
  onScroll();

  return () => {
    cleanups.forEach((c) => c());
    header?.classList.remove('is-over');
    document.documentElement.classList.remove('lab-live');
  };
}
