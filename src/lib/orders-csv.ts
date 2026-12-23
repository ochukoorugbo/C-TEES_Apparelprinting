import { orderPieces, paymentMethodLabels, type StoredOrder } from './data.ts'

const columns: [string, (o: StoredOrder) => string | number][] = [
  ['Reference', (o) => o.reference],
  ['Placed', (o) => o.date.slice(0, 10)],
  ['Due', (o) => o.estimatedDelivery ?? ''],
  ['Status', (o) => o.status],
  ['Payment', (o) => o.paymentStatus],
  ['Payment method', (o) => (o.paymentMethod ? paymentMethodLabels[o.paymentMethod] : '')],
  ['Total (NGN)', (o) => o.total],
  ['Pieces', orderPieces],
  ['Products', (o) => o.items.map((x) => x.product.name).join('; ')],
  ['Customer', (o) => o.customer.name],
  ['Organisation', (o) => o.customer.organisation],
  ['Phone', (o) => o.customer.phone],
  ['Email', (o) => o.customer.email],
  ['Delivery location', (o) => o.customer.location],
  ['Customer note', (o) => o.customer.instructions],
]

/** Customers type some of this, so text that a spreadsheet would run as a formula is made plain. Phone numbers are left alone. */
const cell = (value: string | number) => {
  const text = String(value)
  const safe = /^[=+\-@\t\r]/.test(text) && !/^\+?[\d\s()-]+$/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export const ordersCsv = (orders: StoredOrder[]) =>
  [columns.map(([title]) => cell(title)), ...orders.map((o) => columns.map(([, value]) => cell(value(o))))].map((row) => row.join(',')).join('\r\n')

/** Downloads the orders as a file that Excel and Google Sheets open. */
export function downloadOrders(orders: StoredOrder[]) {
  // The first character tells Excel the file is UTF-8, so names with accents come out right.
  const url = URL.createObjectURL(new Blob(['\uFEFF', ordersCsv(orders)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `c-tees-orders-${new Date().toLocaleDateString('en-CA')}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
