<script lang="ts">
  import { afterNavigate } from '$app/navigation'
  import { page } from '$app/state'
  import { cart } from '#lib/cart.svelte.ts'
  import Configurator from '#lib/components/Configurator.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import ProductCard from '#lib/components/ProductCard.svelte'
  import type { Product } from '#lib/data.ts'

  let { data } = $props()
  const products = $derived(data.products)

  // Only categories with something in them, so no filter shows an empty catalogue.
  const categories = $derived(data.categories.filter((c) => data.products.some((p) => p.category === c)))
  const filters = $derived(['All Products', ...categories])
  const fromUrl = (url: { searchParams: { get(name: string): string | null } }) => {
    const category = url.searchParams.get('category')
    return {
      filter: category && data.products.some((p) => p.category === category) ? category : 'All Products',
      selected: data.products.find((product) => product.id === url.searchParams.get('edit')) || null,
    }
  }

  // The query string sets the starting view; every navigation (including clicking
  // "Products" while already here) resets it, closing an open configurator.
  const start = () => fromUrl(page.url)
  let filter = $state(start().filter)
  let selected = $state<Product | null>(start().selected)
  afterNavigate(({ to }) => {
    if (!to?.url) return
    ;({ filter, selected } = fromUrl(to.url))
  })
  const filtered = $derived(filter === 'All Products' ? products : products.filter((p) => p.category === filter))
</script>

{#if selected}
  {#key selected.id}
    <Configurator initial={selected} payment={data.payment} exit={() => (selected = null)} />
  {/key}
{:else}
  <main>
    <section class="page-hero compact products-hero">
      <div class="shell">
        <span class="eyebrow">OUR PRODUCTS</span>
        <h1>Find What You Need</h1>
        <p>Select a product to begin. You can combine T-shirts, polos and caps in one order.</p>
        {#if cart.items.length > 0}
          <button class="saved-order" onclick={() => (selected = products.find((p) => p.id === cart.items[0].product.id) ?? null)}>
            {cart.items.length} item {cart.items.length === 1 ? 'type' : 'types'} in your order · Continue <Icon name="arrow" />
          </button>
        {/if}
      </div>
    </section>
    <section class="section shell catalogue">
      <div class="filter-bar">
        {#each filters as x (x)}
          <button class={filter === x ? 'active' : ''} onclick={() => (filter = x)}>{x}</button>
        {/each}
      </div>
      <div class="product-grid">
        {#each filtered as p (p.id)}
          <ProductCard product={p} customise={(x) => (selected = x)} />
        {/each}
      </div>
      <section class="pricing-note">
        <div><span>ORDER MORE, SAVE MORE</span><h2>Simple quantity discounts</h2></div>
        <div><b>1–9</b><span>Standard pricing</span></div>
        <div><b>10–49</b><span>Save 5%</span></div>
        <div><b>50+</b><span>Save 10% </span></div>
      </section>
    </section>
  </main>
{/if}
