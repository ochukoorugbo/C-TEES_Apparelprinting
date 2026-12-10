import { EmailNotConfigured, sendContactMessage, type ContactMessage } from '#lib/server/email.ts'
import { fail } from '@sveltejs/kit'
import type { Actions } from './$types'

const limits: Record<keyof ContactMessage, number> = { name: 80, email: 120, phone: 30, subject: 150, message: 5000 }

// A few messages per visitor every 10 minutes is plenty; this stops someone flooding the inbox.
// In memory, so it resets when the server restarts (fine for a single Node server).
const WINDOW_MS = 10 * 60 * 1000
const MAX_PER_WINDOW = 5
const recent = new Map<string, number[]>()
function tooMany(ip: string) {
  const now = Date.now()
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.size > 5000) recent.clear()
  recent.set(ip, [...times, now])
  return times.length >= MAX_PER_WINDOW
}

export const actions: Actions = {
  default: async (event) => {
    const form = await event.request.formData()
    const values = Object.fromEntries(Object.keys(limits).map((k) => [k, String(form.get(k) ?? '').trim()])) as ContactMessage

    // Hidden field real visitors never fill in; bots usually do. Pretend it worked.
    if (String(form.get('website') ?? '')) return { sent: true }

    const errors: Partial<Record<keyof ContactMessage, string>> = {}
    if (values.name.length < 2) errors.name = 'Enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = 'Enter a valid email address.'
    if (!/^\+?[0-9][0-9\s()-]{6,19}$/.test(values.phone)) errors.phone = 'Enter a valid phone number.'
    if (values.subject.length < 2) errors.subject = 'Add a subject.'
    if (values.message.length < 10) errors.message = 'Tell us a little more (at least 10 characters).'
    for (const [k, max] of Object.entries(limits) as [keyof ContactMessage, number][])
      if (values[k].length > max) errors[k] = `Keep this under ${max} characters.`
    if (Object.keys(errors).length) return fail(400, { values, errors, message: '' })

    if (tooMany(event.getClientAddress()))
      return fail(429, { values, errors, message: "You've sent several messages already. Please wait a few minutes, or reach us on WhatsApp." })

    try {
      await sendContactMessage(values, event.url.origin)
    } catch (error) {
      console.error('Contact form email failed:', error instanceof Error ? error.message : error)
      const message =
        error instanceof EmailNotConfigured
          ? 'Our contact form isn’t set up yet. Please email or WhatsApp us instead.'
          : 'Sorry, your message could not be sent. Please try again, or reach us on WhatsApp.'
      return fail(500, { values, errors, message })
    }
    return { sent: true }
  },
}
