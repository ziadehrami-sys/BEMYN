// Journey adapter for the live site: every step goes to the bemyn API.
import type { JourneyAdapter, Progress, Understood } from './journey-app';

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Something went wrong');
  return data as T;
}
const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export function apiAdapter(locale: 'en' | 'ar'): JourneyAdapter {
  let id = '';
  return {
    async start(path, consentTraining) {
      const utm: Record<string, string> = {};
      new URLSearchParams(window.location.search).forEach((v, k) => {
        if (k.startsWith('utm_') || k === 'ref') utm[k] = v.slice(0, 200);
      });
      const r = await call<{ id: string }>('/api/hair-id/session', post({ locale, path, consentAnalysis: true, consentTraining, utm }));
      id = r.id;
    },
    async voice(audio) {
      const fd = new FormData();
      fd.append('audio', audio, 'voice');
      const r = await call<{ understood?: Understood[] }>(`/api/hair-id/${id}/voice`, { method: 'POST', body: fd });
      return { understood: r.understood ?? [] };
    },
    async photos(files) {
      const fd = new FormData();
      for (const [slot, blob] of Object.entries(files)) fd.append(slot, blob, `${slot}.jpg`);
      if (![...fd.keys()].length) return { understood: [] };
      const r = await call<{ understood?: Understood[] }>(`/api/hair-id/${id}/photos`, { method: 'POST', body: fd });
      return { understood: r.understood ?? [] };
    },
    next: () => call<Progress>(`/api/hair-id/${id}/next`),
    answer: (questionId, optionId) => call<Progress>(`/api/hair-id/${id}/answer`, post({ questionId, optionId })),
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
