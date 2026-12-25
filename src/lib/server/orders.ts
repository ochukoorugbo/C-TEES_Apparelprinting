import {
  addDays,
  deliveryEstimate,
  itemImage,
  maxDeliveryDays,
  openStatuses,
  shopToday,
  orderPricing,
  orderStatuses,
  itemPricing,
  maxPerSize,
  productPositions,
  type ColourVariant,
  type Customer,
  type OrderEvent,
  type OrderItem,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type StoredOrder,
  type TrackedOrder,
  type UploadedFile,
} from '#lib/data.ts'
import { paymentOptions } from './payments.ts'
import { activeProductsById } from './products.ts'
import { ARTWORK_BUCKET, db } from './supabase.ts'

/** What the browser sends. Prices and product details are never taken from here. */
export type OrderRequest = {
  customer: Customer
  paymentMethod: PaymentMethod | null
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
            return [size, Number.isInteger(qty) && qty >= 0 && qty <= maxPerSize ? qty : 0]
          }),
        ),
      }))
    const positions = productPositions(product).filter((p) => raw.positions?.includes(p))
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

/** Today plus `days`, as a calendar date (YYYY-MM-DD) in Nigeria. */
const lagosDate = (days: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date(Date.now() + days * 86_400_000))

/** The chosen payment method. Null only while Paystack isn't configured: the shop then arranges payment itself. */
function validatePaymentMethod(value: unknown): PaymentMethod | null {
  if (!paymentOptions().online) return null
  if (value === 'card' || value === 'transfer') return value
  throw new OrderError('Choose a payment method.')
}

export type CreatedOrder = {
  id: string
  reference: string
  email: string
  total: number
  paymentMethod: PaymentMethod | null
  estimatedDelivery: string
  customer: Customer
  items: OrderItem[]
}

/** Validates, prices and saves an order. Returns its reference and the server-calculated total. */
export async function createOrder(request: OrderRequest): Promise<CreatedOrder> {
  const customer = validateCustomer(request?.customer)
  const paymentMethod = validatePaymentMethod(request?.paymentMethod)
  const items = await validateItems(request?.items)
  // Files are uploaded by the browser straight to storage, so make sure each one really arrived.
  const paths = items.flatMap((item) => item.files.map((f) => f.path))
  const found = await Promise.all(paths.map((path) => db.storage.from(ARTWORK_BUCKET).exists(path)))
  if (found.some((r) => !r.data)) throw new OrderError('One of your artwork files didn’t finish uploading. Please remove it and upload it again.')
  const totals = orderPricing(items)
  const rounded = Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, Math.round(v)])) as typeof totals
  const estimatedDelivery = lagosDate(deliveryEstimate(totals.qty).days)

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
        payment_method: paymentMethod,
        estimated_delivery: estimatedDelivery,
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
    const { error: eventError } = await db.from('order_events').insert({ order_id: order.id, status: 'Order Received' })
    if (eventError) throw eventError
  } catch (error) {
    // No transactions through the REST API: remove the half-saved order (items cascade).
    await db.from('orders').delete().eq('id', order.id)
    throw new Error(`Could not save order: ${(error as Error).message}`)
  }

  return { id: order.id, reference: order.reference, email: customer.email, total: rounded.total, paymentMethod, estimatedDelivery, customer, items }
}

/** Moves an order to a new stage and records when, for the customer's timeline. Returns who to tell. */
export async function setOrderStatus(id: string, status: string): Promise<{ id: string; reference: string; name: string; email: string; status: OrderStatus }> {
  if (!(orderStatuses as readonly string[]).includes(status)) throw new OrderError('Unknown status.')
  const { data, error } = await db.from('orders').update({ status }).eq('id', id).select('reference, name, email')
  if (error) throw new Error(error.message)
  if (!data.length) throw new OrderError('That order no longer exists.')
  const { error: eventError } = await db.from('order_events').insert({ order_id: id, status })
  if (eventError) throw new Error(eventError.message)
  return { id, ...data[0], status: status as OrderStatus }
}

