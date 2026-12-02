'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Dim = 'scalp' | 'hijab' | 'texture' | 'thickness' | 'porosity' | 'damage';
type Step = 'consent' | 'voice' | 'photos' | 'analyzing' | 'questions' | 'personalize' | 'verify';

interface PhotoSlot {
  id: string;
  required: boolean;
  title: string;
  guide: string;
}
interface Choice {
  id: string;
  label: string;
}
interface PublicQuestion {
  id: string;
  dimension: Dim;
  prompt: string;
  help: string | null;
  is_microtest: boolean;
  options: { id: string; label: string }[];
}
interface Progress {
  done: boolean;
  question: PublicQuestion | null;
  confidence: Record<Dim, number>;
  answered: number;
  canBestEstimate: boolean;
}

export interface JourneyProps {
  locale: 'en' | 'ar';
  t: Record<string, string>;
  photoSlots: PhotoSlot[];
  dimLabels: Record<Dim, string>;
  threshold: number;
  ages: Choice[];
  goals: Choice[];
  scents: Choice[];
  hormones: Choice[];
}

const DIMS: Dim[] = ['scalp', 'hijab', 'texture', 'thickness', 'porosity', 'damage'];
const MAX_SECONDS = 120;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Something went wrong');
  return data as T;
}

// Resize to max 1280px JPEG and estimate brightness/blur, all in the browser.
async function prepareImage(file: File): Promise<{ blob: Blob; url: string; dark: boolean; blurry: boolean }> {
  const src = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
  const scale = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  URL.revokeObjectURL(src);

  // Quality check on a small grayscale copy: mean brightness + variance of the Laplacian.
  const sw = 256;
  const sh = Math.max(1, Math.round((h / w) * sw));
  const small = document.createElement('canvas');
  small.width = sw;
  small.height = sh;
  const sctx = small.getContext('2d')!;
  sctx.drawImage(canvas, 0, 0, sw, sh);
  const px = sctx.getImageData(0, 0, sw, sh).data;
  const gray = new Float32Array(sw * sh);
  let sum = 0;
  for (let i = 0; i < sw * sh; i++) {
    const g = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
    gray[i] = g;
    sum += g;
  }
  const mean = sum / (sw * sh);
  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < sh - 1; y++) {
    for (let x = 1; x < sw - 1; x++) {
      const i = y * sw + x;
      const lap = gray[i - 1] + gray[i + 1] + gray[i - sw] + gray[i + sw] - 4 * gray[i];
      lapSum += lap;
      lapSq += lap * lap;
      n++;
    }
  }
  const variance = lapSq / n - (lapSum / n) ** 2;
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.86));
  return { blob, url: URL.createObjectURL(blob), dark: mean < 60, blurry: variance < 60 };
}

