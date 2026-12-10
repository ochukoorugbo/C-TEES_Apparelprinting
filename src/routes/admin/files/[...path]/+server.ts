import { requireAdmin } from '#lib/server/auth.ts'
import { ARTWORK_BUCKET, db } from '#lib/server/supabase.ts'
import { error, redirect } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/** Sends a signed-in admin to a short-lived download link for an artwork file. */
export const GET: RequestHandler = async (event) => {
  await requireAdmin(event)
  const { data, error: signError } = await db.storage.from(ARTWORK_BUCKET).createSignedUrl(event.params.path, 60, { download: true })
  if (signError || !data) error(404, 'File not found.')
  redirect(303, data.signedUrl)
}
