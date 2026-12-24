import { CONTACT_FROM_EMAIL, CONTACT_TO_EMAIL, RESEND_API_KEY } from '$app/env/private'
import { money, paymentMethodLabels, quantitySummary, shortDate, statusDescriptions, totalQty, type OrderStatus } from '#lib/data.ts'
import { site } from '#lib/site.ts'
import { Resend } from 'resend'
import { orderSummary, type CreatedOrder, type OrderSummary } from './orders.ts'

const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null

// Resend's shared test sender only delivers to the Resend account's own address, so it can email
// the shop but not visitors. Acknowledgements start once CONTACT_FROM_EMAIL (a verified domain) is set.
const TEST_SENDER = 'C-TEES Website <onboarding@resend.dev>'
const sender = CONTACT_FROM_EMAIL || TEST_SENDER
export const canAcknowledge = Boolean(CONTACT_FROM_EMAIL)

/** Customers can only be emailed from a verified sender. */
export const emailsCustomers = Boolean(resend) && canAcknowledge

export type ContactMessage = { name: string; email: string; phone: string; subject: string; message: string }

export class EmailNotConfigured extends Error {}

// ---------------------------------------------------------------------------
// Template: the site's look (navy, orange, beige, Manrope) in email-safe HTML:
// tables, inline styles, no images, so it renders the same in Gmail, Outlook and Apple Mail.
// ---------------------------------------------------------------------------
const c = { navy: '#142b49', orange: '#f28c28', beige: '#f2ebdd', ink: '#20252b', muted: '#73777d', border: '#e5e2dc', page: '#f6f3ee' }
const font = "Manrope, 'Helvetica Neue', Helvetica, Arial, sans-serif"

const escape = (value: string) => value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)

/** An orange button, as on the site. */
const button = (href: string, label: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:8px;background:${c.orange}">
    <a href="${escape(href)}" style="display:inline-block;padding:14px 24px;font-family:${font};font-size:14px;font-weight:700;color:#1b2735;text-decoration:none;border-radius:8px">${escape(label)} &rarr;</a>
  </td></tr></table>`

/** The visitor's message as a quote with the orange rule. */
const quote = (text: string) =>
  `<div style="margin:6px 0 0;padding:16px 18px;background:${c.page};border-left:3px solid ${c.orange};border-radius:0 8px 8px 0;font-family:${font};font-size:14px;line-height:1.7;color:${c.ink};white-space:pre-wrap">${escape(text)}</div>`

function layout({ preheader, eyebrow, heading, body, footer }: { preheader: string; eyebrow: string; heading: string; body: string; footer: string }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escape(heading)}</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;700;800&display=swap" rel="stylesheet">
</head>
<body style="margin:0;padding:0;background:${c.page}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.page}">
  <tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px">
      <!-- Header: brand mark and name, as in the site header -->
      <tr><td style="background:${c.navy};border-radius:12px 12px 0 0;padding:22px 32px">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td width="34" height="34" align="center" valign="middle" style="width:34px;height:34px;border-radius:17px;background:${c.orange};font-family:${font};font-size:16px;font-weight:800;color:${c.navy}">C</td>
          <td style="padding-left:11px;font-family:${font};font-size:15px;font-weight:800;letter-spacing:2px;color:#ffffff">C-TEES</td>
        </tr></table>
      </td></tr>
      <!-- Beige band with the heading, like the page heroes -->
      <tr><td style="background:${c.beige};padding:30px 32px 26px">
        <div style="font-family:${font};font-size:11px;font-weight:800;letter-spacing:2px;color:#a75a15">${escape(eyebrow)}</div>
        <h1 style="margin:10px 0 0;font-family:${font};font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-0.5px;color:${c.navy}">${escape(heading)}</h1>
      </td></tr>
      <tr><td style="background:#ffffff;padding:28px 32px 32px;font-family:${font};font-size:14px;line-height:1.7;color:${c.ink}">
        ${body}
      </td></tr>
      <!-- Footer: navy, like the site footer -->
      <tr><td style="background:${c.navy};border-radius:0 0 12px 12px;padding:22px 32px;font-family:${font};font-size:12px;line-height:1.7;color:#bbc4ce">
        ${footer}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`
}

const shopFooter = `<b style="color:#ffffff">${site.name}</b> &middot; Quality apparel, customised.<br>
  ${escape(site.phone)} &middot; <a href="mailto:${site.email}" style="color:#f6b26b;text-decoration:none">${site.email}</a> &middot; ${escape(site.studio)}`

