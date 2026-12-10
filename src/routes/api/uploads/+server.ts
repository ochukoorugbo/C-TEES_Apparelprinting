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
 * Stores one artwork file under pending/<uuid>/ and returns its path. The path is attached
 * to an order when the order is submitted; files are uploaded straight away so they survive
 * the customer leaving the configurator to add another product.
 */
export const POST: RequestHandler = async ({ request }) => {
  const form = await request.formData().catch(() => error(400, 'Expected a file upload.'))
  const file = form.get('file')
  if (!(file instanceof File) || file.size === 0) error(400, 'No file received.')
  if (file.size > maxArtworkBytes) error(413, 'Files must be 15 MB or smaller.')

  const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!artworkExtensions.includes(extension)) error(415, 'Upload a PNG, JPG, JPEG, PDF or SVG file.')

  const safeName = file.name.replace(/[^\w.\- ]+/g, '_').slice(-120)
  const path = `pending/${crypto.randomUUID()}/${safeName}`
  const { error: uploadError } = await db.storage.from(ARTWORK_BUCKET).upload(path, file, { contentType: contentTypes[extension] })
  if (uploadError) error(500, `Upload failed: ${uploadError.message}`)

  return json({ name: file.name, path })
}
