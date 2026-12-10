import { orderStatuses } from '#lib/data.ts'
import { adminProfile, requireAdmin } from '#lib/server/auth.ts'
import { listOrders } from '#lib/server/orders.ts'
import { listProducts, parseProductForm, ProductError, saveProduct } from '#lib/server/products.ts'
import { db } from '#lib/server/supabase.ts'
import { fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async (event) => {
  const admin = await requireAdmin(event)
  const [orders, products] = await Promise.all([listOrders(), listProducts(true)])
  return { orders, products, adminEmail: admin.email ?? '', adminName: adminProfile(admin).name }
}

export const actions: Actions = {
  status: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    const id = String(form.get('id'))
    const status = String(form.get('status'))
    if (!(orderStatuses as readonly string[]).includes(status)) return fail(400, { message: 'Unknown status.' })
    const { error } = await db.from('orders').update({ status }).eq('id', id)
    if (error) return fail(500, { message: error.message })
  },
  product: async (event) => {
    await requireAdmin(event)
    try {
      const id = await saveProduct(parseProductForm(await event.request.formData()))
      return { savedProduct: id }
    } catch (error) {
      if (error instanceof ProductError) return fail(400, { productError: error.message })
      console.error('Saving product failed', error)
      return fail(500, { productError: "We couldn't save the product. Please try again." })
    }
  },
  logout: async (event) => {
    await event.locals.supabase.auth.signOut()
    redirect(303, '/admin/login')
  },
}
