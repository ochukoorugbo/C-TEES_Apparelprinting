import { colourMissingPhoto, maxProductImageBytes, printMethods, productImageTypes, type AdminProduct, type Category, type Product } from '#lib/data.ts'
import { listCategories } from './categories.ts'
import { db, PRODUCT_IMAGES_BUCKET } from './supabase.ts'

type ProductRow = {
  id: string
  name: string
  category: Category
  description: string
  price: number
  image: string
  colors: Product['colors']
  sizes: string[]
  methods: string[]
  active: boolean
}

const columns = 'id, name, category, description, price, image, colors, sizes, methods, active'

/** Adds each product's print positions, which come from its category. */
async function toProducts(rows: ProductRow[], categories = listCategories()): Promise<AdminProduct[]> {
  const positions = new Map((await categories).map((c) => [c.name, c.positions]))
  return rows.map((row) => ({ ...row, positions: positions.get(row.category) }))
}

/** Products in catalogue order. Pass `includeInactive` for the admin view. */
export async function listProducts(includeInactive = false, categories = listCategories()): Promise<AdminProduct[]> {
  let query = db.from('products').select(columns).order('sort_order').order('name')
  if (!includeInactive) query = query.eq('active', true)
  const { data, error } = await query.returns<ProductRow[]>()
  if (error) throw new Error(`Could not load products: ${error.message}`)
  return toProducts(data, categories)
}

/** Active products keyed by id, for pricing orders. */
export async function activeProductsById(ids: string[]): Promise<Map<string, Product>> {
  const { data, error } = await db.from('products').select(columns).eq('active', true).in('id', ids).returns<ProductRow[]>()
  if (error) throw new Error(`Could not load products: ${error.message}`)
  return new Map((await toProducts(data)).map((product) => [product.id, product]))
}

export class ProductError extends Error {}

export type ProductInput = Omit<AdminProduct, 'id'> & { id: string | null }

const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim()

/** New photos for colours, by the colour's place in the list. */
type ColourPhotos = Map<number, File>

