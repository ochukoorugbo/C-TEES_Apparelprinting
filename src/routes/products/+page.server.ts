import { listCategories } from '#lib/server/categories.ts'
import { paymentOptions } from '#lib/server/payments.ts'
import { listProducts } from '#lib/server/products.ts'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async () => {
  const [products, categories] = await Promise.all([listProducts(), listCategories()])
  return { products, categories, payment: paymentOptions() }
}
