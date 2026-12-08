// Interactions for the bemyn homepage. Progressive enhancement: the server-rendered
// page is complete without this. Here we add the slideshow, the reveals, the Brand
// Bible DNA that morphs with every answer, the real bottle that fills smoothly with
// scroll and takes her name, and the science tabs. Reduced motion gets static scenes.

import { DNA_DEFAULT, dnaCode, dnaTarget, lerpParams, paintDna, type DnaParams, type DnaSketch } from '@/lib/dna';
import { setRealBottle } from '@/lib/real-bottle';
import { mountBreeze } from '@/lib/hero-breeze';

export interface LabOptions {
  locale: 'en' | 'ar';
  ghost?: string;
}

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function mountLab(root: HTMLElement, o: LabOptions): () => void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cleanups: (() => void)[] = [];
  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T | null;
  const $$ = <T extends Element>(sel: string) => Array.from(root.querySelectorAll(sel)) as T[];
  document.documentElement.classList.add('lab-live');

  // ── Palette review switch (?palette=proposed) ────────────────────
  try {
    const q = new URLSearchParams(location.search).get('palette');
    if (q) sessionStorage.setItem('bemyn-palette', q);
    if ((q ?? sessionStorage.getItem('bemyn-palette')) === 'proposed') document.documentElement.dataset.palette = 'proposed';
  } catch {
    /* storage unavailable */
  }

  const header = document.querySelector('.a-header') as HTMLElement | null;
  const hero = $<HTMLElement>('.v-hero');
  const sticky = $<HTMLElement>('[data-sticky]');
  const footer = document.querySelector('.a-footer') as HTMLElement | null;

  // ── Hero: a breeze through the hair (WebGL displacement, still photo underneath) ──
  const breeze = $<HTMLElement>('[data-breeze]');
  const bImg = breeze?.querySelector('img');
  const bCanvas = breeze?.querySelector('canvas');
  if (bImg && bCanvas) cleanups.push(mountBreeze(bCanvas, bImg, '/campaign/hero-field.webp', '/campaign/hero-flow.webp', { size: [1672, 941] }));

  // ── Hero slideshow ───────────────────────────────────────────────
  const slides = $$<HTMLElement>('.l-slide');
  const dots = $$<HTMLButtonElement>('[data-goto]');
  let current = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  const show = (i: number) => {
    current = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle('on', k === current));
    dots.forEach((d, k) => (k === current ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
  };
  const start = () => {
    if (reduce || slides.length < 2) return;
    if (timer) clearInterval(timer);
    timer = setInterval(() => show(current + 1), 6000);
  };
  dots.forEach((d) => d.addEventListener('click', () => (show(Number(d.dataset.goto)), start())));
  start();
  cleanups.push(() => timer && clearInterval(timer));

  // ── Reveal on view (+ counting facts) ────────────────────────────
  const countUp = (el: HTMLElement) => {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target) || reduce || target < 5) return;
    const t0 = performance.now();
    const step = (now: number) => {
      const k = clamp((now - t0) / 1400);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          e.target.classList.add('in');
          e.target.querySelectorAll<HTMLElement>('[data-count]').forEach(countUp);
          io.unobserve(e.target);
        }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.12 },
  );
  $$('[data-reveal], .l-coll, .l-hijab, .l-loop, .l-ritual').forEach((el) => (reduce ? el.classList.add('in') : io.observe(el)));
  cleanups.push(() => io.disconnect());

  // ── Hair Identity Lab: the Bible DNA ─────────────────────────────
  const sketch: DnaSketch = { ...DNA_DEFAULT };
  const dnaSvgEl = $<SVGSVGElement>('[data-dna] svg');
  // A resting pointer opens the helix slightly where it is (fine pointers only).
  let nearX = -1;
  let lastNear = 0.5;
  let nearK = 0;
  if (dnaSvgEl && window.matchMedia('(pointer: fine)').matches) {
    const band = dnaSvgEl.closest('.l-dna-band') ?? dnaSvgEl;
    const onMove = (e: Event) => {
      const r = dnaSvgEl.getBoundingClientRect();
      nearX = lastNear = clamp(((e as PointerEvent).clientX - r.left) / Math.max(1, r.width));
    };
    const onLeave = () => (nearX = -1);
    band.addEventListener('pointermove', onMove, { passive: true });
    band.addEventListener('pointerleave', onLeave);
    cleanups.push(() => {
      band.removeEventListener('pointermove', onMove);
      band.removeEventListener('pointerleave', onLeave);
    });
  }
  const patternSvg = $<SVGSVGElement>('.l-fx-pattern svg');
  let params: DnaParams = dnaTarget(sketch);
  let pulse = 0;
  let phase = 0.4;
  let labVisible = false;
  let fxVisible = false;
  const codeEls = $$<HTMLElement>('[data-code]');

  // ── The fitting: real bottle, smooth scroll-driven fill ──────────
  const fx = $<HTMLElement>('.l-fx');
  const fxBottle = $<HTMLElement>('[data-fx-bottle]');
  const fxPct = $<HTMLElement>('[data-fx-pct]');
  const fxSteps = $$<HTMLElement>('[data-step]');
  const nameInput = $<HTMLInputElement>('[data-name-input]');
  let fxTarget = 1;
  let fxNow = reduce ? 1 : 0;
  let lastStep = -1;
  if (fx && !reduce) fx.classList.add('is-live');
  const stageOf = (p: number) => (p < 0.3 ? 0 : p < 0.62 ? 1 : p < 0.9 ? 2 : 3);
  const updateBottleCode = () => {
    // Tokens join the label as each stage is passed.
    const tokens = dnaCode(sketch).split(' ');
    const stage = stageOf(fxNow);
    const shown = stage === 0 ? [] : stage === 1 ? tokens.slice(0, 1) : stage === 2 ? tokens.slice(0, 3) : tokens;
    setRealBottle(fxBottle, { code: shown.join(' · ') });
  };

  const renderCode = (changed = false) => {
    const code = dnaCode(sketch);
    codeEls.forEach((el) => {
      el.innerHTML = code
        .split('')
        .map((ch) => `<i class="${ch === '?' ? 'q' : ''}">${ch === ' ' ? '&nbsp;' : ch}</i>`)
        .join('');
      if (changed) {
        el.classList.remove('flip');
        void el.offsetWidth;
        el.classList.add('flip');
      }
    });
    updateBottleCode();
  };
  $$<HTMLButtonElement>('[data-dim]').forEach((b) =>
    b.addEventListener('click', () => {
      const d = b.dataset.dim as keyof DnaSketch;
      sketch[d] = b.dataset.val!;
      $$<HTMLButtonElement>(`[data-dim="${d}"]`).forEach((x) => {
        const sel = x === b;
        x.classList.toggle('on', sel);
        x.setAttribute('aria-pressed', String(sel));
      });
      pulse = 1;
      renderCode(true);
    }),
  );
  // ── Quick order: "I'm sure of my answers, reveal my identity" ──────────
  const quick = $<HTMLButtonElement>('[data-quick]');
  const quickNote = $<HTMLElement>('[data-quick-note]');
  const syncQuick = () => {
    const unsure = Object.values(sketch).includes('?');
    quickNote?.classList.toggle('warn', unsure);
  };
  $$<HTMLButtonElement>('[data-dim]').forEach((b) => b.addEventListener('click', syncQuick));
  quick?.addEventListener('click', async () => {
    // Not sure about something? The fitting will find it.
    if (Object.values(sketch).includes('?')) {
      location.href = quick.dataset.href!;
      return;
    }
    quick.disabled = true;
    try {
      const res = await fetch('/api/hair-id/session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ locale: o.locale, path: 'quick', consentAnalysis: true, consentTraining: false, readings: sketch }),
      });
      const d = await res.json();
      if (!res.ok || !d.id) throw new Error(d.error || 'failed');
      location.href = `${quick.dataset.href}?quick=${d.id}`;
    } catch {
      quick.disabled = false;
      location.href = quick.dataset.href!;
    }
  });

  const vio = new IntersectionObserver(
    (es) => es.forEach((e) => (e.target.classList.contains('l-labsec') ? (labVisible = e.isIntersecting) : (fxVisible = e.isIntersecting))),
    { threshold: 0.02 },
  );
  const labSec = $<HTMLElement>('.l-labsec');
  if (labSec) vio.observe(labSec);
  if (fx) vio.observe(fx);
  cleanups.push(() => vio.disconnect());

  nameInput?.addEventListener('input', () => {
    setRealBottle(fxBottle, { name: nameInput.value.replace(/[<>&"']/g, '').slice(0, 14), ghost: o.ghost });
    const n = fxBottle?.querySelector('[data-rb-name]') as HTMLElement | null;
    if (n) {
      n.classList.remove('ink');
      void n.offsetWidth;
      n.classList.add('ink');
    }
  });
  const fxProgress = () => {
    if (!fx || reduce) return 1;
    const r = fx.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - window.innerHeight));
  };

  // ── Science tabs ─────────────────────────────────────────────────
  const tabs = $$<HTMLButtonElement>('[data-tab]');
  const panels = $$<HTMLElement>('[data-panel]');
  $<HTMLElement>('.l-sci')?.classList.add('is-live');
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
      const next = vertical ? 'ArrowDown' : o.locale === 'ar' ? 'ArrowLeft' : 'ArrowRight';
      const prev = vertical ? 'ArrowUp' : o.locale === 'ar' ? 'ArrowRight' : 'ArrowLeft';
      let k = -1;
      if (e.key === next) k = (i + 1) % tabs.length;
      else if (e.key === prev) k = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') k = 0;
      else if (e.key === 'End') k = tabs.length - 1;
      if (k >= 0) {
        e.preventDefault();
        select(tabs[k].dataset.tab!, true);
      }
    });
  });

  // ── Scroll state, read once per frame ────────────────────────────
  let scrollDirty = true;
  const onScroll = () => (scrollDirty = true);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  cleanups.push(() => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  });

  // ── One animation loop for everything ────────────────────────────
  let raf = 0;
  let last = performance.now();
  const applyFx = (p: number) => {
    setRealBottle(fxBottle, { level: 0.04 + 0.96 * p });
    fx?.style.setProperty('--fx', p.toFixed(4));
    if (fxPct) fxPct.textContent = String(Math.round(p * 100));
    const step = stageOf(fxNow);
    if (step !== lastStep) {
      lastStep = step;
      fxSteps.forEach((s) => {
        const k = Number(s.dataset.step);
        s.classList.toggle('on', k === step);
        s.classList.toggle('past', k < step);
      });
      updateBottleCode();
    }
  };
  const tick = (now: number) => {
    const dt = Math.min(64, now - last);
    last = now;
    if (scrollDirty) {
      scrollDirty = false;
      const y = window.scrollY;
      const vh = window.innerHeight;
      if (sticky) {
        const pastHero = hero ? y > hero.offsetHeight * 0.8 : y > 400;
        const nearEnd = footer ? footer.getBoundingClientRect().top < vh - 40 : false;
        sticky.classList.toggle('show', pastHero && !nearEnd);
      }
      fxTarget = fxProgress();
    }
    if (!reduce) {
      // DNA: morph towards the chosen sketch, keep turning, swell after a change.
      if (labVisible || fxVisible) {
        params = lerpParams(params, dnaTarget(sketch, now), 1 - Math.pow(0.0025, dt / 1000));
        phase += dt * (0.00045 + pulse * 0.0025);
        pulse = Math.max(0, pulse - dt / 1400);
        nearK += ((nearX >= 0 ? 1 : 0) - nearK) * (1 - Math.pow(0.02, dt / 1000));
        if (labVisible && dnaSvgEl) paintDna(dnaSvgEl, params, phase, pulse, now, nearX >= 0 ? nearX : lastNear, nearK);
        if (fxVisible && patternSvg) paintDna(patternSvg, params, phase * 0.6, 0, now);
      }
      // Fill: ease towards the scroll position for a smooth, continuous pour.
      if (fx && Math.abs(fxTarget - fxNow) > 0.0005) {
        fxNow += (fxTarget - fxNow) * (1 - Math.pow(0.002, dt / 1000));
        applyFx(clamp(fxNow / 0.92));
      }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  cleanups.push(() => cancelAnimationFrame(raf));
  renderCode();
  if (fx && !reduce) applyFx(0);

  return () => {
    cleanups.forEach((c) => c());
    header?.classList.remove('is-over');
    document.documentElement.classList.remove('lab-live');
  };
}
