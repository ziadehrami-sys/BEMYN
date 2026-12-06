// The Hair Identity fitting: a framework-free journey that the Next.js site and the
// static preview both mount. Voice → photos → staged questions (Root, Strand, Story),
// with a bemyn bottle that fills as confidence grows. No free-text answers.

import { dnaSvg, dnaTarget, DNA_DEFAULT } from '@/lib/dna';
import { realBottleHtml, setRealBottle } from '@/lib/real-bottle';

export type Dim = 'scalp' | 'hijab' | 'texture' | 'thickness' | 'porosity' | 'damage';
const DIMS: Dim[] = ['scalp', 'hijab', 'texture', 'thickness', 'porosity', 'damage'];
const CLASSES: Record<Dim, number> = { scalp: 3, hijab: 2, texture: 3, thickness: 3, porosity: 2, damage: 3 };
const STAGE_OF: Record<Dim, 'root' | 'strand' | 'story'> = {
  scalp: 'root',
  hijab: 'root',
  texture: 'strand',
  thickness: 'strand',
  porosity: 'strand',
  damage: 'story',
};

export interface PublicQuestion {
  id: string;
  dimension: Dim;
  prompt: string;
  help: string | null;
  is_microtest: boolean;
  options: { id: string; label: string }[];
}
export interface Progress {
  done: boolean;
  question: PublicQuestion | null;
  confidence: Record<Dim, number>;
  best: Record<Dim, string>;
  answered: number;
  canBestEstimate: boolean;
  hairId: string;
}
export interface Understood {
  dim: Dim;
  note: string;
}
export interface JourneyAdapter {
  start(path: 'ai' | 'quiz', consentTraining: boolean): Promise<void>;
  voice(audio: Blob): Promise<{ understood: Understood[] }>;
  photos(files: Record<string, Blob>): Promise<{ understood: Understood[] }>;
  next(): Promise<Progress>;
  answer(questionId: string, optionId: string): Promise<Progress>;
  /** Takes back the latest answer; the engine returns to the state before it. */
  undo(): Promise<Progress & { previous: { questionId: string; optionId: string } | null }>;
  finish(bestEstimate: boolean): Promise<{ hairId?: string }>;
  profile(p: { name: string; age?: string; goals: string[]; scent: string; hormones: string[] }): Promise<{ verified: boolean; redirect?: string }>;
  sendCode(phone: string): Promise<{ skip?: boolean; demoCode?: string }>;
  verify(phone: string, code: string, marketing: boolean): Promise<{ redirect: string }>;
}
export interface JourneyOptions {
  locale: 'en' | 'ar';
  t: Record<string, string>;
  threshold: number;
  dimLabels: Record<Dim, string>;
  photoSlots: { id: string; required: boolean; title: string; guide: string }[];
  goals: { id: string; label: string }[];
  scents: { id: string; label: string }[];
  hormones: { id: string; label: string }[];
  ages?: { id: string; label: string }[];
  logoSrc?: string;
  /** Asset folder for the real bottle (default /images/). */
  bottleBase?: string;
  /** What a settled reading means for the match, keyed lab.c_* style: scalp, hijab, hijab_0, … */
  notes?: Record<string, string>;
  /** Plain labels for each class, keyed "dim:value". */
  classLabels?: Record<string, string>;
  adapter: JourneyAdapter;
}

type Step = 'hello' | 'choice' | 'voice' | 'photos' | 'analyzing' | 'questions' | 'story' | 'verify';
interface Photo {
  blob: Blob;
  url: string;
  dark: boolean;
  blurry: boolean;
}

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

async function prepareImage(file: File): Promise<Photo> {
  const src = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = src;
  });
  const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(src);
  const sw = 256;
  const sh = Math.max(1, Math.round((h / w) * sw));
  const s = document.createElement('canvas');
  s.width = sw;
  s.height = sh;
  const sx = s.getContext('2d')!;
  sx.drawImage(c, 0, 0, sw, sh);
  const px = sx.getImageData(0, 0, sw, sh).data;
  const g = new Float32Array(sw * sh);
  let sum = 0;
  for (let i = 0; i < sw * sh; i++) {
    g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    sum += g[i];
  }
  let a = 0;
  let b = 0;
  let n = 0;
  for (let y = 1; y < sh - 1; y++)
    for (let x = 1; x < sw - 1; x++) {
      const i = y * sw + x;
      const l = g[i - 1] + g[i + 1] + g[i - sw] + g[i + sw] - 4 * g[i];
      a += l;
      b += l * l;
      n++;
    }
  const blob = await new Promise<Blob>((res) => c.toBlob((x) => res(x!), 'image/jpeg', 0.86));
  return { blob, url: URL.createObjectURL(blob), dark: sum / (sw * sh) < 60, blurry: b / n - (a / n) ** 2 < 60 };
}