/** Marks an order paid or unpaid by hand, for payments made outside Paystack. */
export async function setPaymentStatus(id: string, status: string) {
  if (status !== 'Paid' && status !== 'Not paid') throw new OrderError('Unknown payment status.')
  const { error } = await db
    .from('orders')
    .update({ payment_status: status, paid_at: status === 'Paid' ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

/** Changes the delivery date the customer sees on Track Order. Only for orders that haven't been sent. */
export async function setDeliveryDate(id: string, date: string) {
  // Dates such as 31 February roll over when parsed, so they don't come back the same.
  const time = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T00:00:00Z`) : NaN
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date) throw new OrderError('Choose a valid delivery date.')
  if (date < shopToday()) throw new OrderError('The delivery date can’t be in the past.')
  if (date > addDays(shopToday(), maxDeliveryDays)) throw new OrderError('The delivery date can be up to a year from now.')
  const { data, error } = await db.from('orders').update({ estimated_delivery: date }).eq('id', id).in('status', openStatuses).select('id')
  if (error) throw new Error(error.message)
  if (!data.length) throw new OrderError('This order has been sent or cancelled, so its delivery date can’t change. Refresh the page to see it.')
}

export type OrderSummary = {
  reference: string
  name: string
  email: string
  total: number
  paymentMethod: PaymentMethod | null
  paymentStatus: PaymentStatus
  estimatedDelivery: string | null
  items: Pick<OrderItem, 'product' | 'variants' | 'color' | 'sizes'>[]
}

/** A saved order's details, for the emails sent after it was placed. */
export async function orderSummary(id: string): Promise<OrderSummary> {
  const { data, error } = await db
    .from('orders')
    .select('reference, name, email, total, payment_method, payment_status, estimated_delivery, order_items(position, product, variants)')
    .eq('id', id)
    .single()
    .overrideTypes<
      Pick<OrderRow, 'reference' | 'name' | 'email' | 'total' | 'payment_method' | 'payment_status' | 'estimated_delivery' | 'order_items'>,
      { merge: false }
    >()
  if (error) throw new Error(`Could not load the order: ${error.message}`)
  return {
    reference: data.reference,
    name: data.name,
    email: data.email,
    total: data.total,
    paymentMethod: data.payment_method,
    paymentStatus: data.payment_status,
    estimatedDelivery: data.estimated_delivery,
    items: data.order_items
      .sort((a, b) => a.position - b.position)
      .map(({ product, variants }) => ({ product, variants, color: variants[0]?.color ?? '', sizes: variants[0]?.sizes ?? {} })),
  }
}

const sortEvents = (events: { status: OrderStatus; created_at: string }[]): OrderEvent[] =>
  events.map((e) => ({ status: e.status, date: e.created_at })).sort((a, b) => a.date.localeCompare(b.date))

type TrackRow = {
  id: string
  reference: string
  email: string
  status: OrderStatus
  payment_method: PaymentMethod | null
  payment_status: PaymentStatus
  estimated_delivery: string | null
  total: number
  created_at: string
  order_items: { position: number; product: OrderItem['product']; variants: ColourVariant[]; quantity: number }[]
  order_events: { status: OrderStatus; created_at: string }[]
}

/**
 * Orders a customer may see: each must match both its reference and the email it was placed with.
 * Returns them in the order asked for, skipping any that don't match.
 */
export async function trackOrders(lookups: { reference: string; email: string }[]): Promise<(TrackedOrder & { id: string; email: string })[]> {
  const wanted = lookups
    .filter((x) => typeof x?.reference === 'string' && typeof x?.email === 'string')
    .map((x) => ({ reference: x.reference.trim().toUpperCase(), email: x.email.trim().toLowerCase() }))
    .filter((x) => /^[A-Z0-9-]{4,40}$/.test(x.reference) && x.email)
    .slice(0, 30)
  if (!wanted.length) return []
  const { data, error } = await db
    .from('orders')
    .select(
      'id, reference, email, status, payment_method, payment_status, estimated_delivery, total, created_at, order_items(position, product, variants, quantity), order_events(status, created_at)',
    )
    .in('reference', [...new Set(wanted.map((x) => x.reference))])
    .returns<TrackRow[]>()
  if (error) throw new Error(`Could not load orders: ${error.message}`)

  return wanted.flatMap(({ reference, email }) => {
    const row = data.find((r) => r.reference === reference && r.email.trim().toLowerCase() === email)
    if (!row) return []
    const items = row.order_items
      .sort((a, b) => a.position - b.position)
      .map((item) => ({ name: item.product.name, image: itemImage({ ...item, color: '', sizes: {} }), quantity: item.quantity }))
    return [
      {
        id: row.id,
        email: row.email,
        reference: row.reference,
        date: row.created_at,
        status: row.status,
        paymentMethod: row.payment_method,
        paymentStatus: row.payment_status,
        estimatedDelivery: row.estimated_delivery,
        total: row.total,
        pieces: items.reduce((sum, item) => sum + item.quantity, 0),
        items,
        events: sortEvents(row.order_events),
      },
    ]
  })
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
  payment_method: PaymentMethod | null
  payment_status: PaymentStatus
  estimated_delivery: string | null
  order_events: { status: OrderStatus; created_at: string }[]
  order_items: {
    id: string
    position: number
    product: OrderItem['product']
    variants: ColourVariant[]
    positions: string[]
    design_type: 'upload' | 'assist'
    design_notes: string
    total: number
    order_files: UploadedFile[]
  }[]
}

/** All orders, newest first, shaped for the admin page. */
export async function listOrders(): Promise<StoredOrder[]> {
  const { data, error } = await db
    .from('orders')
    .select(
      '*, order_items(id, position, product, variants, positions, design_type, design_notes, total, order_files(name, path)), order_events(status, created_at)',
    )
    .order('created_at', { ascending: false })
    .returns<OrderRow[]>()
  if (error) throw new Error(`Could not load orders: ${error.message}`)

  return data.map((row) => ({
    id: row.id,
    reference: row.reference,
    status: row.status as OrderStatus,
    total: row.total,
    date: row.created_at,
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    estimatedDelivery: row.estimated_delivery,
    events: sortEvents(row.order_events),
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
        total: item.total,
      })),
  }))
}
