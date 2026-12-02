import { q } from '@/lib/db';

// Deletes customer media past its retention date and stale OTP codes.
// Schedule daily (e.g. Replit Scheduled Deployment or any cron) with:
//   curl -H "Authorization: Bearer $CRON_SECRET" https://<site>/api/cron/retention
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Forbidden', { status: 403 });
  const media = await q<{ id: string }>(`DELETE FROM media WHERE delete_after IS NOT NULL AND delete_after < now() RETURNING id`);
  const otps = await q<{ id: string }>(`DELETE FROM otp_codes WHERE created_at < now() - interval '7 days' RETURNING id`);
  await q(
    `INSERT INTO audit_log (action, entity, meta) VALUES ('retention.run', 'media', $1)`,
    [JSON.stringify({ media_deleted: media.length, otp_deleted: otps.length })],
  );
  return Response.json({ media_deleted: media.length, otp_deleted: otps.length });
}
