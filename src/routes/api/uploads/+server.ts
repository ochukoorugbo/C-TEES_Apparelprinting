import { artworkExtensions, maxArtworkBytes } from '#lib/data.ts'
import { ARTWORK_BUCKET, db } from '#lib/server/supabase.ts'
import { error, json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

const contentTypes: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
}

/**
 * Starts an artwork upload: checks the file's name and size, then returns a one-time signed URL
 * the browser uploads the file to directly. Files never pass through the server, which matters on
 * Netlify (functions accept at most ~6 MB per request; artwork can be 15 MB). The bucket itself
 * enforces the 15 MB limit and the allowed file types.
 *
 * Files go to pending/<uuid>/ and are attached to an order when it is submitted (the order checks
 * that each file really was uploaded). Uploading straight away means files survive the customer
 * leaving the configurator to add another product.
 */
export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json().catch(() => null)
  const name = typeof body?.name === 'string' ? body.name : ''
  const size = Number(body?.size)
  if (!name || !Number.isFinite(size) || size <= 0) error(400, 'No file received.')
  if (size > maxArtworkBytes) error(413, 'Files must be 15 MB or smaller.')

  const extension = name.slice(name.lastIndexOf('.')).toLowerCase()
  if (!artworkExtensions.includes(extension)) error(415, 'Upload a PNG, JPG, JPEG, PDF or SVG file.')

  const safeName = name.replace(/[^\w.\- ]+/g, '_').slice(-120)
  const path = `pending/${crypto.randomUUID()}/${safeName}`
  const { data, error: signError } = await db.storage.from(ARTWORK_BUCKET).createSignedUploadUrl(path)
  if (signError || !data) error(500, 'Could not start the upload. Please try again.')

  return json({ name, path, uploadUrl: data.signedUrl, contentType: contentTypes[extension] })
}
