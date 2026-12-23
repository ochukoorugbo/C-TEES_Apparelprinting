import { sendOrderEmails } from '#lib/server/email.ts'
import { createOrder, OrderError, type OrderRequest } from '#lib/server/orders.ts'
import { startPayment } from '#lib/server/payments.ts'
import { error, json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ request, url }) => {
  const body = (await request.json().catch(() => error(400, 'Expected JSON.'))) as OrderRequest
  let order
  try {
    order = await createOrder(body)
  } catch (e) {
    if (e instanceof OrderError) error(400, e.message)
    console.error(e)
    error(500, 'We could not save your order. Please try again.')
  }
  await sendOrderEmails(order, url.origin)
  const result = { reference: order.reference, total: order.total, paymentMethod: order.paymentMethod, estimatedDelivery: order.estimatedDelivery }
  if (!order.paymentMethod) return json(result, { status: 201 })

  // The order is saved either way; if Paystack can't be reached the customer can pay later from Track Order.
  try {
    const authorizationUrl = await startPayment(order, order.paymentMethod, `${url.origin}/payment/callback`)
    return json({ ...result, authorizationUrl }, { status: 201 })
  } catch (e) {
    console.error('Starting payment failed', e)
    return json({ ...result, paymentError: 'We saved your order but couldn’t open the payment page. You can pay from Track Order.' }, { status: 201 })
  }
}
