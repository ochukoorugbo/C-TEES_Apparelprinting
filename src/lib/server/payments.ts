import { PAYSTACK_SECRET_KEY } from '$app/env/private'
import type { PaymentMethod, PaymentOptions } from '#lib/data.ts'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { db } from './supabase.ts'

const PAYSTACK = 'https://api.paystack.co'

/** Paystack's name for each payment method we offer. */
const channels: Record<PaymentMethod, string> = { card: 'card', transfer: 'bank_transfer' }

/** Whether checkout can take payment online: card and bank transfer both go through Paystack. */
export function paymentOptions(): PaymentOptions {
  return { online: Boolean(PAYSTACK_SECRET_KEY) }
}

export class PaymentError extends Error {}

async function paystack<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${PAYSTACK}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${PAYSTACK_SECRET_KEY}`, 'content-type': 'application/json', ...init?.headers },
  })
  const body = (await response.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null
  if (!response.ok || !body?.status || !body.data) throw new Error(`Paystack ${path}: ${body?.message ?? response.status}`)
  return body.data
}

/**
 * Starts a Paystack payment (card or bank transfer) for an order and returns the checkout page to send the customer to.
 * Paystack sends them back to `callbackUrl` with `?reference=…` once they've paid (or given up).
 */
export async function startPayment(order: { id: string; reference: string; email: string; total: number }, method: PaymentMethod, callbackUrl: string) {
  if (!PAYSTACK_SECRET_KEY) throw new PaymentError('Online payment is not available right now. Please contact us to pay.')
  // A fresh Paystack reference per attempt, so a customer who abandons checkout can try again.
  const paystackReference = `${order.reference}-${crypto.randomUUID().slice(0, 8)}`
  const data = await paystack<{ authorization_url: string }>('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email: order.email,
      amount: order.total * 100, // kobo
      currency: 'NGN',
      reference: paystackReference,
      callback_url: callbackUrl,
      channels: [channels[method]],
      metadata: { order_reference: order.reference },
    }),
  })
  const { error } = await db.from('orders').update({ payment_method: method, paystack_reference: paystackReference }).eq('id', order.id)
  if (error) throw new Error(`Could not save the payment reference: ${error.message}`)
  return data.authorization_url
}

type Transaction = { status: string; channel?: string; amount: number; currency: string; metadata?: { order_reference?: string } | null }

/**
 * Asks Paystack whether a transaction succeeded and, if it paid the order's full total, marks the order Paid.
 * Returns the order reference the transaction belongs to (null if unknown), whether the order is now paid, and
 * `newlyPaidId`, the order's id only for the call that marked it Paid, so the customer is emailed once.
 */
export async function confirmPayment(paystackReference: string): Promise<{ orderReference: string | null; paid: boolean; newlyPaidId?: string }> {
  if (!PAYSTACK_SECRET_KEY || !/^[\w.=-]{1,100}$/.test(paystackReference)) return { orderReference: null, paid: false }
  const tx = await paystack<Transaction>(`/transaction/verify/${encodeURIComponent(paystackReference)}`)
  const orderReference = tx.metadata?.order_reference ?? null
  if (!orderReference) return { orderReference: null, paid: false }

  const { data: order, error } = await db.from('orders').select('id, total, payment_status').eq('reference', orderReference).maybeSingle()
  if (error) throw new Error(error.message)
  if (!order) return { orderReference: null, paid: false }
  if (order.payment_status === 'Paid') return { orderReference, paid: true }
  if (tx.status !== 'success' || tx.currency !== 'NGN' || tx.amount !== order.total * 100) return { orderReference, paid: false }

  // Record how it was really paid: the customer may have started a second attempt with the other method.
  const method = (Object.keys(channels) as PaymentMethod[]).find((key) => channels[key] === tx.channel)
  // Paystack's webhook and the customer's return can arrive together: only one of them finds it still unpaid.
  const { data: updated, error: updateError } = await db
    .from('orders')
    .update({ payment_status: 'Paid', ...(method && { payment_method: method }), paid_at: new Date().toISOString() })
    .eq('id', order.id)
    .neq('payment_status', 'Paid')
    .select('id')
  if (updateError) throw new Error(updateError.message)
  return { orderReference, paid: true, newlyPaidId: updated[0]?.id }
}

/** Whether a webhook request really came from Paystack: its body signed with our secret key. */
export function validWebhookSignature(rawBody: string, signature: string | null) {
  if (!PAYSTACK_SECRET_KEY || !signature) return false
  const expected = Buffer.from(createHmac('sha512', PAYSTACK_SECRET_KEY).update(rawBody).digest('hex'))
  const given = Buffer.from(signature)
  return expected.length === given.length && timingSafeEqual(expected, given)
}
