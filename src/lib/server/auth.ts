import { redirect, type RequestEvent } from '@sveltejs/kit'
import type { User } from '@supabase/supabase-js'
import { db } from './supabase.ts'

/** The signed-in user if they are listed in the admins table, otherwise null. */
export async function getAdmin(event: RequestEvent): Promise<User | null> {
  const {
    data: { user },
  } = await event.locals.supabase.auth.getUser()
  if (!user) return null
  const { data } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
  return data ? user : null
}

/**
 * Call at the top of every admin load, action and endpoint: actions do not run the page's load.
 * Admins whose profile is incomplete are sent to /admin/profile first; only that page passes
 * `{ profile: false }`.
 */
export async function requireAdmin(event: RequestEvent, { profile = true } = {}): Promise<User> {
  const admin = await getAdmin(event)
  if (!admin) redirect(303, '/admin/login')
  if (profile && !profileComplete(admin)) redirect(303, '/admin/profile')
  return admin
}

export type AdminProfile = { name: string; phone: string }

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** The admin's details from their Supabase profile (user metadata). Empty strings when not set. */
export function adminProfile(user: User): AdminProfile {
  const meta = user.user_metadata ?? {}
  return {
    // full_name is what the Supabase dashboard shows as "Display name".
    name: text(meta.full_name) || text(meta.name) || text(meta.display_name),
    phone: text(meta.phone_number) || text(user.phone),
  }
}

export const profileComplete = (user: User) => Object.values(adminProfile(user)).every(Boolean)

/** Checks submitted profile fields; returns an error message for each bad field. */
export function validateProfile(profile: AdminProfile) {
  const errors: Partial<Record<keyof AdminProfile, string>> = {}
  if (profile.name.length < 2 || profile.name.length > 80) errors.name = 'Enter your full name.'
  if (!/^\+?[0-9][0-9\s()-]{6,19}$/.test(profile.phone)) errors.phone = 'Enter a valid phone number, e.g. +234 801 234 5678.'
  return errors
}

/** Saves the admin's details to their Supabase user metadata, keeping any other metadata. */
export async function saveAdminProfile(user: User, profile: AdminProfile) {
  const { error } = await db.auth.admin.updateUserById(user.id, {
    user_metadata: { ...user.user_metadata, full_name: profile.name, phone_number: profile.phone },
  })
  if (error) throw error
}
