// Journey adapter for the live site: every step goes to the bemyn API.
import type { JourneyAdapter, Progress, Understood } from './journey-app';

/** An error the journey can explain in her language: 'lost' (fitting not found) or 'network'. */
export class JourneyError extends Error {
  constructor(
    public kind: 'lost' | 'network' | 'server',
    message: string,
  ) {
    super(message);
  }
}

/**
 * Calls the API. A server that is waking up can drop a request or answer with an empty page;
 * safe calls (`retry`) are tried once more before she sees anything.
 */
async function call<T>(url: string, init?: RequestInit, retry = false): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let res: Response | null = null;
    try {
      res = await fetch(url, { ...init, credentials: 'same-origin' });
    } catch {
      res = null;
    }
    const data = res ? await res.json().catch(() => null) : null;
    if (res?.ok && data) return data as T;
    const transient = !res || res.status >= 500 || (res.ok && !data);
    if (transient && retry && attempt === 0) {
      await new Promise((r) => setTimeout(r, 1200));
      continue;
    }
    if (res?.status === 404) throw new JourneyError('lost', (data as { error?: string } | null)?.error || 'Session not found');
    if (transient) throw new JourneyError('network', 'Network error');
    throw new JourneyError('server', (data as { error?: string } | null)?.error || 'Something went wrong');
  }
}
const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export function apiAdapter(locale: 'en' | 'ar'): JourneyAdapter {
  let id = '';
  return {
    async start(path, consentTraining, name) {
      const utm: Record<string, string> = {};
      new URLSearchParams(window.location.search).forEach((v, k) => {
        if (k.startsWith('utm_') || k === 'ref') utm[k] = v.slice(0, 200);
      });
      const r = await call<{ id: string }>('/api/hair-id/session', post({ locale, path, consentAnalysis: true, consentTraining, utm, name: name?.trim().slice(0, 18) || undefined }));
      id = r.id;
    },
    async voice(audio) {
      const fd = new FormData();
      fd.append('audio', audio, 'voice');
      const r = await call<{ understood?: Understood[]; needsTyping?: boolean }>(`/api/hair-id/${id}/voice`, { method: 'POST', body: fd });
      return { understood: r.understood ?? [], needsTyping: !!r.needsTyping };
    },
    async photos(files) {
      const fd = new FormData();
      for (const [slot, blob] of Object.entries(files)) fd.append(slot, blob, `${slot}.jpg`);
      if (![...fd.keys()].length) return { understood: [] };
      const r = await call<{ understood?: Understood[] }>(`/api/hair-id/${id}/photos`, { method: 'POST', body: fd });
      return { understood: r.understood ?? [] };
    },
    next: () => call<Progress>(`/api/hair-id/${id}/next?locale=${locale}`, undefined, true),
    // Recording the same answer twice is harmless (it replaces itself), so it may be retried.
    answer: (questionId, optionId) => call<Progress>(`/api/hair-id/${id}/answer`, post({ questionId, optionId }), true),
    async note(text) {
      const fd = new FormData();
      fd.append('note', text);
      const r = await call<{ understood?: Understood[] }>(`/api/hair-id/${id}/voice`, { method: 'POST', body: fd });
      return { understood: r.understood ?? [] };
    },
    async resume() {
      const r = await call<{ resume: { id: string; name: string | null; answered: number } | null }>('/api/hair-id/session', undefined, true).catch(() => ({ resume: null }));
      return r.resume;
    },
    use(existing) {
      id = existing;
    },
    refine: () => call<{ nothing?: boolean; name?: string | null; progress: Progress }>(`/api/hair-id/${id}/refine`, { method: 'POST' }),
    undo: () => call<Progress & { previous: { questionId: string; optionId: string } | null }>(`/api/hair-id/${id}/undo`, post({})),
    finish: (bestEstimate) => call<{ hairId?: string }>(`/api/hair-id/${id}/finish`, post({ bestEstimate })),
    async profile(p) {
      const r = await call<{ verified: boolean }>(`/api/hair-id/${id}/profile`, post(p));
      return { verified: r.verified, redirect: `/${locale}/result/${id}` };
    },
    sendCode: (phone) => call<{ skip?: boolean; demoCode?: string }>(`/api/hair-id/${id}/otp`, post({ action: 'send', phone })),
    verify: (phone, code, marketing) => call<{ redirect: string }>(`/api/hair-id/${id}/otp`, post({ action: 'verify', phone, code, marketing })),
  };
}
