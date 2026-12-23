import { listCategories } from '#lib/server/categories.ts'
import { paymentOptions } from '#lib/server/payments.ts'
import { listProducts } from '#lib/server/products.ts'
import { error, json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

/** The catalogue. Fetched by the Products page after it opens, so the page never waits on the database to appear. */
export const GET: RequestHandler = async () => {
  try {
    const [products, categories] = await Promise.all([listProducts(), listCategories()])
    return json({ products, categories, payment: paymentOptions() })
  } catch (e) {
    console.error(e)
    error(503, 'We couldn’t load our products.')
  }
}
