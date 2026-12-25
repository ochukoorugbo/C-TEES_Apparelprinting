/** A product category's name. Categories are managed by admins and stored in the database. */
export type Category = string
export type Product = {
  id: string
  name: string
  category: Category
  description: string
  price: number
  image: string
  /** `image` is a photo of the product in that colour; without one the product's own photo is shown. */
  colors: { name: string; hex: string; image?: string }[]
  sizes: string[]
  methods: string[]
  /** Where it can be printed, from its category. Missing on products saved in older carts and orders. */
  positions?: string[]
}
export type ColourVariant = {
  color: string
  sizes: Record<string, number>
}
export type OrderItem = {
  uid: string
  product: Product
  color: string
  sizes: Record<string, number>
  variants?: ColourVariant[]
  positions: string[]
  designType: 'upload' | 'assist'
  files: UploadedFile[]
  designNotes: string
  /** The customer chose to send their artwork after ordering. */
  artworkLater?: boolean
}
/** An artwork file already uploaded to storage; `path` is its location in the artwork bucket. */
export type UploadedFile = { name: string; path: string }
export type Customer = {
  name: string
  phone: string
  email: string
  organisation: string
  location: string
  instructions: string
}
export type OrderStatus = (typeof orderStatuses)[number]
export type PaymentMethod = 'card' | 'transfer'
export type PaymentStatus = 'Paid' | 'Not paid'
/** A status the order reached, and when. */
export type OrderEvent = { status: OrderStatus; date: string }
export type StoredOrder = {
  id: string
  reference: string
  customer: Customer
  /** `total` is what the item cost when it was ordered; prices may have changed since. */
  items: (OrderItem & { total: number })[]
  total: number
  date: string
  status: OrderStatus
  paymentMethod: PaymentMethod | null
  paymentStatus: PaymentStatus
  /** ISO date (YYYY-MM-DD), or null for orders placed before estimates were recorded. */
  estimatedDelivery: string | null
  events: OrderEvent[]
}
/** What a customer sees when tracking an order: no contact details or artwork. */
export type TrackedOrder = {
  reference: string
  date: string
  status: OrderStatus
  paymentMethod: PaymentMethod | null
  paymentStatus: PaymentStatus
  estimatedDelivery: string | null
  total: number
  pieces: number
  items: { name: string; image: string; quantity: number }[]
  events: OrderEvent[]
}
/** Bank account shown to customers who pay by transfer; null until it's configured. */
/** `online`: Paystack is configured, so customers can pay by card or bank transfer. */
export type PaymentOptions = { online: boolean }
export type AdminProduct = Product & { active: boolean }

/** The stages an order moves through, in order, then Cancelled. */
export const orderStatuses = [
  'Order Received',
  'Under Review',
  'Awaiting Customer Approval',
  'In Production',
  'Ready for Delivery',
  'Dispatched',
  'Completed',
  'Cancelled',
] as const
/** The progress timeline customers see (every stage but Cancelled). */
export const progressStages = orderStatuses.filter((s) => s !== 'Cancelled')
/** What each stage means, as told to the customer. */
export const statusDescriptions: Record<OrderStatus, string> = {
  'Order Received': 'We received your order.',
  'Under Review': 'We’re checking your artwork and order specifications.',
  'Awaiting Customer Approval': 'We sent you an artwork proof to approve.',
  'In Production': 'Your artwork is approved and we’re printing your apparel.',
  'Ready for Delivery': 'Your order is packed and ready to go.',
  Dispatched: 'Your order is on its way to you.',
  Completed: 'Your order has been delivered.',
  Cancelled: 'This order was cancelled.',
}
/** Colour group for a status badge: the `status` CSS class it gets. */
export const statusTone = (status: string) =>
  status === 'Completed'
    ? 'done'
    : status === 'Cancelled'
      ? 'cancelled'
      : status === 'Dispatched' || status === 'Ready for Delivery'
        ? 'shipping'
        : status === 'Order Received'
          ? 'new'
          : 'working'
