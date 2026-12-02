import 'server-only';

// Simple in-memory sliding window. Good for a single Replit instance; swap for
// Redis/Upstash if the site is scaled to several instances.
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) {
    hits.set(key, arr);
    return false;
  }
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 50_000) hits.clear();
  return true;
}
