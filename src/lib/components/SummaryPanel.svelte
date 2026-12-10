<script lang="ts">
  import { colourSummary, itemPricing, money, orderPricing, type OrderItem } from '#lib/data.ts'
  import Icon from './Icon.svelte'
  import PriceLines from './PriceLines.svelte'

  let { items, active, remove }: { items: OrderItem[]; active: OrderItem; remove: (uid: string) => void } = $props()

  const all = $derived([...items.filter((x) => x.uid !== active.uid), active])
  const totals = $derived(orderPricing(all))
</script>

<aside class="summary-panel">
  <span class="eyebrow">LIVE ESTIMATE</span>
  <h3>Your Order</h3>
  {#each all as item (item.uid)}
    {@const price = itemPricing(item)}
    <div class="summary-item">
      <img src={item.product.image} alt="" />
      <div>
        <b>{item.product.name}</b>
        <span>{price.qty} {price.qty === 1 ? 'piece' : 'pieces'} · {colourSummary(item)}</span>
        <strong>{money(price.total)}</strong>
      </div>
      {#if all.length > 1}
        <button onclick={() => remove(item.uid)} aria-label="Remove product"><Icon name="trash" /></button>
      {/if}
    </div>
  {/each}
  <PriceLines {totals} />
  <div class="grand-total">
    <span>Estimated total</span>
    <b>{money(totals.total)}</b>
    <small>Final price confirmed after artwork review.</small>
  </div>
</aside>