/** Reads and checks the admin product form. Throws ProductError with a message for the admin. */
export function parseProductForm(form: FormData): { product: ProductInput; image: File | null; colourPhotos: ColourPhotos } {
  const name = text(form, 'name')
  const category = text(form, 'category') as Category
  const description = text(form, 'description')
  const price = Number(text(form, 'price'))
  let colors: Product['colors']
  try {
    colors = JSON.parse(text(form, 'colors') || '[]')
  } catch {
    throw new ProductError('Colours could not be read. Please try again.')
  }
  const sizes = [
    ...new Set(
      text(form, 'sizes')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ]
  const methods = form.getAll('methods').map(String)
  const file = form.get('image')
  const image = file instanceof File && file.size > 0 ? file : null

  if (name.length < 2 || name.length > 80) throw new ProductError('Enter a product name (2–80 characters).')
  if (!category || category.length > 40) throw new ProductError('Choose a category.')
  if (description.length > 300) throw new ProductError('Keep the description under 300 characters.')
  if (!Number.isInteger(price) || price < 0 || price > 10_000_000) throw new ProductError('Enter the price per piece in whole naira.')
  if (
    !Array.isArray(colors) ||
    colors.length < 1 ||
    colors.length > 12 ||
    !colors.every((c) => typeof c?.name === 'string' && c.name.trim() && c.name.length <= 30 && /^#[0-9a-f]{6}$/i.test(c.hex))
  )
    throw new ProductError('Add between 1 and 12 colours, each with a name.')
  if (new Set(colors.map((c) => c.name.trim().toLowerCase())).size < colors.length) throw new ProductError('Give each colour a different name.')
  const colourPhotos: ColourPhotos = new Map()
  for (const i of colors.keys()) {
    const photo = form.get(`colour-photo-${i}`)
    if (photo instanceof File && photo.size > 0) colourPhotos.set(i, photo)
  }
  if (sizes.length < 1 || sizes.length > 12 || sizes.some((s) => s.length > 12)) throw new ProductError('Add between 1 and 12 sizes, separated by commas.')
  if (methods.length < 1 || !methods.every((m) => printMethods.includes(m))) throw new ProductError('Choose at least one print method.')
  for (const photo of [...(image ? [image] : []), ...colourPhotos.values()]) {
    if (!productImageTypes.includes(photo.type)) throw new ProductError('Photos must be PNG, JPG or WebP images.')
    if (photo.size > maxProductImageBytes) throw new ProductError('Photos must be 5 MB or smaller.')
  }

  return {
    product: {
      id: text(form, 'id') || null,
      name,
      category,
      description,
      price,
      image: '',
      colors: colors.map((c) => ({ name: c.name.trim(), hex: c.hex.toUpperCase(), ...(typeof c.image === 'string' && c.image && { image: c.image }) })),
      sizes,
      methods,
      active: form.get('active') === 'on',
    },
    image,
    colourPhotos,
  }
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'product'

/** A product id based on the name that isn't taken yet, e.g. "classic-tee-2". */
async function freeId(name: string) {
  const base = slugify(name)
  const { data, error } = await db.from('products').select('id').like('id', `${base}%`)
  if (error) throw new Error(error.message)
  const taken = new Set(data.map((row) => row.id))
  let id = base
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`
  return id
}

async function uploadImage(productId: string, file: File) {
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type]
  const path = `${productId}/${crypto.randomUUID()}.${ext}`
  const { error } = await db.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, file, { contentType: file.type })
  if (error) throw new Error(`Could not upload the photo: ${error.message}`)
  return db.storage.from(PRODUCT_IMAGES_BUCKET).getPublicUrl(path).data.publicUrl
}

/** Removes a photo from the bucket if it was uploaded there (built-in /assets images are left alone). */
async function removeImage(url: string) {
  const marker = `/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/`
  const at = url.indexOf(marker)
  if (at >= 0) await db.storage.from(PRODUCT_IMAGES_BUCKET).remove([decodeURIComponent(url.slice(at + marker.length))])
}

/** A database error as a message for the admin where we know what went wrong. */
const productSaveError = (error: { code?: string; message: string }) =>
  // 23503: foreign key violation, i.e. the category was deleted meanwhile.
  error.code === '23503' ? new ProductError('That category no longer exists. Choose another.') : new Error(error.message)

/** Shows or hides a product in the shop. */
export async function setProductActive(id: string, active: boolean) {
  const { data, error } = await db.from('products').update({ active }).eq('id', id).select('id')
  if (error) throw new Error(error.message)
  if (!data.length) throw new ProductError('That product no longer exists.')
}

/**
 * The colours to save, with new photos uploaded. A colour may otherwise only keep a photo this product already has.
 * Replaced colour photos stay in the bucket: past orders still show them.
 */
async function withPhotos(productId: string, colors: Product['colors'], photos: ColourPhotos, current: Product['colors'], uploaded: string[]) {
  const known = new Set(current.map((c) => c.image))
  const kept = colors.map((c) => ({ ...c, image: known.has(c.image) ? c.image : undefined }))
  const missing = colourMissingPhoto(
    kept.filter((_, i) => !photos.has(i)),
    current,
  )
  if (missing) throw new ProductError(`Add a photo of ${missing.name}.`)
  return Promise.all(
    kept.map(async ({ name, hex, image }, i) => {
      const photo = photos.get(i)
      if (photo) {
        image = await uploadImage(productId, photo)
        uploaded.push(image)
      }
      return { name, hex, ...(image && { image }) }
    }),
  )
}

/** Creates a product (when `id` is null) or updates one; uploads the new photos if given. */
export async function saveProduct({ product, image, colourPhotos }: ReturnType<typeof parseProductForm>) {
  const { id: existingId, image: _, ...fields } = product
  // Removed again if the product can't be saved.
  const uploaded: string[] = []
  try {
    if (existingId) {
      const { data: current, error } = await db.from('products').select('image, colors').eq('id', existingId).maybeSingle()
      if (error) throw new Error(error.message)
      if (!current) throw new ProductError('That product no longer exists.')
      const update: Record<string, unknown> = { ...fields, colors: await withPhotos(existingId, fields.colors, colourPhotos, current.colors, uploaded) }
      if (image) {
        update.image = await uploadImage(existingId, image)
        uploaded.push(update.image as string)
      }
      const { error: updateError } = await db.from('products').update(update).eq('id', existingId)
      if (updateError) throw productSaveError(updateError)
      uploaded.length = 0
      if (image) await removeImage(current.image)
      return existingId
    }

    if (!image) throw new ProductError('Add a product photo.')
    const id = await freeId(fields.name)
    const { data: last } = await db.from('products').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle()
    const imageUrl = await uploadImage(id, image)
    uploaded.push(imageUrl)
    const colors = await withPhotos(id, fields.colors, colourPhotos, [], uploaded)
    const { error } = await db.from('products').insert({ id, ...fields, colors, image: imageUrl, sort_order: (last?.sort_order ?? 0) + 1 })
    if (error) throw productSaveError(error)
    return id
  } catch (error) {
    await Promise.allSettled(uploaded.map(removeImage))
    throw error
  }
}
