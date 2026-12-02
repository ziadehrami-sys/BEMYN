import 'server-only';
import type { Evidence } from '../engine/types';

// Perfect Corp / YouCam AI Hair Type Detection.
// Flow: POST /s2s/v2.0/file (get presigned URLs) → PUT bytes → POST task with
// src_file_ids [front, right, left] → poll GET task until success/error.

const BASE = 'https://yce-api-01.makeupar.com';

export function perfectCorpEnabled(): boolean {
  return !!process.env.PERFECTCORP_API_KEY;
}

function auth() {
  return { authorization: `Bearer ${process.env.PERFECTCORP_API_KEY}` };
}

async function uploadOne(bytes: Buffer, mime: string, name: string): Promise<string> {
  const res = await fetch(`${BASE}/s2s/v2.0/file`, {
    method: 'POST',
    headers: { ...auth(), 'content-type': 'application/json' },
    body: JSON.stringify({ files: [{ content_type: mime, file_name: name, file_size: bytes.length }] }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`PerfectCorp file ${res.status}`);
  const data = (await res.json()) as {
    data?: { files?: { file_id: string; requests?: { url: string; method?: string; headers?: Record<string, string | number> }[] }[] };
  };
  const f = data.data?.files?.[0];
  const req = f?.requests?.[0];
  if (!f?.file_id || !req?.url) throw new Error('PerfectCorp file: no upload URL');
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(req.headers ?? {})) headers[k] = String(v);
  const put = await fetch(req.url, {
    method: req.method || 'PUT',
    headers,
    body: new Uint8Array(bytes),
    signal: AbortSignal.timeout(30_000),
  });
  if (!put.ok) throw new Error(`PerfectCorp upload ${put.status}`);
  return f.file_id;
}

const TEXTURE_BY_MAPPING: Record<string, Record<string, number>> = {
  '1 to 2a': { S: 0.75, W: 0.23, C: 0.02 },
  '2a to 2b': { S: 0.15, W: 0.8, C: 0.05 },
  '2b to 2c': { S: 0.05, W: 0.85, C: 0.1 },
  '2c to 3a': { S: 0.03, W: 0.47, C: 0.5 },
  '3a to 3b': { S: 0.02, W: 0.13, C: 0.85 },
  '3b to 3c': { S: 0.02, W: 0.05, C: 0.93 },
  '3c to 4a': { S: 0.02, W: 0.03, C: 0.95 },
  '4a to 4b': { S: 0.02, W: 0.03, C: 0.95 },
  '4b to 4c': { S: 0.02, W: 0.03, C: 0.95 },
};

/** photos must be [front, right, left]. Returns texture evidence or null. */
export async function perfectCorpTexture(
  photos: { bytes: Buffer; mime: string }[],
): Promise<{ evidence: Evidence; raw: unknown } | null> {
  if (!perfectCorpEnabled() || photos.length < 3) return null;
  const ids = await Promise.all(photos.slice(0, 3).map((p, i) => uploadOne(p.bytes, p.mime, `hair_${i}.jpg`)));
  const task = await fetch(`${BASE}/s2s/v2.0/task/hair-type-detection`, {
    method: 'POST',
    headers: { ...auth(), 'content-type': 'application/json' },
    body: JSON.stringify({ src_file_ids: ids }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!task.ok) throw new Error(`PerfectCorp task ${task.status}`);
  const taskId = ((await task.json()) as { data?: { task_id?: string } }).data?.task_id;
  if (!taskId) throw new Error('PerfectCorp: no task_id');

  const deadline = Date.now() + 40_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500));
    const poll = await fetch(`${BASE}/s2s/v2.0/task/hair-type-detection/${encodeURIComponent(taskId)}`, {
      headers: auth(),
      signal: AbortSignal.timeout(15_000),
    });
    if (!poll.ok) continue;
    const body = (await poll.json()) as {
      data?: { task_status?: string; error_message?: string; results?: { hair_type?: { mapping?: string; term?: string } } };
    };
    const status = body.data?.task_status;
    if (status === 'error') throw new Error(`PerfectCorp: ${body.data?.error_message ?? 'error'}`);
    if (status === 'success') {
      const ht = body.data?.results?.hair_type;
      const lik = ht?.mapping ? TEXTURE_BY_MAPPING[ht.mapping] : undefined;
      if (!lik) return null;
      return {
        raw: ht,
        evidence: {
          id: 'perfectcorp:texture',
          dim: 'texture',
          source: 'perfectcorp',
          likelihood: lik,
          reliability: 0.9,
          note_en: `Hair-type model read your curl pattern as ${ht?.term ?? ht?.mapping} (type ${ht?.mapping})`,
          note_ar: `نموذج تحليل الشعر قرأ نمط التموّج: ${ht?.term ?? ht?.mapping} (نوع ${ht?.mapping})`,
          createdAt: new Date().toISOString(),
        },
      };
    }
  }
  throw new Error('PerfectCorp: timed out');
}
