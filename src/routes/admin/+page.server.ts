import { requireAdmin } from '#lib/server/auth.ts'
import { addCategory, CategoryError, deleteCategory, listCategories, setCategoryPositions } from '#lib/server/categories.ts'
import { emailsCustomers, sendStatusEmail } from '#lib/server/email.ts'
import { listOrders, OrderError, setDeliveryDate, setOrderStatus, setPaymentStatus } from '#lib/server/orders.ts'
import { listProducts, parseProductForm, ProductError, saveProduct, setProductActive } from '#lib/server/products.ts'
import { fail, redirect } from '@sveltejs/kit'
import type { Actions, PageServerLoad } from './$types'

export const load: PageServerLoad = async (event) => {
  await requireAdmin(event)
  const loading = listCategories()
  const [orders, products, categories] = await Promise.all([listOrders(), listProducts(true, loading), loading])
  return { orders, products, categories, emailsCustomers }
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
    return orderAction(async () => {
      const order = await setOrderStatus(String(form.get('id')), String(form.get('status')))
      await sendStatusEmail(order, event.url.origin)
    })
  },
  payment: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    return orderAction(() => setPaymentStatus(String(form.get('id')), String(form.get('paymentStatus'))))
  },
  deliveryDate: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    return orderAction(() => setDeliveryDate(String(form.get('id')), String(form.get('date'))))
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
  productVisibility: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    try {
      await setProductActive(String(form.get('id')), form.get('active') === 'on')
    } catch (error) {
      if (error instanceof ProductError) return fail(400, { productError: error.message })
      console.error('Changing product visibility failed', error)
      return fail(500, { productError: "We couldn't change the product. Please try again." })
    }
  },
  addCategory: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    try {
      return { addedCategory: await addCategory(String(form.get('name') ?? ''), form.getAll('positions').map(String)) }
    } catch (error) {
      if (error instanceof CategoryError) return fail(400, { categoryError: error.message })
      console.error('Adding category failed', error)
      return fail(500, { categoryError: "We couldn't add the category. Please try again." })
    }
  },
  categoryPositions: async (event) => {
    await requireAdmin(event)
    const form = await event.request.formData()
    try {
      await setCategoryPositions(String(form.get('name') ?? ''), form.getAll('positions').map(String))
    } catch (error) {
      if (error instanceof CategoryError) return fail(400, { categoryError: error.message })
      console.error('Changing print positions failed', error)
      return fail(500, { categoryError: "We couldn't save the print positions. Please try again." })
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
