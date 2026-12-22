import { trackOrders } from '#lib/server/orders.ts'
import { paymentOptions } from '#lib/server/payments.ts'
import { error, json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/** Orders for the Track Order page. Each lookup needs the order reference and the email it was placed with. */
export const POST: RequestHandler = async ({ request }) => {
  const body = (await request.json().catch(() => error(400, 'Expected JSON.'))) as { orders?: { reference: string; email: string }[] }
  if (!Array.isArray(body?.orders)) error(400, 'Expected a list of orders.')
  try {
    // Drop the internal id and email before sending orders to the browser.
    const orders = (await trackOrders(body.orders)).map(({ id: _, email: __, ...order }) => order)
    return json({ orders, payment: paymentOptions() })
  } catch (e) {
    console.error(e)
    error(500, 'We couldn’t load your orders. Please try again.')
  }
}