const svg = (inner: string) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const STRANDS = {
  straight: svg('<path d="M16 6v36M24 6v36M32 6v36"/>'),
  wavy: svg('<path d="M16 6c-6 6 6 12 0 18s6 12 0 18M24 6c-6 6 6 12 0 18s6 12 0 18M32 6c-6 6 6 12 0 18s6 12 0 18"/>'),
  curly: svg('<path d="M24 6c8 0 8 7 0 7s-8 7 0 7 8 7 0 7-8 7 0 7 8 7 0 7"/>'),
};
/** Line drawings for answers that are easier to recognise than to read. Option ids are unchanged. */
const VISUALS: Record<string, Record<string, string>> = {
  texture_air_dry: { straight: STRANDS.straight, wavy: STRANDS.wavy, curly: STRANDS.curly, unsure: svg('<path d="M18 18a6 6 0 1 1 9 5c-2 1-3 2-3 4v2M24 35v1"/>') },
  texture_strand_shape: { line: svg('<path d="M24 6v36"/>'), s_bend: svg('<path d="M24 6c-8 8 8 14 0 22s8 10 0 14"/>'), spiral: svg('<path d="M24 6c6 0 6 5 0 5s-6 5 0 5 6 5 0 5-6 5 0 5 6 5 0 5-6 5 0 5"/>') },
  thickness_thread: {
    thinner: svg('<path d="M18 6v36" stroke-width="5"/><path d="M30 6v36" stroke-width="1"/>'),
    similar: svg('<path d="M18 6v36" stroke-width="4"/><path d="M30 6v36" stroke-width="4"/>'),
    thicker: svg('<path d="M18 6v36" stroke-width="3"/><path d="M30 6v36" stroke-width="7"/>'),
    unsure: svg('<path d="M18 18a6 6 0 1 1 9 5c-2 1-3 2-3 4v2M24 35v1"/>'),
  },
  porosity_spray_test: {
    beads: svg('<path d="M6 34h36"/><circle cx="14" cy="29" r="3"/><circle cx="25" cy="29" r="3"/><circle cx="35" cy="29" r="3"/>'),
    slow: svg('<path d="M6 34h36"/><path d="M14 30c2 2 4 2 6 0M28 30c2 2 4 2 6 0" opacity=".7"/><circle cx="24" cy="24" r="2.5"/>'),
    instant: svg('<path d="M6 34h36"/><path d="M14 31h20" stroke-dasharray="2 4" opacity=".5"/>'),
  },
  damage_ends: {
    healthy: svg('<path d="M16 6v34M24 6v34M32 6v34"/>'),
    some: svg('<path d="M16 6v34M24 6v28l-3 6M24 34l3 6M32 6v34"/>'),
    thin: svg('<path d="M16 6v26l-4 8M16 32l3 8M24 6v24l-4 10M24 30l4 10M32 6v26l-3 8M32 32l4 8" />'),
  },
};

