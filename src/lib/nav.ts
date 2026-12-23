import { goto } from '$app/navigation'
import { resolve } from '$app/paths'

export type Page = 'home' | 'products' | 'about' | 'contact' | 'track' | 'cart' | 'admin'

const pages: Page[] = ['products', 'about', 'contact', 'track', 'cart', 'admin']

/** Maps a pathname (with or without the base path) to the page it shows. */
export function currentPage(pathname: string): Page {
  const route = pathname.replace(resolve('/'), '').split('/')[0] as Page
  return pages.includes(route) ? route : 'home'
}

/** Opens the order at Your details, with everything in the cart. */
export const goToCheckout = () => goto(`${resolve('/products')}?checkout`)

/**
 * Navigates to a page; `category` filters the catalogue, `editId` opens a product's configurator
 * and `orderRef` opens an order on the Track Order page.
 */
export function go(next: Page, category?: string, editId?: string, orderRef?: string) {
  const path = resolve(next === 'home' ? '/' : `/${next}`)
  const query =
    next === 'track' && orderRef
      ? `?ref=${encodeURIComponent(orderRef)}`
      : next === 'products' && editId
        ? `?edit=${encodeURIComponent(editId)}`
        : next === 'products' && category
          ? `?category=${encodeURIComponent(category)}`
          : ''
  // goto scrolls to the top; the global `scroll-behavior: smooth` animates it.
  goto(`${path}${query}`)
}
