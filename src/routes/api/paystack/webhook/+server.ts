import { sendPaymentEmail } from '#lib/server/email.ts'
import { confirmPayment, validWebhookSignature } from '#lib/server/payments.ts'
import { error, text } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/**
 * Paystack calls this when a payment succeeds, even if the customer closed the tab before being sent back
 * or their bank transfer arrived later.
 * Set it in the Paystack dashboard (Settings → API Keys & Webhooks) as https://your-site/api/paystack/webhook.
 */
export const POST: RequestHandler = async ({ request, url }) => {
  const raw = await request.text()
  if (!validWebhookSignature(raw, request.headers.get('x-paystack-signature'))) error(401, 'Invalid signature.')
  const event = JSON.parse(raw) as { event?: string; data?: { reference?: string } }
  if (event.event === 'charge.success' && event.data?.reference) {
    // Checked again with Paystack's API rather than trusting the payload's amount.
    const { newlyPaidId } = await confirmPayment(event.data.reference)
    if (newlyPaidId) await sendPaymentEmail(newlyPaidId, url.origin)
  }
  return text('ok')
}