// ---------------------------------------------------------------------------
// Emails
// ---------------------------------------------------------------------------

/** To the shop: the visitor's message. Replying goes straight to the visitor. */
export function contactNotification(m: ContactMessage) {
  const subject = `Website enquiry: ${m.subject}`.slice(0, 200)
  const html = layout({
    preheader: `${m.name}: ${m.message.slice(0, 90)}`,
    eyebrow: 'NEW WEBSITE MESSAGE',
    heading: m.subject,
    body: `
      <div style="font-family:${font};font-size:13px;color:${c.muted};margin:0 0 14px">From <b style="color:${c.navy}">${escape(m.name)}</b> via the contact form</div>
      <div style="border-left:3px solid ${c.orange};padding:2px 0 2px 20px;font-family:${font};font-size:17px;line-height:1.75;color:${c.ink};white-space:pre-wrap">${escape(m.message)}</div>
      <div style="padding-top:28px">${button(`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`, `Reply to ${m.name.split(/\s+/)[0]}`)}</div>
      <!-- Sender details: secondary, below the message -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:30px;border-top:1px solid ${c.border}">
        <tr><td style="padding-top:16px;font-family:${font};font-size:12px;line-height:1.8;color:${c.muted}">
          <span style="font-size:10px;letter-spacing:1.5px;text-transform:uppercase">Sender</span><br>
          <b style="color:${c.navy};font-size:13px">${escape(m.name)}</b><br>
          <a href="mailto:${escape(m.email)}" style="color:${c.muted}">${escape(m.email)}</a> &middot;
          <a href="tel:${escape(m.phone.replace(/[^\d+]/g, ''))}" style="color:${c.muted}">${escape(m.phone)}</a>
        </td></tr>
      </table>`,
    footer: `Sent from the contact form on the ${site.name} website. Reply to this email to answer ${escape(m.name)} directly.`,
  })
  const text = `New message from the ${site.name} website

${m.subject}

${m.message}

From: ${m.name}
Email: ${m.email}
Phone: ${m.phone}

Reply to this email to answer ${m.name} directly.`
  return { subject, html, text }
}

/** To the visitor: confirms we got their message, with a copy of it. */
export function contactAcknowledgement(m: ContactMessage, siteUrl: string) {
  const first = m.name.split(/\s+/)[0]
  const subject = `We got your message, ${first}`
  const html = layout({
    preheader: 'Thanks for getting in touch. Our team will reply within one business day.',
    eyebrow: 'MESSAGE RECEIVED',
    heading: `Thanks, ${first}. We’ll be in touch.`,
    body: `
      <p style="margin:0 0 14px">Thanks for contacting ${site.name}. We’ve received your message and our team will reply within one business day (${escape(site.hours)}).</p>
      <p style="margin:0 0 22px">Need an answer sooner? Call us on <b style="color:${c.navy}">${escape(site.phone)}</b> or <a href="${site.whatsapp}" style="color:${c.navy};font-weight:700">chat with us on WhatsApp</a>.</p>
      <div style="font-family:${font};font-size:10px;letter-spacing:1.5px;text-transform:uppercase;color:${c.muted};padding:18px 0 6px;border-top:1px solid ${c.border}">Your message &middot; ${escape(m.subject)}</div>
      ${quote(m.message)}
      <div style="padding-top:26px">${button(`${siteUrl}/products`, 'Browse our products')}</div>`,
    footer: `${shopFooter}<br><span style="color:#8a96a5">You’re receiving this because you sent a message on our website. No need to reply unless you want to add something.</span>`,
  })
  const text = `Hi ${first},

Thanks for contacting ${site.name}. We've received your message and our team will reply within one business day (${site.hours}).

Need an answer sooner? Call ${site.phone} or WhatsApp ${site.whatsapp}.

Your message (${m.subject}):
${m.message}

${site.name} · ${site.phone} · ${site.email}`
  return { subject, html, text }
}

/**
 * Emails the message to the shop, then (once a verified sender is set) a confirmation to the visitor.
 * Only the shop email can fail the request: a failed confirmation is logged, not shown.
 */
