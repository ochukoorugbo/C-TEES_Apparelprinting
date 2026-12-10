import { goto } from '$app/navigation'
import { resolve } from '$app/paths'

export type Page = 'home' | 'products' | 'about' | 'contact' | 'cart' | 'admin'

const pages: Page[] = ['products', 'about', 'contact', 'cart', 'admin']

/** Maps a pathname (with or without the base path) to the page it shows. */
export function currentPage(pathname: string): Page {
  const route = pathname.replace(resolve('/'), '').split('/')[0] as Page
  return pages.includes(route) ? route : 'home'
}

/** Navigates to a page; `category` filters the catalogue and `editId` opens a product's configurator. */
export function go(next: Page, category?: string, editId?: string) {
  const path = resolve(next === 'home' ? '/' : `/${next}`)
  const query =
    next === 'products' && editId
      ? `?edit=${encodeURIComponent(editId)}`
      : next === 'products' && category
        ? `?category=${encodeURIComponent(category)}`
        : ''
  // goto scrolls to the top; the global `scroll-behavior: smooth` animates it.
  goto(`${path}${query}`)
}
