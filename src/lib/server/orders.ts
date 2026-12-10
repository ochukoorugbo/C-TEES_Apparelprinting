import {
  orderPricing,
  itemPricing,
  printPositions,
  type ColourVariant,
  type Customer,
  type OrderItem,
  type StoredOrder,
  type UploadedFile,
} from '#lib/data.ts'
import { activeProductsById } from './products.ts'
import { ARTWORK_BUCKET, db } from './supabase.ts'

/** What the browser sends. Prices and product details are never taken from here. */
export type OrderRequest = {
  customer: Customer
  items: {
    productId: string
    variants: ColourVariant[]
    positions: string[]
    designType: 'upload' | 'assist'
    designNotes: string
    files: UploadedFile[]
  }[]
}

export class OrderError extends Error {}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const uploadPath = /^pending\/[0-9a-f-]{36}\/[^/]{1,200}$/

function validateCustomer(input: Partial<Customer> | undefined): Customer {
  const customer: Customer = {
    name: text(input?.name, 200),
    phone: text(input?.phone, 50),
    email: text(input?.email, 200),
    organisation: text(input?.organisation, 200),
    location: text(input?.location, 500),
    instructions: text(input?.instructions, 5000),
  }
  const errors = []
  if (!customer.name) errors.push('Full name is required.')
  if (!customer.phone) errors.push('Phone number is required.')
  if (!/^\S+@\S+\.\S+$/.test(customer.email)) errors.push('Enter a valid email address.')
  if (!customer.location) errors.push('Delivery location is required.')
  if (errors.length) throw new OrderError(errors.join(' '))
  return customer
}

/** Rebuilds each item from the database's product, keeping only valid colours, sizes and positions. */
async function validateItems(input: OrderRequest['items'] | undefined): Promise<OrderItem[]> {
  if (!Array.isArray(input) || input.length === 0) throw new OrderError('Your order has no products.')
  if (input.length > 50) throw new OrderError('Too many products in one order.')
  const products = await activeProductsById(input.map((item) => String(item?.productId)))

  return input.map((raw, index) => {
    const product = products.get(String(raw?.productId))
    if (!product) throw new OrderError('A product in your order is no longer available. Please remove it and try again.')

    const variants: ColourVariant[] = (Array.isArray(raw.variants) ? raw.variants : [])
      .filter((v) => product.colors.some((c) => c.name === v?.color))
      .map((v) => ({
        color: v.color,
        sizes: Object.fromEntries(
          product.sizes.map((size) => {
            const qty = Number(v.sizes?.[size] ?? 0)
            return [size, Number.isInteger(qty) && qty >= 0 && qty <= 10000 ? qty : 0]
          }),
        ),
      }))
    const positions = printPositions.filter((p) => raw.positions?.includes(p))
    const files = (Array.isArray(raw.files) ? raw.files : [])
      .filter((f) => typeof f?.path === 'string' && uploadPath.test(f.path))
      .slice(0, 20)
      .map((f) => ({ path: f.path, name: text(f.name, 200) || f.path.split('/').pop()! }))

    const item: OrderItem = {
      uid: String(index),
      product,
      color: variants[0]?.color ?? '',
      sizes: variants[0]?.sizes ?? {},
      variants,
      positions,
      designType: raw.designType === 'assist' ? 'assist' : 'upload',
      designNotes: text(raw.designNotes, 5000),
      files,
    }
    if (itemPricing(item).qty < 1) throw new OrderError(`Add at least one ${product.name}.`)
    if (positions.length < 1) throw new OrderError(`Select at least one print position for ${product.name}.`)
    return item
  })
}

/** Validates, prices and saves an order. Returns its reference and the server-calculated total. */
export async function createOrder(request: OrderRequest): Promise<{ reference: string; total: number }> {
  const customer = validateCustomer(request?.customer)
  const items = await validateItems(request?.items)
  // Files are uploaded by the browser straight to storage, so make sure each one really arrived.
  const paths = items.flatMap((item) => item.files.map((f) => f.path))
  const found = await Promise.all(paths.map((path) => db.storage.from(ARTWORK_BUCKET).exists(path)))
  if (found.some((r) => !r.data)) throw new OrderError('One of your artwork files didn’t finish uploading. Please remove it and upload it again.')
  const totals = orderPricing(items)
  const rounded = Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(v)])) as typeof totals

  // Retry if the random reference collides with an existing one.
  let order: { id: string; reference: string } | null = null
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    const reference = `CT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`
    const { data, error } = await db
      .from('orders')
      .insert({
        reference,
        ...customer,
        apparel: rounded.product,
        printing: rounded.printing,
        design: rounded.design,
        discount: rounded.discount,
        total: rounded.total,
      })
      .select('id, reference')
      .single()
    if (error && error.code !== '23505') throw new Error(`Could not save order: ${error.message}`)
    order = data
  }
  if (!order) throw new Error('Could not generate a unique order reference.')

  try {
    const { data: savedItems, error } = await db
      .from('order_items')
      .insert(
        items.map((item, position) => {
          const price = itemPricing(item)
          return {
            order_id: order.id,
            position,
            product_id: item.product.id,
            product: item.product,
            variants: item.variants,
            positions: item.positions,
            design_type: item.designType,
            design_notes: item.designNotes,
            quantity: price.qty,
            total: Math.round(price.total),
          }
        }),
      )
      .select('id, position')
    if (error) throw error

    const files = savedItems.flatMap((saved) => items[saved.position].files.map((f) => ({ order_item_id: saved.id, path: f.path, name: f.name })))
    if (files.length) {
      const { error: filesError } = await db.from('order_files').insert(files)
      if (filesError) throw filesError
    }
  } catch (error) {
    // No transactions through the REST API: remove the half-saved order (items cascade).
    await db.from('orders').delete().eq('id', order.id)
    throw new Error(`Could not save order: ${(error as Error).message}`)
  }

  return { reference: order.reference, total: rounded.total }
}

type OrderRow = {
  id: string
  reference: string
  status: string
  name: string
  phone: string
  email: string
  organisation: string
  location: string
  instructions: string
  total: number
  created_at: string
  order_items: {
    id: string
    position: number
    product: OrderItem['product']
    variants: ColourVariant[]
    positions: string[]
    design_type: 'upload' | 'assist'
    design_notes: string
    order_files: UploadedFile[]
  }[]
}

/** All orders, newest first, shaped for the admin page. */
export async function listOrders(): Promise<StoredOrder[]> {
  const { data, error } = await db
    .from('orders')
    .select('*, order_items(id, position, product, variants, positions, design_type, design_notes, order_files(name, path))')
    .order('created_at', { ascending: false })
    .returns<OrderRow[]>()
  if (error) throw new Error(`Could not load orders: ${error.message}`)

  return data.map((row) => ({
    id: row.id,
    reference: row.reference,
    status: row.status,
    total: row.total,
    date: row.created_at,
    customer: {
      name: row.name,
      phone: row.phone,
      email: row.email,
      organisation: row.organisation,
      location: row.location,
      instructions: row.instructions,
    },
    items: row.order_items
      .sort((a, b) => a.position - b.position)
      .map((item) => ({
        uid: item.id,
        product: item.product,
        color: item.variants[0]?.color ?? '',
        sizes: item.variants[0]?.sizes ?? {},
        variants: item.variants,
        positions: item.positions,
        designType: item.design_type,
        designNotes: item.design_notes,
        files: item.order_files,
      })),
  }))
}