export const paymentMethodLabels: Record<PaymentMethod, string> = { card: 'Card payment', transfer: 'Bank transfer' }
/** The usual print positions: offered when setting up a category, and used where a product has none of its own. */
export const printPositions = ['Front', 'Back', 'Left Chest', 'Left Sleeve', 'Right Sleeve']
export const maxPrintPositions = 12
export const productPositions = (product: Product) => product.positions ?? printPositions
/** An item with today's details of its product, without any print position the product no longer offers. */
export const withProduct = (item: OrderItem, product: Product): OrderItem => ({
  ...item,
  product,
  positions: item.positions.filter((p) => productPositions(product).includes(p)),
})
export const artworkExtensions = ['.png', '.jpg', '.jpeg', '.pdf', '.svg']
export const maxArtworkBytes = 15 * 1024 * 1024
export const printMethods = ['Direct-to-Film (DTF)', 'Screen Printing', 'Embroidery']
export const productImageTypes = ['image/png', 'image/jpeg', 'image/webp']
export const maxProductImageBytes = 5 * 1024 * 1024
/** All photos sent when saving a product. Netlify Functions take about 6 MB a request, less for binary files. */
export const maxProductUploadBytes = 4 * 1024 * 1024

/** Delivery time for an order of this many pieces: within 2 days up to 10 pieces, at least 5 days above. */
export const deliveryEstimate = (pieces: number) => (pieces <= 10 ? { days: 2, label: 'Within 2 days' } : { days: 5, label: 'At least 5 days' })

/** "14 Dec 2026" from an ISO date or timestamp. Plain dates (YYYY-MM-DD) are read as calendar days, not UTC midnight. */
export const shortDate = (value: string) =>
  new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export const money = (value: number) => `₦${Math.round(value).toLocaleString('en-NG')}`

/** The part of an order item that says what was ordered: colours and sizes. */
type ItemQuantities = Pick<OrderItem, 'variants' | 'color' | 'sizes'>

export const itemVariants = (item: ItemQuantities): ColourVariant[] => (item.variants?.length ? item.variants : [{ color: item.color, sizes: item.sizes }])

export const sumSizes = (sizes: Record<string, number>) => Object.values(sizes).reduce((a, b) => a + b, 0)

export const totalQty = (item: ItemQuantities) => itemVariants(item).reduce((total, variant) => total + sumSizes(variant.sizes), 0)

/** The photo of a product in a colour, or its main photo if that colour has none. */
export const colourImage = (product: Product, color: string) => product.colors.find((c) => c.name === color)?.image || product.image

/**
 * The first colour that still needs a photo before a product can be saved. Every colour needs one, except
 * those `saved` without a photo before, so older products can still be edited.
 */
export function colourMissingPhoto<T extends { name: string; image?: string }>(colors: T[], saved: Product['colors']) {
  const key = (name: string) => name.trim().toLowerCase()
  const exempt = new Set(saved.filter((c) => !c.image).map((c) => key(c.name)))
  return colors.find((c) => !c.image && !exempt.has(key(c.name)))
}

/** The photo for an ordered item: its first colour's. */
export const itemImage = (item: ItemQuantities & { product: Product }) => colourImage(item.product, itemVariants(item)[0].color)

export const colourSummary = (item: OrderItem) =>
  itemVariants(item)
    .map((variant) => variant.color)
    .join(', ')

export const quantitySummary = (item: ItemQuantities) =>
  itemVariants(item)
    .map((variant) => {
      const sizes = Object.entries(variant.sizes)
        .filter(([, quantity]) => quantity > 0)
        .map(([size, quantity]) => `${size}: ${quantity}`)
        .join(', ')
      return sizes ? `${variant.color} — ${sizes}` : `${variant.color} — no quantity`
    })
    .join(' · ')

export const printingRate = () => 2000
export const designAssistFee = 5000

/** The most pieces of one colour and size in an order. */
export const maxPerSize = 10_000

/** Money off the apparel price by pieces of one product. Used for pricing and shown on the Products page. */
export const discountTiers = [
  { from: 1, rate: 0 },
  { from: 10, rate: 0.05 },
  { from: 30, rate: 0.1 },
  { from: 50, rate: 0.15 },
]
/** The tiers as shown to customers: "10–29", "50+". */
export const discountBands = discountTiers.map(({ from, rate }, i) => ({
  label: i + 1 < discountTiers.length ? `${from}–${discountTiers[i + 1].from - 1}` : `${from}+`,
  rate,
}))

/** Whether the shop still needs the customer's artwork for this item. */
export const awaitingArtwork = (item: OrderItem) => item.designType === 'upload' && item.files.length === 0

