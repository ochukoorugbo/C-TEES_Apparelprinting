import { readJson, type OrderItem } from './data'

const KEY = 'c-tees-cart'

/**
 * The shopping cart, shared across routes and persisted to localStorage.
 * Items are replaced, never mutated in place, so `items` is raw state.
 */
class Cart {
  items = $state.raw<OrderItem[]>(typeof localStorage !== 'undefined' ? load() : [])

  set(items: OrderItem[]) {
    this.items = items
    localStorage.setItem(KEY, JSON.stringify(items))
  }

  remove(uid: string) {
    this.set(this.items.filter((item) => item.uid !== uid))
  }
}

export const cart = new Cart()

/** Reads the saved cart, dropping file names saved by older versions that never uploaded the file. */
function load(): OrderItem[] {
  return readJson<OrderItem[]>(KEY, []).map((item) => ({
    ...item,
    files: (item.files ?? []).filter((f) => typeof f === 'object' && f !== null && 'path' in f),
  }))
}
