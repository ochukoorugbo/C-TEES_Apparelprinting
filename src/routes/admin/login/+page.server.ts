import { getAdmin, profileComplete } from '#lib/server/auth.ts'
import { fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async (event) => {
  if (await getAdmin(event)) redirect(303, '/admin')
}

export const actions: Actions = {
  default: async (event) => {
    const form = await event.request.formData()
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    if (!email || !password) return fail(400, { email, message: 'Enter your email and password.' })

    const { error } = await event.locals.supabase.auth.signInWithPassword({ email, password })
    if (error) return fail(400, { email, message: 'Incorrect email or password.' })

    const admin = await getAdmin(event)
    if (!admin) {
      await event.locals.supabase.auth.signOut()
      return fail(403, { email, message: 'This account does not have admin access.' })
    }
    // New admins fill in their name and phone number before they reach the dashboard.
    redirect(303, profileComplete(admin) ? '/admin' : '/admin/profile')
  },
}