export async function sendContactMessage(m: ContactMessage, siteUrl: string) {
  if (!resend || !CONTACT_TO_EMAIL) throw new EmailNotConfigured('RESEND_API_KEY and CONTACT_TO_EMAIL must be set to send contact form emails.')

  const { error } = await resend.emails.send({ from: sender, to: CONTACT_TO_EMAIL, replyTo: m.email, ...contactNotification(m) })
  if (error) throw new Error(`Resend: ${error.message}`)

  if (!canAcknowledge) return
  const ack = await resend.emails.send({ from: sender, to: m.email, replyTo: CONTACT_TO_EMAIL, ...contactAcknowledgement(m, siteUrl) })
  if (ack.error) console.error('Contact acknowledgement email failed:', ack.error.message)
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

const trackUrl = (siteUrl: string, reference: string) => `${siteUrl}/track?ref=${encodeURIComponent(reference)}`

const rows = (list: [string, string][]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px">${list
    .map(
      ([label, value]) =>
        `<tr><td valign="top" style="padding:9px 14px 9px 0;border-bottom:1px solid ${c.border};font-family:${font};font-size:13px;color:${c.muted}">${escape(label)}</td>
        <td align="right" style="padding:9px 0;border-bottom:1px solid ${c.border};font-family:${font};font-size:14px;font-weight:700;color:${c.navy}">${escape(value)}</td></tr>`,
    )
    .join('')}</table>`

const plain = (list: [string, string][]) => list.map(([label, value]) => `${label}: ${value}`).join('\n')

const itemRows = (items: OrderSummary['items']) => items.map((x): [string, string] => [x.product.name, `${totalQty(x)} pieces, ${quantitySummary(x)}`])

const orderRows = (o: CreatedOrder): [string, string][] => [
  ...itemRows(o.items),
  ['Total', money(o.total)],
  ['Estimated delivery', shortDate(o.estimatedDelivery)],
]

/** To the shop: a new order, with the customer's note first. Replying goes to the customer. */
export function newOrderNotification(o: CreatedOrder, siteUrl: string) {
  const { customer } = o
  const details: [string, string][] = [
    ['Customer', customer.organisation ? `${customer.name}, ${customer.organisation}` : customer.name],
    ['Phone', customer.phone],
    ['Email', customer.email],
    ['Delivery location', customer.location],
    ...orderRows(o),
    // The email goes out as the order is placed, before the customer reaches the payment page.
    ['Payment', o.paymentMethod ? `${paymentMethodLabels[o.paymentMethod]}, not confirmed yet` : 'To be arranged'],
    ...(o.items.some((x) => x.designType === 'assist') ? [['Design help', 'Requested'] as [string, string]] : []),
  ]
  return {
    subject: `New order ${o.reference}: ${money(o.total)}`,
    html: layout({
      preheader: `${customer.name}, ${money(o.total)}`,
      eyebrow: 'NEW ORDER',
      heading: o.reference,
      body: `${customer.instructions ? `<b style="color:${c.navy}">Customer’s note</b>${quote(customer.instructions)}<div style="height:20px"></div>` : ''}${rows(details)}${button(`${siteUrl}/admin`, 'Open the admin')}`,
      footer: `Sent by the ${site.name} website. Reply to this email to write to ${escape(customer.name)}.`,
    }),
    text: `New order ${o.reference}\n\n${customer.instructions ? `Customer's note: ${customer.instructions}\n\n` : ''}${plain(details)}\n\n${siteUrl}/admin`,
  }
}

/** To the customer: we have their order, and where to follow it. */
export function orderConfirmation(o: CreatedOrder, siteUrl: string) {
  const first = o.customer.name.split(/\s+/)[0]
  const next = o.paymentMethod
    ? 'We’ll review it once your payment arrives. If you haven’t paid yet, you can do that from Track Order.'
    : 'Our team will contact you with payment details after reviewing it.'
  return {
    subject: `We received your order ${o.reference}`,
    html: layout({
      preheader: `Your order reference is ${o.reference}.`,
      eyebrow: 'ORDER RECEIVED',
      heading: `Thank you, ${first}.`,
      body: `<p style="margin:0 0 18px">We’ve received your order <b>${o.reference}</b>. ${next}</p>${rows(orderRows(o))}${button(trackUrl(siteUrl, o.reference), 'Track your order')}
      <p style="margin:20px 0 0;color:${c.muted};font-size:13px">To open it on another device, use your reference and this email address.</p>`,
      footer: shopFooter,
    }),
    text: `Hi ${first},\n\nWe've received your order ${o.reference}. ${next}\n\n${plain(orderRows(o))}\n\nTrack your order: ${trackUrl(siteUrl, o.reference)}`,
  }
}