export const itemPricing = (item: OrderItem) => {
  const qty = totalQty(item)
  const product = qty * item.product.price
  const printing = qty * item.positions.length * printingRate()
  const design = item.designType === 'assist' ? designAssistFee : 0
  const discountRate = discountTiers.findLast((tier) => qty >= tier.from)?.rate ?? 0
  const discount = product * discountRate
  return { qty, product, printing, design, discount, total: product + printing + design - discount }
}

/** Sums every pricing line across a set of items. */
export const orderPricing = (items: OrderItem[]) =>
  items.reduce(
    (sum, item) => {
      const price = itemPricing(item)
      return {
        qty: sum.qty + price.qty,
        product: sum.product + price.product,
        printing: sum.printing + price.printing,
        design: sum.design + price.design,
        discount: sum.discount + price.discount,
        total: sum.total + price.total,
      }
    },
    { qty: 0, product: 0, printing: 0, design: 0, discount: 0, total: 0 },
  )

export const orderPieces = (order: { items: OrderItem[] }) => order.items.reduce((sum, item) => sum + totalQty(item), 0)

const beforeProduction: OrderStatus[] = ['Order Received', 'Under Review', 'Awaiting Customer Approval']
/** Statuses of orders that haven't left the shop. */
export const openStatuses: OrderStatus[] = [...beforeProduction, 'In Production', 'Ready for Delivery']

/** Today at the shop, as a calendar date (YYYY-MM-DD). The helpers below use the same format. */
export const shopToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Lagos' }).format(new Date())
export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
export const mondayOf = (date: string) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7))
/** The first and last day of the month a date is in. */
export const monthStart = (date: string) => `${date.slice(0, 7)}-01`
export const monthEnd = (date: string) => addDays(monthStart(addDays(monthStart(date), 31)), -1)
/** "Thursday 24 December" */
export const longDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(',', '')
/** How far ahead a delivery date can be set. */
export const maxDeliveryDays = 365

/** Where an order is, as coloured on the admin's calendar. */
export const calendarStage = (o: StoredOrder) =>
  o.status === 'Cancelled'
    ? 'cancelled'
    : !openStatuses.includes(o.status)
      ? 'sent'
      : o.status === 'Ready for Delivery'
        ? 'ready'
        : o.status === 'In Production'
          ? 'printing'
          : 'waiting'

/** Past its delivery date and not sent out yet. */
export const isLate = (o: StoredOrder) => !!o.estimatedDelivery && o.estimatedDelivery < shopToday() && openStatuses.includes(o.status)
export const needsArtwork = (o: StoredOrder) => beforeProduction.includes(o.status) && o.items.some(awaitingArtwork)
export const needsDesign = (o: StoredOrder) => beforeProduction.includes(o.status) && o.items.some((x) => x.designType === 'assist')
/** Pieces not sent out yet that are due by Sunday, late ones included. */
export const piecesThisWeek = (orders: StoredOrder[]) => {
  const sunday = addDays(mondayOf(shopToday()), 6)
  return orders
    .filter((o) => o.estimatedDelivery && o.estimatedDelivery <= sunday && openStatuses.includes(o.status))
    .reduce((sum, o) => sum + orderPieces(o), 0)
}
/** Something is holding this order up or it's overdue. */
export const needsAction = (o: StoredOrder) => isLate(o) || needsArtwork(o) || needsDesign(o)

/** A WhatsApp chat with a customer. Local Nigerian numbers (0801…) get the country code. */
export const whatsappLink = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, '').replace(/^00/, '')
  return `https://wa.me/${digits.replace(/^0/, '234')}?text=${encodeURIComponent(text)}`
}

export function newItem(product: Product): OrderItem {
  const sizes = () => Object.fromEntries(product.sizes.map((s, i) => [s, i === 0 ? 1 : 0]))
  return {
    uid: `${Date.now()}-${Math.random()}`,
    product,
    color: product.colors[0].name,
    sizes: sizes(),
    variants: [{ color: product.colors[0].name, sizes: sizes() }],
    positions: [productPositions(product).find((p) => p === 'Front') ?? productPositions(product)[0]],
    designType: 'upload',
    files: [],
    designNotes: '',
  }
}

export function readJson<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback
  } catch {
    return fallback
  }
}
