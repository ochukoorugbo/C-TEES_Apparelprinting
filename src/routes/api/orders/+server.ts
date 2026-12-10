import { createOrder, OrderError, type OrderRequest } from '#lib/server/orders.ts'
import { error, json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

export const POST: RequestHandler = async ({ request }) => {
  const body = (await request.json().catch(() => error(400, 'Expected JSON.'))) as OrderRequest
  try {
    return json(await createOrder(body), { status: 201 })
  } catch (e) {
    if (e instanceof OrderError) error(400, e.message)
    console.error(e)
    error(500, 'We could not save your order. Please try again.')
  }
}
