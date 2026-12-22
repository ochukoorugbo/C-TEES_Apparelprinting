import { defineEnvVars } from '@sveltejs/kit/env'

const required = (name: string, hint: string) => (value: string | undefined) => {
  if (!value) throw new Error(`${name} is not set. ${hint} See .env.example.`)
  return value
}

// All server-only: the browser never talks to Supabase directly.
export const variables = defineEnvVars({
  SUPABASE_URL: {
    description: 'Supabase project URL, e.g. https://abcd.supabase.co',
    schema: required('SUPABASE_URL', 'Find it under Project Settings → API.'),
  },
  SUPABASE_PUBLISHABLE_KEY: {
    description: 'Supabase publishable (or legacy anon) key, used for admin sign-in sessions.',
    schema: required('SUPABASE_PUBLISHABLE_KEY', 'Find it under Project Settings → API Keys.'),
  },
  SUPABASE_SECRET_KEY: {
    description: 'Supabase secret (or legacy service_role) key. Bypasses row level security: never expose it to the browser.',
    schema: required('SUPABASE_SECRET_KEY', 'Find it under Project Settings → API Keys.'),
  },
  RESEND_API_KEY: {
    description: 'Resend API key for contact form emails (resend.com → API Keys). Without it the contact form shows an error.',
    schema: (value: string | undefined) => value ?? '',
  },
  CONTACT_TO_EMAIL: {
    description: 'Where contact form messages are sent, e.g. hello@c-tees.ng.',
    schema: (value: string | undefined) => value ?? '',
  },
  CONTACT_FROM_EMAIL: {
    description: 'Sender for contact form emails, e.g. "C-TEES <hello@c-tees.ng>"; its domain must be verified in Resend. Until set, the shop is emailed from Resend\'s test sender and visitors get no confirmation email.',
    schema: (value: string | undefined) => value?.trim() ?? '',
  },
  PAYSTACK_SECRET_KEY: {
    description: 'Paystack secret key (dashboard → Settings → API Keys & Webhooks), sk_test_… or sk_live_…. Takes card and bank transfer payments; without it checkout offers no online payment.',
    schema: (value: string | undefined) => value?.trim() ?? '',
  },
})
