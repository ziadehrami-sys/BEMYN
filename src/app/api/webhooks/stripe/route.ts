import { createHmac, timingSafeEqual } from 'node:crypto';
import { q } from '@/lib/db';

// Marks Stripe orders as paid. Configure the endpoint in Stripe for
// checkout.session.completed and set STRIPE_WEBHOOK_SECRET.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response('Not configured', { status: 404 });
  const payload = await req.text();
  const sig = req.headers.get('stripe-signature') ?? '';
  const parts = Object.fromEntries(sig.split(',').map((kv) => kv.split('=') as [string, string]));
  const t = parts.t;
  const v1 = parts.v1;
  if (!t || !v1 || Math.abs(Date.now() / 1000 - Number(t)) > 300) return new Response('Bad signature', { status: 400 });
  const expected = createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex');
  if (expected.length !== v1.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(v1))) {
    return new Response('Bad signature', { status: 400 });
  }
  const event = JSON.parse(payload) as { type: string; data: { object: { client_reference_id?: string; payment_status?: string } } };
  if (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid') {
    const orderId = event.data.object.client_reference_id;
    if (orderId) await q(`UPDATE orders SET payment_status = 'paid', status = 'confirmed', updated_at = now() WHERE id = $1`, [orderId]);
  }
  return new Response('ok');
}
