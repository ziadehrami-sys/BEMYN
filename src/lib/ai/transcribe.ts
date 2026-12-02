import 'server-only';

export function transcriptionEnabled(): boolean {
  return !!process.env.OPENAI_API_KEY;
}

/** Speech-to-text. Arabic dialects and English, mixed in one note, are fine. */
export async function transcribe(audio: Buffer, mime: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY not set');
  const ext = mime.includes('mp4') || mime.includes('m4a') ? 'm4a' : mime.includes('ogg') ? 'ogg' : mime.includes('wav') ? 'wav' : 'webm';
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(audio)], { type: mime }), `voice.${ext}`);
  form.append('model', process.env.OPENAI_TRANSCRIBE_MODEL || 'whisper-1');
  // Hair vocabulary as it is actually said in Jordan, Iraq and the Gulf.
  form.append(
    'prompt',
    'شعر، فروة، قشرة، دهني، ناشف، كيرلي، ويفي، سترايت، سشوار، مكواة، كيراتين، صبغة، سحب لون، بالياج، حجاب، تقصّف، نفشة. scalp, frizz, curly, wavy, keratin, bleach, hijab.',
  );
  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`Transcription ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { text?: string };
  return (data.text ?? '').trim();
}
