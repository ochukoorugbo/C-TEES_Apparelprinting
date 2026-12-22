/** A product category's name. Categories are managed by admins and stored in the database. */
export type Category = string
export type Product = {
  id: string
  name: string
  category: Category
  description: string
  price: number
  image: string
  colors: { name: string; hex: string }[]
  sizes: string[]
  methods: string[]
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
  items: OrderItem[]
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
export const printPositions = ['Front', 'Back', 'Left Chest', 'Left Sleeve', 'Right Sleeve']
export const artworkExtensions = ['.png', '.jpg', '.jpeg', '.pdf', '.svg']
export const maxArtworkBytes = 15 * 1024 * 1024
export const printMethods = ['Direct-to-Film (DTF)', 'Screen Printing', 'Embroidery']
export const productImageTypes = ['image/png', 'image/jpeg', 'image/webp']
export const maxProductImageBytes = 5 * 1024 * 1024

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

export const itemVariants = (item: OrderItem): ColourVariant[] =>
  item.variants?.length ? item.variants : [{ color: item.color, sizes: item.sizes }]

export const sumSizes = (sizes: Record<string, number>) => Object.values(sizes).reduce((a, b) => a + b, 0)

export const totalQty = (item: OrderItem) => itemVariants(item).reduce((total, variant) => total + sumSizes(variant.sizes), 0)

export const colourSummary = (item: OrderItem) => itemVariants(item).map((variant) => variant.color).join(', ')

export const quantitySummary = (item: OrderItem) =>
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

export const itemPricing = (item: OrderItem) => {
  const qty = totalQty(item)
  const product = qty * item.product.price
  const printing = qty * item.positions.length * printingRate()
  const design = item.designType === 'assist' ? designAssistFee : 0
  const discountRate = qty >= 50 ? 0.15 : qty >= 30 ? 0.1 : qty >= 10 ? 0.05 : 0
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

export function newItem(product: Product): OrderItem {
  const sizes = () => Object.fromEntries(product.sizes.map((s, i) => [s, i === 0 ? 1 : 0]))
  return {
    uid: `${Date.now()}-${Math.random()}`,
    product,
    color: product.colors[0].name,
    sizes: sizes(),
    variants: [{ color: product.colors[0].name, sizes: sizes() }],
    positions: ['Front'],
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
