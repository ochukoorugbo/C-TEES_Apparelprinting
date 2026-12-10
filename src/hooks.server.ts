import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '$app/env/private'
import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Handle } from '@sveltejs/kit/hooks'

/** Gives each request a Supabase client tied to the visitor's auth cookies (used only for admin sign-in). */
export const handle: Handle = async ({ event, resolve }) => {
  let client: SupabaseClient | undefined
  let responded = false

  // Created on first use: the client starts restoring (and, if expired, refreshing) the session as soon
  // as it exists, so public pages that never touch auth shouldn't create one at all.
  Object.defineProperty(event.locals, 'supabase', {
    get: () =>
      (client ??= createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        cookies: {
          getAll: () => event.cookies.getAll(),
          setAll: (cookies) => {
            // Supabase can finish a token refresh after the response has gone out. Setting a cookie then
            // throws and, unhandled, crashes the server; skip it instead. The refresh simply happens again
            // on the next request.
            if (responded) return
            try {
              cookies.forEach(({ name, value, options }) => event.cookies.set(name, value, { ...options, path: '/' }))
            } catch (error) {
              console.warn('Supabase auth cookie not saved:', error instanceof Error ? error.message : error)
            }
          },
        },
      })),
  })

  try {
    return await resolve(event, {
      filterSerializedResponseHeaders: (name) => name === 'content-range' || name === 'x-supabase-api-version',
    })
  } finally {
    responded = true
  }
}
