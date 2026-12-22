import { trackOrders } from '#lib/server/orders.ts'
import { PaymentError, startPayment } from '#lib/server/payments.ts'
import { error, json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/** Starts (or restarts) payment for an unpaid order, by card or bank transfer. The customer proves it's theirs with its reference and email. */
export const POST: RequestHandler = async ({ request, url }) => {
  const body = (await request.json().catch(() => error(400, 'Expected JSON.'))) as { reference?: string; email?: string; method?: string }
  const method = body?.method
  if (method !== 'card' && method !== 'transfer') error(400, 'Choose a payment method.')
  const [order] = await trackOrders([{ reference: String(body?.reference ?? ''), email: String(body?.email ?? '') }])
  if (!order) error(404, 'We couldn’t find that order.')
  if (order.paymentStatus === 'Paid') error(400, 'This order is already paid.')
  if (order.status === 'Cancelled') error(400, 'This order was cancelled.')
  try {
    return json({ authorizationUrl: await startPayment(order, method, `${url.origin}/payment/callback`) })
  } catch (e) {
    if (e instanceof PaymentError) error(400, e.message)
    console.error('Starting payment failed', e)
    error(502, 'We couldn’t open the payment page. Please try again.')
  }
}
