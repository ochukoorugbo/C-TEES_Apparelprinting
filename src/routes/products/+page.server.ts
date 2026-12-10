import { listProducts } from '#lib/server/products.ts'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async () => ({ products: await listProducts() })
