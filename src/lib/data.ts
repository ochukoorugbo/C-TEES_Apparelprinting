export type Category = 'T-shirts' | 'Polo Shirts' | 'Hats & Caps'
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
export type StoredOrder = {
  id: string
  reference: string
  customer: Customer
  items: OrderItem[]
  total: number
  date: string
  status: string
}
export type AdminProduct = Product & { active: boolean }

export const categories: Category[] = ['T-shirts', 'Polo Shirts', 'Hats & Caps']
export const orderStatuses = ['New', 'Under review', 'Confirmed', 'Completed'] as const
export const printPositions = ['Front', 'Back', 'Left Chest', 'Left Sleeve', 'Right Sleeve']
export const artworkExtensions = ['.png', '.jpg', '.jpeg', '.pdf', '.svg']
export const maxArtworkBytes = 15 * 1024 * 1024
export const printMethods = ['Direct-to-Film (DTF)', 'Screen Printing', 'Embroidery']
export const productImageTypes = ['image/png', 'image/jpeg', 'image/webp']
export const maxProductImageBytes = 5 * 1024 * 1024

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
        product: sum.product + price.product,
        printing: sum.printing + price.printing,
        design: sum.design + price.design,
        discount: sum.discount + price.discount,
        total: sum.total + price.total,
      }
    },
    { product: 0, printing: 0, design: 0, discount: 0, total: 0 },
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