export default function Journey(props: JourneyProps) {
  const { t, locale } = props;
  const [step, setStep] = useState<Step>('consent');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [understood, setUnderstood] = useState<{ dim: Dim; note: string }[]>([]);

  // consent
  const [consentA, setConsentA] = useState(false);
  const [consentT, setConsentT] = useState(false);

  // voice
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [note, setNote] = useState('');
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // photos
  const [photos, setPhotos] = useState<Record<string, { blob: Blob; url: string; dark: boolean; blurry: boolean }>>({});

  // questions
  const [progress, setProgress] = useState<Progress | null>(null);

  // personalise
  const [name, setName] = useState('');
  const [age, setAge] = useState<string>('');
  const [goals, setGoals] = useState<string[]>([]);
  const [scent, setScent] = useState<string>('');
  const [hormones, setHormones] = useState<string[]>([]);

  // verify
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [marketing, setMarketing] = useState(true);

  const ar = locale === 'ar';
  const steps: Step[] = ['voice', 'photos', 'questions', 'personalize', 'verify'];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
      recRef.current?.stream.getTracks().forEach((tr) => tr.stop());
    },
    [],
  );

  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  async function start(path: 'ai' | 'quiz') {
    setError(null);
    setBusy(true);
    try {
      const params = new URLSearchParams(window.location.search);
      const utm: Record<string, string> = {};
      params.forEach((v, k) => {
        if (k.startsWith('utm_') || k === 'ref') utm[k] = v.slice(0, 200);
      });
      const r = await api<{ id: string }>('/api/hair-id/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ locale, path, consentAnalysis: consentA, consentTraining: consentT, utm }),
      });
      setSessionId(r.id);
      if (path === 'ai') setStep('voice');
      else await loadNext(r.id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  // ── Voice ──────────────────────────────
  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        setAudio(blob);
        setAudioUrl(URL.createObjectURL(blob));
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
      setSeconds(0);
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) stopRecording();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError(t['journey.mic_denied']);
      setTyping(true);
    }
  }

  function stopRecording() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
    setRecording(false);
  }

  async function submitVoice() {
    if (!sessionId) return;
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      if (audio) fd.append('audio', audio, 'voice');
      if (note.trim()) fd.append('note', note.trim());
      const r = await api<{ understood: { dim: Dim; note: string }[]; needsTyping?: boolean }>(`/api/hair-id/${sessionId}/voice`, {
        method: 'POST',
        body: fd,
      });
      if (r.needsTyping && !note.trim()) {
        // Speech-to-text is not configured: keep the recording, ask for a few typed lines.
        setTyping(true);
        setAudio(null);
        setError(ar ? 'سجّلنا صوتك. اكتبيلنا كمان كم سطر عن شعرك لو سمحتِ.' : 'We saved your recording. Please also type a few lines about your hair.');
        return;
      }
      setUnderstood(r.understood ?? []);
      setStep('photos');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  // ── Photos ─────────────────────────────
  async function onPhoto(slot: string, file: File | undefined) {
    if (!file) return;
    try {
      const p = await prepareImage(file);
      setPhotos((prev) => ({ ...prev, [slot]: p }));
    } catch {
      setError(ar ? 'ما قدرنا نفتح الصورة. جرّبي صورة ثانية.' : 'We could not open that photo. Please try another one.');
    }
  }

  const requiredDone = props.photoSlots.filter((s) => s.required).every((s) => photos[s.id]);

  async function submitPhotos() {
    if (!sessionId) return;
    setError(null);
    setStep('analyzing');
    try {
      const fd = new FormData();
      for (const [slot, p] of Object.entries(photos)) fd.append(slot, p.blob, `${slot}.jpg`);
      const r = await api<{ understood: { dim: Dim; note: string }[]; issues: string[] }>(`/api/hair-id/${sessionId}/photos`, {
        method: 'POST',
        body: fd,
      });
      setUnderstood((prev) => [...prev, ...(r.understood ?? [])]);
      await loadNext(sessionId);
    } catch (e) {
      fail(e);
      setStep('photos');
    }
  }

  // ── Questions ──────────────────────────
  const loadNext = useCallback(async (id: string) => {
    const p = await api<Progress>(`/api/hair-id/${id}/next`);
    setProgress(p);
    if (p.done) await finish(id, false);
    else setStep('questions');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function answer(optionId: string) {
    if (!sessionId || !progress?.question) return;
    setBusy(true);
    setError(null);
    try {
      const p = await api<Progress>(`/api/hair-id/${sessionId}/answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionId: progress.question.id, optionId }),
      });
      setProgress(p);
      if (p.done) await finish(sessionId, false);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function finish(id: string, bestEstimate: boolean) {
    await api(`/api/hair-id/${id}/finish`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ bestEstimate }),
    });
    setStep('personalize');
  }

  // ── Personalise ────────────────────────
  async function submitProfile() {
    if (!sessionId) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ verified: boolean }>(`/api/hair-id/${sessionId}/profile`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, age: age || undefined, goals, scent, hormones }),
      });
      if (r.verified) window.location.href = `/${locale}/result/${sessionId}`;
      else setStep('verify');
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  // ── Verify ─────────────────────────────
  async function sendCode() {
    if (!sessionId) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ skip?: boolean; demoCode?: string }>(`/api/hair-id/${sessionId}/otp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'send', phone }),
      });
      if (r.skip) return await verifyCode('000000');
      setDemoCode(r.demoCode ?? null);
      setCodeSent(true);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode(c = code) {
    if (!sessionId) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ redirect: string }>(`/api/hair-id/${sessionId}/otp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'verify', phone, code: c, marketing }),
      });
      window.location.href = r.redirect;
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }

  const toggle = (list: string[], id: string, max: number) =>
    list.includes(id) ? list.filter((x) => x !== id) : list.length >= max ? list : [...list, id];

  const stepIndex = steps.indexOf(step === 'analyzing' ? 'photos' : step);

  return (
    <div className="journey">
      <div className="container panel">
        {step !== 'consent' && (
          <div className="progress-dots" aria-hidden>
            {steps.map((s, i) => (
              <span key={s} className={i <= stepIndex ? 'on' : ''} />
            ))}
          </div>
        )}

        {error && (
          <div className="alert err" role="alert">
            {error}
          </div>
        )}

        {step === 'consent' && (
          <section>
            <span className="eyebrow">Hair ID</span>
            <h1>{t['journey.title']}</h1>
            <p className="muted">{t['journey.intro']}</p>
            <label className="check">
              <input type="checkbox" checked={consentA} onChange={(e) => setConsentA(e.target.checked)} />
              <span>{t['journey.consent_analysis']}</span>
            </label>
            <label className="check">
              <input type="checkbox" checked={consentT} onChange={(e) => setConsentT(e.target.checked)} />
              <span className="muted">{t['journey.consent_training']}</span>
            </label>
            <div style={{ display: 'grid', gap: 12, marginTop: 24 }}>
              <button className="btn block" disabled={!consentA || busy} onClick={() => start('ai')}>
                {t['journey.start_ai']}
              </button>
              <button className="btn ghost block" disabled={!consentA || busy} onClick={() => start('quiz')}>
                {t['journey.start_quiz']}
              </button>
            </div>
          </section>
        )}

        {step === 'voice' && (
          <section>
            <h1 style={{ fontSize: '2.2rem' }}>{t['journey.voice_title']}</h1>
            <p className="muted">{t['journey.voice_hint']}</p>
            <ul className="prompts">
              {t['journey.voice_prompts'].split('|').map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>

            {!typing && (
              <div className="card recorder">
                {!audio ? (
                  <>
                    <button
                      className={`mic ${recording ? 'rec' : ''}`}
                      onClick={recording ? stopRecording : startRecording}
                      aria-pressed={recording}
                    >
                      {recording ? t['journey.stop'] : t['journey.record']}
                    </button>
                    <span className="timer">
                      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')} / 2:00
                    </span>
                  </>
                ) : (
                  <>
                    {audioUrl && <audio controls src={audioUrl} style={{ width: '100%' }} />}
                    <button
                      className="linkbtn"
                      onClick={() => {
                        setAudio(null);
                        setAudioUrl(null);
                      }}
                    >
                      {t['journey.rerecord']}
                    </button>
                  </>
                )}
              </div>
            )}

            {typing && (
              <label className="field">
                <span className="sr-only">{t['journey.type_placeholder']}</span>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={t['journey.type_placeholder']}
                  maxLength={3000}
                />
              </label>
            )}

            <div style={{ display: 'grid', gap: 10, marginTop: 20 }}>
              <button className="btn block" disabled={busy || recording || (!audio && !note.trim())} onClick={submitVoice}>
                {busy ? '…' : t['journey.continue']}
              </button>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                {!typing ? (
                  <button className="linkbtn" onClick={() => setTyping(true)}>
                    {t['journey.type_instead']}
                  </button>
                ) : (
                  <span />
                )}
                <button className="linkbtn" onClick={() => setStep('photos')}>
                  {t['journey.skip']}
                </button>
              </div>
            </div>
          </section>
        )}

        {step === 'photos' && (
          <section>
            <h1 style={{ fontSize: '2.2rem' }}>{t['journey.photos_title']}</h1>
            <p className="muted">{t['journey.photos_hint']}</p>
            {understood.length > 0 && (
              <div className="alert ok">
                {understood.map((u, i) => (
                  <div key={i}>
                    <strong>{props.dimLabels[u.dim]}:</strong> {u.note}
                  </div>
                ))}
              </div>
            )}
            <div className="photo-grid">
              {props.photoSlots.map((slot) => {
                const p = photos[slot.id];
                return (
                  <div className="photo-slot" key={slot.id}>
                    <span className="title">{slot.title}</span>
                    {p ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.url} alt={slot.title} />
                    ) : (
                      <span className="guide">{slot.guide}</span>
                    )}
                    {p && (
                      <span className={`qc ${p.dark || p.blurry ? 'warn' : 'ok'}`}>
                        {p.dark ? t['journey.photo_dark'] : p.blurry ? t['journey.photo_blurry'] : t['journey.photo_ok']}
                      </span>
                    )}
                    <label className="btn ghost small" style={{ cursor: 'pointer' }}>
                      {p ? t['journey.photo_retake'] : t['journey.photo_add']}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => onPhoto(slot.id, e.target.files?.[0])}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'grid', gap: 10, marginTop: 22 }}>
              <button className="btn block" disabled={!requiredDone} onClick={submitPhotos}>
                {t['journey.continue']}
              </button>
              <button className="linkbtn" onClick={() => sessionId && loadNext(sessionId).catch(fail)}>
                {t['journey.skip']}
              </button>
            </div>
          </section>
        )}

        {step === 'analyzing' && (
          <section className="center" style={{ paddingTop: 60 }}>
            <div className="spinner" />
            <h2>{t['journey.analyzing']}</h2>
            <p className="muted">{t['journey.analyzing_note']}</p>
          </section>
        )}

        {step === 'questions' && progress?.question && (
          <section>
            <span className="eyebrow">{t['journey.q_title']}</span>
            <div className="meters" aria-label={t['journey.confidence']}>
              {DIMS.map((d) => {
                const v = progress.confidence[d] ?? 0;
                return (
                  <div className="meter" key={d}>
                    <span>{props.dimLabels[d]}</span>
                    <div className="track">
                      <div className={`fill ${v >= props.threshold ? 'done' : ''}`} style={{ width: `${Math.round(v * 100)}%` }} />
                    </div>
                    <span>{Math.round(v * 100)}%</span>
                  </div>
                );
              })}
            </div>
            <div className="card" style={{ marginTop: 22 }}>
              {progress.question.is_microtest && <span className="tag">{t['journey.q_microtest']}</span>}
              <h2 style={{ fontSize: '1.6rem', marginTop: 10 }}>{progress.question.prompt}</h2>
              {progress.question.help && <p className="muted small">{progress.question.help}</p>}
              <div className="options" role="list">
                {progress.question.options.map((o) => (
                  <button key={o.id} className="option" disabled={busy} onClick={() => answer(o.id)} role="listitem">
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            {progress.canBestEstimate && (
              <div className="center" style={{ marginTop: 18 }}>
                <button className="linkbtn" disabled={busy} onClick={() => sessionId && finish(sessionId, true).catch(fail)}>
                  {t['journey.best_estimate']}
                </button>
              </div>
            )}
          </section>
        )}

        {step === 'personalize' && (
          <section>
            <h1 style={{ fontSize: '2.2rem' }}>{t['journey.personalize_title']}</h1>
            <label className="field">
              <span>{t['journey.name_label']}</span>
              <input type="text" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />
            </label>
            <div className="field">
              <span className="muted small">{t['journey.age_label']}</span>
              <div className="chips" style={{ marginTop: 8 }}>
                {props.ages.map((c) => (
                  <button key={c.id} className={`chip ${age === c.id ? 'sel' : ''}`} onClick={() => setAge(c.id)} type="button">
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field" style={{ marginTop: 20 }}>
              <span className="muted small">{t['journey.goals_label']}</span>
              <div className="chips" style={{ marginTop: 8 }}>
                {props.goals.map((c) => (
                  <button
                    key={c.id}
                    className={`chip ${goals.includes(c.id) ? 'sel' : ''}`}
                    onClick={() => setGoals((g) => toggle(g, c.id, 5))}
                    type="button"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field" style={{ marginTop: 20 }}>
              <span className="muted small">{t['journey.scent_label']}</span>
              <div className="chips" style={{ marginTop: 8 }}>
                {props.scents.map((c) => (
                  <button key={c.id} className={`chip ${scent === c.id ? 'sel' : ''}`} onClick={() => setScent(c.id)} type="button">
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field" style={{ marginTop: 20 }}>
              <span className="muted small">{t['journey.hormones_label']}</span>
              <div className="chips" style={{ marginTop: 8 }}>
                {props.hormones.map((c) => (
                  <button
                    key={c.id}
                    className={`chip ${hormones.includes(c.id) ? 'sel' : ''}`}
                    onClick={() => setHormones((h) => toggle(h, c.id, 6))}
                    type="button"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <p className="muted small" style={{ marginTop: 6 }}>
                {t['journey.hormones_note']}
              </p>
            </div>
            <button className="btn block" style={{ marginTop: 24 }} disabled={busy || !name.trim() || !scent} onClick={submitProfile}>
              {t['journey.continue']}
            </button>
          </section>
        )}

        {step === 'verify' && (
          <section>
            <h1 style={{ fontSize: '2.2rem' }}>{t['journey.verify_title']}</h1>
            <p className="muted">{t['journey.verify_body']}</p>
            <label className="field">
              <span>{t['journey.phone_label']}</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="07X XXX XXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                dir="ltr"
                disabled={codeSent}
              />
            </label>
            <label className="check">
              <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
              <span className="small">{t['journey.marketing_consent']}</span>
            </label>
            {!codeSent ? (
              <button className="btn block" disabled={busy || phone.replace(/\D/g, '').length < 8} onClick={sendCode}>
                {t['journey.send_code']}
              </button>
            ) : (
              <>
                {demoCode && (
                  <div className="alert">
                    {t['journey.demo_code']} <strong dir="ltr">{demoCode}</strong>
                  </div>
                )}
                <label className="field">
                  <span>{t['journey.code_label']}</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    dir="ltr"
                  />
                </label>
                <button className="btn block" disabled={busy || code.length !== 6} onClick={() => verifyCode()}>
                  {t['journey.verify']}
                </button>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
