<script lang="ts">
  import { money } from '#lib/data.ts'

  let { totals }: { totals: { product: number; printing: number; design: number; discount: number } } = $props()
</script>

<div class="price-lines">
  <div><span>Apparel</span><b>{money(totals.product)}</b></div>
  <div><span>Printing</span><b>{money(totals.printing)}</b></div>
  <div><span>Design fees</span><b>{money(totals.design)}</b></div>
  <div class="discount"><span>Quantity savings</span><b>−{money(totals.discount)}</b></div>
</div>