/** To the customer: their payment arrived, with what they ordered. */
export function paymentReceipt(o: OrderSummary, siteUrl: string) {
  const first = o.name.split(/\s+/)[0]
  const details: [string, string][] = [
    ...itemRows(o.items),
    ['Amount paid', money(o.total)],
    ...(o.paymentMethod ? [['Payment method', paymentMethodLabels[o.paymentMethod]] as [string, string]] : []),
    ...(o.estimatedDelivery ? [['Estimated delivery', shortDate(o.estimatedDelivery)] as [string, string]] : []),
  ]
  return {
    subject: `Payment received for order ${o.reference}`,
    html: layout({
      preheader: `We received ${money(o.total)} for order ${o.reference}.`,
      eyebrow: 'PAYMENT RECEIVED',
      heading: `Thank you, ${first}.`,
      body: `<p style="margin:0 0 18px">We’ve received your payment for order <b>${escape(o.reference)}</b>.</p>${rows(details)}${button(trackUrl(siteUrl, o.reference), 'Track your order')}`,
      footer: shopFooter,
    }),
    text: `Hi ${first},\n\nWe've received your payment for order ${o.reference}.\n\n${plain(details)}\n\nTrack your order: ${trackUrl(siteUrl, o.reference)}`,
  }
}

type StatusChange = { id: string; reference: string; name: string; email: string; status: OrderStatus }

/** To the customer: their order moved to a new stage, with what they ordered if `summary` is given. */
export function statusUpdate(o: StatusChange, siteUrl: string, summary?: OrderSummary) {
  const first = o.name.split(/\s+/)[0]
  const description = statusDescriptions[o.status]
  const details: [string, string][] = summary ? [...itemRows(summary.items), ['Total', money(summary.total)], ['Payment', summary.paymentStatus]] : []
  return {
    subject: `Order ${o.reference}: ${o.status}`,
    html: layout({
      preheader: description,
      eyebrow: `ORDER ${o.reference}`,
      heading: o.status,
      body: `<p style="margin:0 0 22px">Hi ${escape(first)}, ${escape(description.charAt(0).toLowerCase() + description.slice(1))}</p>${details.length ? rows(details) : ''}${button(trackUrl(siteUrl, o.reference), 'Track your order')}`,
      footer: shopFooter,
    }),
    text: `Hi ${first},\n\n${description}\n\nOrder: ${o.reference}\n${details.length ? `${plain(details)}\n\n` : ''}Track your order: ${trackUrl(siteUrl, o.reference)}`,
  }
}

const ORDER_EMAIL_TIMEOUT = 5000

/** Sends an email that must never hold up or fail an order: problems are logged. */
async function sendQuietly(message: { to: string; replyTo?: string; subject: string; html: string; text: string }) {
  if (!resend) return
  try {
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timed out')), ORDER_EMAIL_TIMEOUT))
    const { error } = await Promise.race([resend.emails.send({ from: sender, ...message }), timeout])
    if (error) throw new Error(error.message)
  } catch (error) {
    console.error('Order email failed:', error instanceof Error ? error.message : error)
  }
}

/** Tells the shop about a new order and, once a verified sender is set, confirms it to the customer. */
export async function sendOrderEmails(order: CreatedOrder, siteUrl: string) {
  await Promise.all([
    CONTACT_TO_EMAIL && sendQuietly({ to: CONTACT_TO_EMAIL, replyTo: order.customer.email, ...newOrderNotification(order, siteUrl) }),
    emailsCustomers && sendQuietly({ to: order.customer.email, replyTo: CONTACT_TO_EMAIL || undefined, ...orderConfirmation(order, siteUrl) }),
  ])
}

/** The order's details for an email, or undefined (logged) if they can't be loaded. */
const loadSummary = (id: string) =>
  orderSummary(id).catch((error) => {
    console.error('Loading order for email failed:', error)
    return undefined
  })

/** Sends the customer a receipt for their payment, once a verified sender is set. */
export async function sendPaymentEmail(orderId: string, siteUrl: string) {
  if (!emailsCustomers) return
  const order = await loadSummary(orderId)
  if (order) await sendQuietly({ to: order.email, replyTo: CONTACT_TO_EMAIL || undefined, ...paymentReceipt(order, siteUrl) })
}

/** Tells the customer their order moved on, once a verified sender is set. The Completed email includes the order's details. */
export async function sendStatusEmail(change: StatusChange, siteUrl: string) {
  if (!emailsCustomers) return
  const summary = change.status === 'Completed' ? await loadSummary(change.id) : undefined
  await sendQuietly({ to: change.email, replyTo: CONTACT_TO_EMAIL || undefined, ...statusUpdate(change, siteUrl, summary) })
}
