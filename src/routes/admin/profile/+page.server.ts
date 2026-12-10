import { adminProfile, profileComplete, requireAdmin, saveAdminProfile, validateProfile } from '#lib/server/auth.ts'
import { fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async (event) => {
  const admin = await requireAdmin(event, { profile: false })
  return { profile: adminProfile(admin), email: admin.email ?? '', firstTime: !profileComplete(admin) }
}

export const actions: Actions = {
  save: async (event) => {
    const admin = await requireAdmin(event, { profile: false })
    const form = await event.request.formData()
    const profile = { name: String(form.get('name') ?? '').trim(), phone: String(form.get('phone') ?? '').trim() }
    const errors = validateProfile(profile)
    if (Object.keys(errors).length) return fail(400, { profile, errors, message: '' })
    try {
      await saveAdminProfile(admin, profile)
    } catch {
      return fail(500, { profile, errors, message: "We couldn't save your details. Please try again." })
    }
    redirect(303, '/admin')
  },
  logout: async (event) => {
    await event.locals.supabase.auth.signOut()
    redirect(303, '/admin/login')
  },
}
