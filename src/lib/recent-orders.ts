import { readJson } from './data.ts'

const KEY = 'c-tees-orders'

/** An order placed (or looked up) in this browser: enough to fetch its status from the server. */
export type OrderLookup = { reference: string; email: string }

/** Orders remembered in this browser, newest first. */
export const recentOrders = (): OrderLookup[] => readJson<OrderLookup[]>(KEY, []).filter((x) => x?.reference && x?.email)

/** Remembers an order so it shows under Recent Orders on the Track Order page. */
export function rememberOrder(order: OrderLookup) {
  const rest = recentOrders().filter((x) => x.reference !== order.reference)
  localStorage.setItem(KEY, JSON.stringify([order, ...rest].slice(0, 20)))
}
