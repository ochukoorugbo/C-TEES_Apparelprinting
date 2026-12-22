import { adminProfile, requireAdmin } from '#lib/server/auth.ts'
import { addCategory, CategoryError, deleteCategory, listCategories } from '#lib/server/categories.ts'
import { listOrders, OrderError, setOrderStatus, setPaymentStatus } from '#lib/server/orders.ts'
import { listProducts, parseProductForm, ProductError, saveProduct } from '#lib/server/products.ts'
import { fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async (event) => {
  const admin = await requireAdmin(event)
  const [orders, products, categories] = await Promise.all([listOrders(), listProducts(true), listCategories()])
  return { orders, products, categories, adminEmail: admin.email ?? '', adminName: adminProfile(admin).name }
}

/** Runs an order change, turning OrderErrors into a message on the form. */
async function orderAction(run: () => Promise<void>) {
  try {
    await run()
  } catch (error) {
    if (error instanceof OrderError) return fail(400, { message: error.message })
    console.error('Updating order failed', error)
    return fail(500, { message: "We couldn't update the order. Please try again." })
  }
}

export const actions: Actions = {
  status: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    return orderAction(() => setOrderStatus(String(form.get('id')), String(form.get('status'))))
  },
  payment: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    return orderAction(() => setPaymentStatus(String(form.get('id')), String(form.get('paymentStatus'))))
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
  addCategory: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    try {
      return { addedCategory: await addCategory(String(form.get('name') ?? '')) }
    } catch (error) {
      if (error instanceof CategoryError) return fail(400, { categoryError: error.message })
      console.error('Adding category failed', error)
      return fail(500, { categoryError: "We couldn't add the category. Please try again." })
    }
  },
  deleteCategory: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    try {
      await deleteCategory(String(form.get('name') ?? ''))
    } catch (error) {
      if (error instanceof CategoryError) return fail(400, { categoryError: error.message })
      console.error('Deleting category failed', error)
      return fail(500, { categoryError: "We couldn't delete the category. Please try again." })
    }
  },
  logout: async (event) => {
    await event.locals.supabase.auth.signOut()
    redirect(303, '/admin/login')
  },
}
