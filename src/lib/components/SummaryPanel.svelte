<script lang="ts">
  import { colourSummary, deliveryEstimate, itemImage, itemPricing, orderPricing, type OrderItem } from '#lib/data.ts'
  import Icon from './Icon.svelte'
  import LiveMoney from './LiveMoney.svelte'
  import PriceLines from './PriceLines.svelte'
  import RemoveItemModal from './RemoveItemModal.svelte'

  let { items, active, remove }: { items: OrderItem[]; active: OrderItem; remove: (uid: string) => void } = $props()

  let removing = $state.raw<OrderItem | null>(null)
  const all = $derived([...items.filter((x) => x.uid !== active.uid), active])
  const totals = $derived(orderPricing(all))
  const delivery = $derived(deliveryEstimate(totals.qty))
</script>

<aside class="summary-panel">
  <span class="eyebrow">LIVE ESTIMATE</span>
  <h3>Your Order</h3>
  {#each all as item (item.uid)}
    {@const price = itemPricing(item)}
    <div class="summary-item">
      <img src={itemImage(item)} alt="" />
      <div>
        <b>{item.product.name}</b>
        <span>{price.qty} {price.qty === 1 ? 'piece' : 'pieces'} · {colourSummary(item)}</span>
        <strong><LiveMoney value={price.total} /></strong>
      </div>
      {#if all.length > 1}
        <button onclick={() => (removing = item)} aria-label="Remove product"><Icon name="trash" /></button>
      {/if}
    </div>
  {/each}
  <PriceLines {totals} live />
  <div class="grand-total">
    <span>Estimated total</span>
    <b><LiveMoney value={totals.total} /></b>
    <small>Final price confirmed after artwork review.</small>
  </div>
  <div class="delivery-estimate">
    <span>Estimated delivery</span>
    <b>{delivery.label}</b>
    <small>{totals.qty <= 10 ? 'For orders of up to 10 pieces.' : 'For orders of more than 10 pieces.'}</small>
  </div>
</aside>

{#if removing}
  <RemoveItemModal item={removing} {remove} close={() => (removing = null)} />
{/if}
