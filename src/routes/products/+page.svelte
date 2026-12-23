<script lang="ts" module>
  import type { PaymentOptions, Product } from '#lib/data.ts'

  type Catalogue = { products: Product[]; categories: string[]; payment: PaymentOptions }
  // Kept while the site is open, so coming back to this page shows products straight away.
  let lastCatalogue: Catalogue | null = null
</script>

<script lang="ts">
  import { afterNavigate } from '$app/navigation'
  import { page } from '$app/state'
  import { cart } from '#lib/cart.svelte.ts'
  import Button from '#lib/components/Button.svelte'
  import Configurator from '#lib/components/Configurator.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import ProductCard from '#lib/components/ProductCard.svelte'
  import { discountBands } from '#lib/data.ts'
  import { go } from '#lib/nav.ts'

  const LOAD_TIMEOUT = 12_000

  let catalogue = $state.raw<Catalogue | null>(lastCatalogue)
  let loadFailed = $state(false)
  let filter = $state('All Products')
  let selected = $state.raw<Product | null>(null)
  let checkout = $state(false)

  const products = $derived(catalogue?.products ?? [])
  // Only categories with something in them, so no filter shows an empty catalogue.
  const categories = $derived((catalogue?.categories ?? []).filter((c) => products.some((p) => p.category === c)))
  const filters = $derived(['All Products', ...categories])
  const filtered = $derived(filter === 'All Products' ? products : products.filter((p) => p.category === filter))

  // The query string sets the starting view; every navigation (including clicking
  // "Products" while already here) resets it, closing an open configurator.
  function showFromUrl(url: { searchParams: { get(name: string): string | null; has(name: string): boolean } }) {
    const category = url.searchParams.get('category')
    filter = category && products.some((p) => p.category === category) ? category : 'All Products'
    checkout = url.searchParams.has('checkout')
    selected = checkout
      ? (products.find((p) => cart.items.some((item) => item.product.id === p.id)) ?? null)
      : (products.find((p) => p.id === url.searchParams.get('edit')) ?? null)
  }

  async function load() {
    loadFailed = false
    try {
      const response = await fetch('/api/products', { signal: AbortSignal.timeout(LOAD_TIMEOUT) })
      if (!response.ok) throw new Error(`Products: ${response.status}`)
      const first = !catalogue
      catalogue = lastCatalogue = (await response.json()) as Catalogue
      cart.refresh(catalogue.products)
      if (first) showFromUrl(page.url)
    } catch {
      loadFailed = !catalogue
    }
  }
  load()

  afterNavigate(({ to }) => {
    if (to?.url && catalogue) showFromUrl(to.url)
  })

  const customise = (product: Product) => {
    checkout = false
    selected = product
  }
</script>

{#if selected && catalogue}
  {#key `${selected.id}-${checkout}`}
    <Configurator initial={selected} payment={catalogue.payment} {checkout} exit={() => (selected = null)} />
  {/key}
{:else}
  <main>
    <section class="page-hero compact products-hero">
      <div class="shell">
        <span class="eyebrow">OUR PRODUCTS</span>
        <h1>Find What You Need</h1>
        <p>Select a product to begin. You can combine T-shirts, polos and caps in one order.</p>
        {#if cart.items.length > 0}
          <button class="saved-order" onclick={() => go('cart')}>
            {cart.items.length} item {cart.items.length === 1 ? 'type' : 'types'} in your order · View cart <Icon name="arrow" />
          </button>
        {/if}
      </div>
    </section>
    <section class="section shell catalogue">
      {#if catalogue}
        <div class="filter-bar">
          {#each filters as x (x)}
            <button class={filter === x ? 'active' : ''} aria-pressed={filter === x} onclick={() => (filter = x)}>{x}</button>
          {/each}
        </div>
        <div class="product-grid">
          {#each filtered as p (p.id)}
            <ProductCard product={p} {customise} />
          {/each}
        </div>
      {:else if loadFailed}
        <div class="load-failed" role="alert">
          <h2>Products didn’t load</h2>
          <p>Check your connection and try again.</p>
          <Button onclick={load}>Try again</Button>
        </div>
      {:else}
        <p class="loading-note" role="status">Loading products…</p>
        <div class="product-grid" aria-hidden="true">
          {#each { length: 3 } as _, i (i)}
            <div class="product-card product-skeleton">
              <div></div>
              <span></span><span></span>
            </div>
          {/each}
        </div>
      {/if}
      <section class="pricing-note">
        <div>
          <span>ORDER MORE, SAVE MORE</span>
          <h2>Simple quantity discounts</h2>
          <p>Off the apparel price, per product.</p>
        </div>
        {#each discountBands as band (band.label)}
          <div><b>{band.label}</b><span>{band.rate ? `Save ${Math.round(band.rate * 100)}%` : 'Standard pricing'}</span></div>
        {/each}
      </section>
    </section>
  </main>
{/if}
