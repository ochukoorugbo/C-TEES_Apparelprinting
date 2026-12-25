import { readJson, withProduct, type OrderItem, type Product } from './data'

const KEY = 'c-tees-cart'
const DRAFTS_KEY = 'c-tees-drafts'

/**
 * The shopping cart, shared across routes and persisted to localStorage.
 * Items are replaced, never mutated in place, so `items` is raw state.
 */
class Cart {
  items = $state.raw<OrderItem[]>(typeof localStorage !== 'undefined' ? load(KEY) : [])

  set(items: OrderItem[]) {
    this.items = items
    localStorage.setItem(KEY, JSON.stringify(items))
  }

  /** Adds a finished item, or replaces the saved copy of it. Its draft is no longer needed. */
  save(item: OrderItem) {
    this.set(withItem(this.items, item))
    drafts.clear(item.uid)
  }

  remove(uid: string) {
    this.set(this.items.filter((item) => item.uid !== uid))
    drafts.clear(uid)
  }

  /** Brings saved items up to date with the catalogue, so totals use today's prices. */
  refresh(products: Product[]) {
    if (!this.items.length) return
    this.set(this.items.map((item) => withProduct(item, products.find((p) => p.id === item.product.id) ?? item.product)))
  }
}

/** Unfinished choices, one per product, kept until the customer finishes the design step. */
export const drafts = {
  find: (productId: string) => load(DRAFTS_KEY).find((item) => item.product.id === productId),
  save(item: OrderItem) {
    const others = load(DRAFTS_KEY).filter((x) => x.product.id !== item.product.id)
    localStorage.setItem(DRAFTS_KEY, JSON.stringify([...others, item]))
  },
  clear(uid: string) {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(load(DRAFTS_KEY).filter((x) => x.uid !== uid)))
  },
}

export const cart = new Cart()

/** `items` with `item` in it: in its old place if it was there, otherwise at the end. */
export const withItem = (items: OrderItem[], item: OrderItem) =>
  items.some((x) => x.uid === item.uid) ? items.map((x) => (x.uid === item.uid ? item : x)) : [...items, item]

/** Reads saved items, dropping file names saved by older versions that never uploaded the file. */
function load(key: string): OrderItem[] {
  return readJson<OrderItem[]>(key, []).map((item) => ({
    ...item,
    files: (item.files ?? []).filter((f) => typeof f === 'object' && f !== null && 'path' in f),
  }))
}
