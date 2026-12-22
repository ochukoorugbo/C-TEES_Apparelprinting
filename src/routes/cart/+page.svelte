<script lang="ts">
  import { cart } from '#lib/cart.svelte.ts'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import PriceLines from '#lib/components/PriceLines.svelte'
  import RemoveItemModal from '#lib/components/RemoveItemModal.svelte'
  import { colourSummary, itemPricing, money, orderPricing, quantitySummary, type OrderItem } from '#lib/data.ts'
  import { go } from '#lib/nav.ts'

  let removing = $state.raw<OrderItem | null>(null)
  const items = $derived(cart.items)
  const totals = $derived(orderPricing(items))
</script>

<main class="cart-page">
  <section class="page-hero compact">
    <div class="shell">
      <span class="eyebrow">YOUR ORDER</span>
      <h1>Cart &amp; Order Summary</h1>
      <p>Review your configured products and estimated pricing before completing your order.</p>
    </div>
  </section>
  <section class="section shell cart-layout">
    <div class="cart-items">
      <div class="cart-title">
        <div>
          <h2>Your products</h2>
          <p>{items.length} configured {items.length === 1 ? 'product' : 'products'}</p>
        </div>
        {#if items.length > 0}<button onclick={() => go('products')}>+ Add another product</button>{/if}
      </div>
      {#each items as item (item.uid)}
        {@const price = itemPricing(item)}
        <article class="cart-item">
          <img src={item.product.image} alt={item.product.name} />
          <div class="cart-item-main">
            <span>{item.product.category}</span>
            <h3>{item.product.name}</h3>
            <div class="cart-specs">
              <p><b>Colours</b>{colourSummary(item)}</p>
              <p><b>Quantity</b>{price.qty} pieces</p>
              <p><b>Size distribution</b>{quantitySummary(item)}</p>
              <p><b>Print positions</b>{item.positions.join(', ')}</p>
            </div>
            <div class="cart-item-actions">
              <button onclick={() => go('products', undefined, item.product.id)}>Edit configuration</button>
              <button onclick={() => (removing = item)}><Icon name="trash" /> Remove</button>
            </div>
          </div>
          <strong>{money(price.total)}</strong>
        </article>
      {:else}
        <div class="cart-empty">
          <div><Icon name="cart" /></div>
          <h2>Your cart is empty</h2>
          <p>Customise a product and reach the order summary to add it here.</p>
          <Button onclick={() => go('products')}>Explore Products</Button>
        </div>
      {/each}
    </div>
    {#if items.length > 0}
      <aside class="cart-totals">
        <span class="eyebrow">ESTIMATED TOTAL</span>
        <h2>Order Summary</h2>
        <PriceLines {totals} />
        <div class="cart-grand-total">
          <span>Estimated total</span>
          <b>{money(totals.total)}</b>
          <small>Final pricing is confirmed after artwork review.</small>
        </div>
        <Button onclick={() => go('products', undefined, items[0].product.id)}>Continue to Checkout <Icon name="arrow" /></Button>
        <button class="continue-shopping" onclick={() => go('products')}>Continue shopping</button>
      </aside>
    {/if}
  </section>
</main>

{#if removing}
  <RemoveItemModal item={removing} remove={(uid) => cart.remove(uid)} close={() => (removing = null)} />
{/if}