export function mountJourney(root: HTMLElement, o: JourneyOptions): () => void {
  const { t, adapter } = o;
  const ar = o.locale === 'ar';
  const S = {
    step: 'hello' as Step,
    consentA: false,
    age: '',
    history: [] as { q: string; a: string }[],
    lastStage: '' as string,
    reaction: '',
    selected: '' as string,
    // what she chose for each question, so going back shows her answer
    chosen: {} as Record<string, string>,
    consentT: false,
    busy: false,
    error: '',
    progress: null as Progress | null,
    understood: [] as Understood[],
    heardDone: false,
    micFailed: false,
    recording: false,
    seconds: 0,
    level: 0,
    photos: {} as Record<string, Photo>,
    hairId: '',
    name: '',
    goals: [] as string[],
    scent: '',
    hormones: [] as string[],
    phone: '',
    code: '',
    sent: false,
    demo: '',
    marketing: true,
  };
  let rec: MediaRecorder | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let raf = 0;
  let audioCtx: AudioContext | null = null;
  let disposed = false;

  // ── Bottle maths ─────────────────────────────────────
  const dimProgress = (d: Dim) => {
    // Once the Hair ID is set, every dimension is decided: the fitting is complete.
    if (S.hairId) return 1;
    const c = S.progress?.confidence[d] ?? 1 / CLASSES[d];
    const base = 1 / CLASSES[d];
    return Math.max(0, Math.min(1, (c - base) / (o.threshold - base)));
  };
  const stagePct = () => {
    const avg = (ds: Dim[]) => ds.reduce((s, d) => s + dimProgress(d), 0) / ds.length;
    const profile = (S.name.trim() ? 0.5 : 0) + (S.scent ? 0.5 : 0);
    return {
      root: avg(['scalp', 'hijab']),
      strand: avg(['texture', 'thickness', 'porosity']),
      story: 0.6 * dimProgress('damage') + 0.4 * profile,
    };
  };
  const level = () => {
    if (S.step === 'hello' || S.step === 'choice') return 0.02 + (S.name.trim() ? 0.04 : 0);
    const p = stagePct();
    return Math.min(1, 0.06 + 0.94 * (p.root * 0.32 + p.strand * 0.42 + p.story * 0.26));
  };
  const code = () => {
    if (S.hairId) return S.hairId.split(' ').join(' · ');
    const pr = S.progress;
    if (!pr) return '·· · ·· · P· · D·';
    const ok = (d: Dim) => (pr.confidence[d] ?? 0) >= o.threshold;
    const b = pr.best;
    const t1 = (ok('scalp') ? b.scalp : '·') + (ok('hijab') ? (b.hijab === '1' ? '1' : '') : '·');
    const t2 = (ok('texture') ? b.texture : '·') + (ok('thickness') ? b.thickness : '·');
    return `${t1} · ${t2} · P${ok('porosity') ? b.porosity : '·'} · D${ok('damage') ? b.damage : '·'}`;
  };

  // ── Rendering ────────────────────────────────────────
  root.classList.add('a-journey');
  root.innerHTML = `<div class="j-shell">
  <aside class="j-aside" aria-label="${esc(t['journey.fitting'])}">
    <div class="j-bottle" data-bottle>${realBottleHtml({ level: 0.02, name: '', code: '', product: 'SHAMPOO', base: o.bottleBase, ghost: t['journey.name_ghost'] ?? '' }).replace('class="rb"', 'class="rb rb--animate"')}</div>
    <div class="j-fill" data-fill></div>
    <div class="j-dna" data-jdna aria-hidden="true"></div>
    <div class="j-code" data-code dir="ltr" aria-label="Hair ID"></div>
    <ol class="j-stages" data-stages></ol>
    <div class="j-notes" data-notes aria-live="polite"></div>
  </aside>
  <section class="j-main"><div class="j-panel" data-panel aria-live="polite"></div></section>
</div>`;
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;

  // Readings settle one by one; each one tells her what it changes in the match.
  const settled: Dim[] = [];
  let prevTokens: string[] = [];
  const noteFor = (d: Dim, v: string) => {
    const n = o.notes ?? {};
    if (d === 'hijab') return v === '1' ? n.hijab : n.hijab_0;
    if (d === 'thickness') return v === '1' ? n.thickness : n.thickness_other;
    if (d === 'damage') return v === '2' ? n.damage : n.damage_other;
    return n[d];
  };
  function renderInsight() {
    const pr = S.progress;
    const fresh: Dim[] = [];
    // Going back can unsettle a reading: drop it until it is settled again.
    if (pr && !S.hairId)
      for (let i = settled.length - 1; i >= 0; i--) if ((pr.confidence[settled[i]] ?? 0) < o.threshold) settled.splice(i, 1);
    if (pr)
      for (const d of DIMS)
        if (!settled.includes(d) && (S.hairId || (pr.confidence[d] ?? 0) >= o.threshold)) {
          settled.push(d);
          fresh.push(d);
        }
    const tokens = code().split(' · ');
    $('[data-code]').innerHTML = tokens
      .map((tok, i) => {
        const set = !tok.includes('·');
        const pop = set && prevTokens[i] !== tok;
        return `<span class="${set ? 'set' : ''}${pop ? ' pop' : ''}">${esc(tok)}</span>`;
      })
      .join('');
    prevTokens = tokens;
    const box = $('[data-notes]');
    if (!o.notes || !pr || !settled.length) {
      box.innerHTML = '';
      return;
    }
    const items = [...settled]
      .reverse()
      .map((d) => {
        const v = pr.best[d];
        const note = noteFor(d, v);
        if (!note) return '';
        return `<li class="${fresh.includes(d) ? 'new' : ''}"><b>${esc(o.classLabels?.[`${d}:${v}`] ?? o.dimLabels[d])}</b><span>${esc(note)}</span></li>`;
      })
      .filter(Boolean)
      .slice(0, 3);
    box.innerHTML = items.length ? `<p>${esc(t['journey.match_title'] ?? '')}</p><ul>${items.join('')}</ul>` : '';
  }

  function renderAside() {
    renderInsight();
    const lv = level();
    setRealBottle($('[data-bottle]'), { level: lv, name: S.name, code: S.progress || S.hairId ? code() : '', ghost: t['journey.name_ghost'] ?? '' });
    // The Brand Bible DNA lights up rung by rung as the Hair ID develops.
    $('[data-jdna]').innerHTML = dnaSvg(dnaTarget(DNA_DEFAULT), { lit: lv, phase: 0.4 + lv * 3 });
    $('[data-fill]').innerHTML = `<b>${Math.round(lv * 100)}%</b> <span>${esc(t['journey.full'])}</span>`;
    const p = stagePct();
    const current = S.progress?.question ? STAGE_OF[S.progress.question.dimension] : S.step === 'story' || S.step === 'verify' ? 'story' : null;
    $('[data-stages]').innerHTML = (['root', 'strand', 'story'] as const)
      .map(
        (s, i) => `<li class="${current === s ? 'on' : ''} ${p[s] >= 0.999 ? 'done' : ''}">
  <span class="j-stage-n">0${i + 1}</span><span class="j-stage-name">${esc(t[`at.${s}_title`])}</span>
  <span class="j-stage-pct">${Math.round(p[s] * 100)}%</span>
  <i><b style="transform:scaleX(${p[s].toFixed(3)})"></b></i></li>`,
      )
      .join('');
  }

  function chips(list: { id: string; label: string }[], sel: string[] | string, attr: string) {
    return `<div class="j-chips">${list
      .map((c) => {
        const on = Array.isArray(sel) ? sel.includes(c.id) : sel === c.id;
        return `<button type="button" class="j-chip${on ? ' on' : ''}" aria-pressed="${on}" data-${attr}="${esc(c.id)}">${esc(c.label)}</button>`;
      })
      .join('')}</div>`;
  }

  function panel(): string {
    const err = S.error ? `<div class="j-alert" role="alert">${esc(S.error)}</div>` : '';
    switch (S.step) {
      case 'hello':
        return `<span class="a-eyebrow">${esc(t['journey.fitting'])}</span>
<h1 tabindex="-1">${esc(t['journey.hello_title'])}</h1>
<p class="j-lede">${esc(t['journey.hello_body'])}</p>${err}
<label class="j-field j-field--big"><span>${esc(t['journey.name_label'])}</span><input type="text" data-field="name" maxlength="18" autocomplete="given-name" value="${esc(S.name)}" placeholder="${esc(t['journey.name_ghost'] ?? '')}"></label>
<div class="j-actions"><button class="a-btn" data-act="hello" ${S.name.trim() ? '' : 'disabled'}>${esc(t['journey.hello_cta'])} <span aria-hidden="true">↗</span></button></div>
<p class="j-mute j-small"><a href="/${o.locale}/privacy">${esc(t['journey.hello_privacy'])}</a></p>`;
      case 'choice':
        return `<span class="a-eyebrow">${esc(t['journey.fitting'])}</span>
<h2 tabindex="-1">${esc(t['journey.choice_title'].replace('{name}', S.name.trim()))}</h2>${err}
<div class="j-choice">
  <button class="j-card j-card--main" data-act="start-quiz" ${S.busy ? 'disabled' : ''}>
    <b>${esc(t['journey.choice_quiz'])} <span aria-hidden="true">↗</span></b><span>${esc(t['journey.choice_quiz_note'])}</span>
  </button>
  <div class="j-card">
    <b>${esc(t['journey.choice_ai'])}</b><span>${esc(t['journey.choice_ai_note'])}</span>
    <label class="j-check"><input type="checkbox" data-consent="a" ${S.consentA ? 'checked' : ''}><span class="j-small">${esc(t['journey.ai_consent'])}</span></label>
    <label class="j-check"><input type="checkbox" data-consent="t" ${S.consentT ? 'checked' : ''}><span class="j-small j-mute">${esc(t['journey.consent_training'])}</span></label>
    <button class="a-btn a-btn--ghost" data-act="start-ai" ${S.consentA && !S.busy ? '' : 'disabled'}>${esc(t['journey.ai_go'])}</button>
  </div>
</div>
<div class="j-qnav"><button class="j-back" data-act="to-hello"><span aria-hidden="true">${ar ? '→' : '←'}</span> ${esc(t['journey.back'] ?? 'Back')}</button></div>`;
      case 'voice': {
        const prompts = t['journey.voice_prompts'].split('|');
        if (S.busy)
          return `<h2 tabindex="-1">${esc(t['journey.voice_title'])}</h2><div class="j-wait"><span class="j-spin"></span>${esc(t['journey.listening'])}</div>`;
        if (S.heardDone)
          return `<h2 tabindex="-1">${esc(t['journey.heard'])}</h2>${
            S.understood.length
              ? `<ul class="j-heard">${S.understood.map((u) => `<li><b>${esc(o.dimLabels[u.dim])}</b> ${esc(u.note)}</li>`).join('')}</ul>`
              : `<p class="j-lede">${esc(S.micFailed ? t['journey.mic_unavailable'] : t['journey.heard_none'])}</p>`
          }<div class="j-actions"><button class="a-btn" data-act="to-photos">${esc(t['journey.continue'])} <span aria-hidden="true">↗</span></button>
${S.micFailed ? '' : `<button class="j-link" data-act="rerecord">${esc(t['journey.rerecord'])}</button>`}</div>`;
        return `<span class="a-eyebrow">01 · ${esc(t['at.root_title'])} · ${esc(t['at.strand_title'])} · ${esc(t['at.story_title'])}</span>
<h2 tabindex="-1">${esc(t['journey.voice_title'])}</h2><p class="j-lede">${esc(t['journey.voice_hint'])}</p>
<ul class="j-prompts">${prompts.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>${err}
<div class="j-recorder"><button class="j-mic${S.recording ? ' rec' : ''}" data-act="${S.recording ? 'stop' : 'record'}" aria-pressed="${S.recording}" style="--lv:${S.level.toFixed(3)}">
<span class="j-mic-ring" aria-hidden="true"></span><span class="j-mic-label">${esc(S.recording ? t['journey.stop'] : t['journey.record'])}</span></button>
<span class="j-timer">${Math.floor(S.seconds / 60)}:${String(S.seconds % 60).padStart(2, '0')} / 2:00</span></div>
<div class="j-actions j-actions--end"><button class="j-link" data-act="skip-voice">${esc(t['journey.skip'])}</button></div>`;
      }
      case 'photos': {
        const ready = o.photoSlots.filter((s) => s.required).every((s) => S.photos[s.id]);
        return `<span class="a-eyebrow">02</span><h2 tabindex="-1">${esc(t['journey.photos_title'])}</h2><p class="j-lede">${esc(t['journey.photos_hint'])}</p>${err}
<div class="j-photos">${o.photoSlots
          .map((s) => {
            const p = S.photos[s.id];
            return `<div class="j-slot${p ? ' has' : ''}"><b>${esc(s.title)}</b>${p ? `<img src="${p.url}" alt="${esc(s.title)}">` : `<span class="j-mute">${esc(s.guide)}</span>`}
${p ? `<span class="j-qc ${p.dark || p.blurry ? 'warn' : 'ok'}">${esc(p.dark ? t['journey.photo_dark'] : p.blurry ? t['journey.photo_blurry'] : t['journey.photo_ok'])}</span>` : ''}
<label class="a-btn a-btn--ghost j-file">${esc(p ? t['journey.photo_retake'] : t['journey.photo_add'])}<input type="file" accept="image/*" data-slot="${esc(s.id)}"></label></div>`;
          })
          .join('')}</div>
<div class="j-actions"><button class="a-btn" data-act="photos" ${ready ? '' : 'disabled'}>${esc(t['journey.continue'])} <span aria-hidden="true">↗</span></button><button class="j-link" data-act="skip-photos">${esc(t['journey.skip'])}</button></div>`;
      }
      case 'analyzing':
        return `<div class="j-wait j-wait--big"><span class="j-spin"></span><h2 tabindex="-1">${esc(t['journey.analyzing'])}</h2><p class="j-lede">${esc(t['journey.analyzing_note'])}</p></div>`;
      case 'questions': {
        const q = S.progress?.question;
        if (!q) return '';
        const stage = STAGE_OF[q.dimension];
        const n = (['root', 'strand', 'story'] as const).indexOf(stage) + 1;
        const chat = S.history
          .slice(-2)
          .map((h) => `<div class="j-msg j-msg--bot">${esc(h.q)}</div><div class="j-msg j-msg--me"><small>${esc(t['journey.you'] ?? '')}</small>${esc(h.a)}</div>`)
          .join('');
        return `<span class="a-eyebrow">${esc(t['journey.stage'])} 0${n} · ${esc(t[`at.${stage}_title`])}${q.is_microtest ? ` · ${esc(t['journey.q_microtest'])}` : ''}</span>
${chat ? `<div class="j-chat" aria-hidden="true">${chat}</div>` : ''}
${S.reaction ? `<p class="j-react">${esc(S.reaction)}</p>` : ''}
<h2 tabindex="-1" class="j-q">${esc(q.prompt)}</h2>${q.help ? `<p class="j-mute">${esc(q.help)}</p>` : ''}${err}
<div class="j-options${VISUALS[q.id] ? ' j-options--visual' : ''}" role="group" aria-label="${esc(q.prompt)}">${q.options
          .map((op, i) => {
            const on = S.chosen[q.id] === op.id;
            const art = VISUALS[q.id]?.[op.id];
            return `<button class="j-option${on ? ' on' : ''}" aria-pressed="${on}" data-q="${esc(q.id)}" data-o="${esc(op.id)}" ${S.busy ? 'disabled' : ''}>${
              art ? `<span class="j-opt-art" aria-hidden="true">${art}</span>` : `<span class="j-opt-n" aria-hidden="true">${String.fromCharCode(65 + i)}</span>`
            }<span class="j-opt-l">${esc(op.label)}</span></button>`;
          })
          .join('')}</div>
<div class="j-qnav">${S.history.length ? `<button class="j-back" data-act="back" ${S.busy ? 'disabled' : ''}><span aria-hidden="true">${ar ? '→' : '←'}</span> ${esc(t['journey.back'] ?? 'Back')}</button>` : '<span></span>'}
${S.progress?.canBestEstimate ? `<button class="j-link" data-act="best">${esc(t['journey.best_estimate'])}</button>` : ''}</div>`;
      }
      case 'story':
        return `<span class="a-eyebrow">${esc(t['journey.stage'])} 03 · ${esc(t['at.story_title'])}</span><h2 tabindex="-1">${esc((t['journey.story_hello'] ?? t['journey.personalize_title']).replace('{name}', S.name.trim()))}</h2>${err}
<label class="j-field"><span>${esc(t['journey.name_label'])}</span><input type="text" data-field="name" maxlength="18" autocomplete="given-name" value="${esc(S.name)}"><small>${esc(t['journey.name_hint'])}</small></label>
${o.ages?.length ? `<p class="j-label">${esc(t['journey.age_label'] ?? '')}</p>${chips(o.ages, S.age, 'age')}` : ''}
<p class="j-label">${esc(t['journey.goals_label'])}</p>${chips(o.goals, S.goals, 'goal')}
<p class="j-label">${esc(t['journey.scent_label'])}</p>${chips(o.scents, S.scent, 'scent')}
<p class="j-label">${esc(t['journey.hormones_label'])}</p>${chips(o.hormones, S.hormones, 'hormone')}<p class="j-mute j-small">${esc(t['journey.hormones_note'])}</p>
<div class="j-actions"><button class="a-btn" data-act="profile" ${S.name.trim() && S.scent && !S.busy ? '' : 'disabled'}>${esc(t['journey.continue'])} <span aria-hidden="true">↗</span></button></div>`;
      case 'verify':
        return `<span class="a-eyebrow">${esc(t['journey.ready_fill'])}</span><h2 tabindex="-1">${esc(t['journey.verify_title'])}</h2><p class="j-lede">${esc(t['journey.verify_body'])}</p>${err}
<label class="j-field"><span>${esc(t['journey.phone_label'])}</span><input type="tel" inputmode="tel" autocomplete="tel" dir="ltr" placeholder="07X XXX XXXX" data-field="phone" value="${esc(S.phone)}" ${S.sent ? 'disabled' : ''}></label>
<label class="j-check"><input type="checkbox" data-consent="m" ${S.marketing ? 'checked' : ''}><span class="j-small">${esc(t['journey.marketing_consent'])}</span></label>
${
  !S.sent
    ? `<div class="j-actions"><button class="a-btn" data-act="send" ${S.busy ? 'disabled' : ''}>${esc(t['journey.send_code'])} <span aria-hidden="true">↗</span></button></div>`
    : `${S.demo ? `<div class="j-alert j-alert--soft">${esc(t['journey.demo_code'])} <b dir="ltr">${esc(S.demo)}</b></div>` : ''}
<label class="j-field"><span>${esc(t['journey.code_label'])}</span><input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" data-field="code" value="${esc(S.code)}"></label>
<div class="j-actions"><button class="a-btn" data-act="verify" ${S.busy ? 'disabled' : ''}>${esc(t['journey.verify'])} <span aria-hidden="true">↗</span></button></div>`
}`;
    }
    return '';
  }

  function render(focus = false) {
    if (disposed) return;
    renderAside();
    $('[data-panel]').innerHTML = panel();
    if (focus) {
      ($('[data-panel] [tabindex="-1"]') as HTMLElement | null)?.focus({ preventScroll: false });
      if (window.innerWidth < 860) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
  const go = (step: Step) => {
    S.step = step;
    S.error = '';
    render(true);
  };
  const fail = (e: unknown) => {
    S.busy = false;
    S.error = e instanceof Error ? e.message : String(e);
    render();
  };

  // ── Flow ─────────────────────────────────────────────
  async function loadNext() {
    const p = await adapter.next();
    S.progress = p;
    if (p.done) await finish(false);
    else go('questions');
  }
  async function finish(best: boolean) {
    const r = await adapter.finish(best);
    S.hairId = r.hairId || S.progress?.hairId || '';
    go('story');
  }

  async function startRecording() {
    S.error = '';
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        cancelAnimationFrame(raf);
        audioCtx?.close().catch(() => undefined);
        audioCtx = null;
        submitVoice(new Blob(chunks, { type: rec?.mimeType || 'audio/webm' }));
      };
      // live level meter for the ring
      try {
        audioCtx = new AudioContext();
        const an = audioCtx.createAnalyser();
        an.fftSize = 512;
        audioCtx.createMediaStreamSource(stream).connect(an);
        const buf = new Uint8Array(an.fftSize);
        const tick = () => {
          an.getByteTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += ((v - 128) / 128) ** 2;
          S.level = Math.min(1, Math.sqrt(sum / buf.length) * 4);
          const btn = root.querySelector('.j-mic') as HTMLElement | null;
          btn?.style.setProperty('--lv', S.level.toFixed(3));
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        /* level meter is decorative */
      }
      rec.start();
      S.recording = true;
      S.seconds = 0;
      timer = setInterval(() => {
        S.seconds++;
        const el = root.querySelector('.j-timer');
        if (el) el.textContent = `${Math.floor(S.seconds / 60)}:${String(S.seconds % 60).padStart(2, '0')} / 2:00`;
        if (S.seconds >= 120) stopRecording();
      }, 1000);
      render();
    } catch {
      S.micFailed = true;
      S.heardDone = true;
      render(true);
    }
  }
  function stopRecording() {
    if (timer) clearInterval(timer);
    timer = null;
    S.recording = false;
    if (rec && rec.state !== 'inactive') rec.stop();
  }
  async function submitVoice(blob: Blob) {
    S.busy = true;
    render();
    try {
      const r = await adapter.voice(blob);
      S.understood = r.understood;
      S.progress = await adapter.next();
      S.busy = false;
      S.heardDone = true;
      render(true);
    } catch (e) {
      S.busy = false;
      S.heardDone = true;
      S.understood = [];
      S.error = '';
      render(true);
      console.error(e);
    }
  }

  const onClick = async (e: Event) => {
    const el = (e.target as HTMLElement).closest('button, [data-act]') as HTMLElement | null;
    if (!el || !root.contains(el)) return;
    const d = el.dataset;
    try {
      if (d.goal) {
        S.goals = S.goals.includes(d.goal) ? S.goals.filter((x) => x !== d.goal) : S.goals.length < 5 ? [...S.goals, d.goal] : S.goals;
        return render();
      }
      if (d.scent) {
        S.scent = d.scent;
        return render();
      }
      if (d.age) {
        S.age = S.age === d.age ? '' : d.age;
        return render();
      }
      if (d.hormone) {
        S.hormones = S.hormones.includes(d.hormone) ? S.hormones.filter((x) => x !== d.hormone) : [...S.hormones, d.hormone];
        return render();
      }
      if (d.q && d.o) {
        const asked = S.progress?.question;
        const before = asked ? STAGE_OF[asked.dimension] : '';
        if (asked) S.history.push({ q: asked.prompt, a: asked.options.find((x) => x.id === d.o)?.label ?? '' });
        S.chosen[d.q] = d.o;
        S.busy = true;
        render();
        S.progress = await adapter.answer(d.q, d.o);
        const nextQ = S.progress.question;
        const after = nextQ ? STAGE_OF[nextQ.dimension] : before;
        const pool = (t['journey.reactions'] ?? '').split('|').filter(Boolean);
        S.reaction =
          after !== before && after === 'strand'
            ? t['journey.to_strand'] ?? ''
            : after !== before && after === 'story'
              ? t['journey.to_story'] ?? ''
              : pool.length
                ? pool[(S.history.length * 7 + 3) % pool.length].replace('{name}', S.name.trim() || '')
                : '';
        S.busy = false;
        if (S.progress.done) await finish(false);
        else render(true);
        return;
      }
      switch (d.act) {
        case 'back': {
          if (!S.history.length) return;
          S.busy = true;
          render();
          const r = await adapter.undo();
          S.busy = false;
          S.history.pop();
          S.reaction = '';
          S.progress = r;
          if (r.previous) S.chosen[r.previous.questionId] = r.previous.optionId;
          render(true);
          break;
        }
        case 'to-hello':
          go('hello');
          break;
        case 'hello':
          if (!S.name.trim()) return;
          go('choice');
          break;
        case 'start-ai':
        case 'start-quiz':
          S.busy = true;
          render();
          await adapter.start(d.act === 'start-ai' ? 'ai' : 'quiz', S.consentT);
          S.busy = false;
          S.progress = await adapter.next();
          if (d.act === 'start-ai') go('voice');
          else await loadNext();
          break;
        case 'record':
          await startRecording();
          break;
        case 'stop':
          stopRecording();
          break;
        case 'rerecord':
          S.heardDone = false;
          S.understood = [];
          render(true);
          break;
        case 'skip-voice':
        case 'to-photos':
          go('photos');
          break;
        case 'photos':
          go('analyzing');
          {
            const files: Record<string, Blob> = {};
            for (const [k, p] of Object.entries(S.photos)) files[k] = p.blob;
            const r = await adapter.photos(files);
            S.understood = [...S.understood, ...r.understood];
          }
          await loadNext();
          break;
        case 'skip-photos':
          go('analyzing');
          await loadNext();
          break;
        case 'best':
          await finish(true);
          break;
        case 'profile': {
          S.busy = true;
          render();
          const r = await adapter.profile({ name: S.name.trim(), age: S.age || undefined, goals: S.goals, scent: S.scent, hormones: S.hormones });
          S.busy = false;
          if (r.verified && r.redirect) window.location.href = r.redirect;
          else go('verify');
          break;
        }
        case 'send': {
          if (S.phone.replace(/\D/g, '').length < 8) {
            S.error = ar ? 'دخّلي رقم موبايل صحيح.' : 'Please enter a valid mobile number.';
            return render();
          }
          S.busy = true;
          render();
          const r = await adapter.sendCode(S.phone);
          S.busy = false;
          if (r.skip) {
            const v = await adapter.verify(S.phone, '000000', S.marketing);
            window.location.href = v.redirect;
            return;
          }
          S.sent = true;
          S.demo = r.demoCode ?? '';
          render(true);
          break;
        }
        case 'verify': {
          S.busy = true;
          render();
          const v = await adapter.verify(S.phone, S.code, S.marketing);
          window.location.href = v.redirect;
          break;
        }
      }
    } catch (err) {
      fail(err);
    }
  };

  const onInput = (e: Event) => {
    const el = e.target as HTMLInputElement;
    const f = el.dataset.field;
    if (f === 'name') {
      S.name = el.value;
      renderAside();
      const b = root.querySelector('[data-act="profile"]') as HTMLButtonElement | null;
      if (b) b.disabled = !(S.name.trim() && S.scent);
      const h = root.querySelector('[data-act="hello"]') as HTMLButtonElement | null;
      if (h) h.disabled = !S.name.trim();
    } else if (f === 'phone') S.phone = el.value;
    else if (f === 'code') S.code = el.value.replace(/\D/g, '');
  };
  const onChange = async (e: Event) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.consent === 'a') {
      S.consentA = el.checked;
      render();
    } else if (el.dataset.consent === 't') S.consentT = el.checked;
    else if (el.dataset.consent === 'm') S.marketing = el.checked;
    else if (el.dataset.slot && el.files?.[0]) {
      try {
        S.photos[el.dataset.slot] = await prepareImage(el.files[0]);
      } catch {
        S.error = ar ? 'ما قدرنا نفتح الصورة. جرّبي صورة ثانية.' : 'We could not open that photo. Please try another one.';
      }
      render();
    }
  };

  const onKey = (e: KeyboardEvent) => {
    const el = e.target as HTMLInputElement;
    if (e.key === 'Enter' && el.dataset?.field === 'name' && S.step === 'hello' && S.name.trim()) {
      e.preventDefault();
      go('choice');
    }
  };
  root.addEventListener('keydown', onKey);
  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  render();

  return () => {
    disposed = true;
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKey);
    root.removeEventListener('input', onInput);
    root.removeEventListener('change', onChange);
    if (timer) clearInterval(timer);
    cancelAnimationFrame(raf);
    rec?.stream.getTracks().forEach((tr) => tr.stop());
  };
}

export { DIMS as JOURNEY_DIMS };
