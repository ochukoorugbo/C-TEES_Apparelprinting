import { resolve } from '$app/paths'
import { confirmPayment } from '#lib/server/payments.ts'
import { redirect } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/** Where Paystack sends the customer back after checkout: confirm the payment, then show the order. */
export const GET: RequestHandler = async ({ url }) => {
  const paystackReference = url.searchParams.get('reference') ?? url.searchParams.get('trxref') ?? ''
  let result: { orderReference: string | null; paid: boolean } = { orderReference: null, paid: false }
  try {
    result = await confirmPayment(paystackReference)
  } catch (e) {
    console.error('Confirming payment failed', e)
  }
  const query = new URLSearchParams({ payment: result.paid ? 'paid' : 'unpaid' })
  if (result.orderReference) query.set('ref', result.orderReference)
  redirect(303, `${resolve('/track')}?${query}`)
}
