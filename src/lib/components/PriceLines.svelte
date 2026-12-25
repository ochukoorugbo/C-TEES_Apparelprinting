<script lang="ts">
  import type { Attachment } from 'svelte/attachments'
  import { prefersReducedMotion } from 'svelte/motion'
  import { money } from '#lib/data.ts'
  import LiveMoney from './LiveMoney.svelte'

  let {
    totals,
    live = false,
  }: {
    totals: { product: number; printing: number; design: number; discount: number }
    /** Count to new amounts and light up the lines that changed. */
    live?: boolean
  } = $props()

  const flash =
    (value: () => number): Attachment<HTMLElement> =>
    (line) => {
      let last: number | undefined
      $effect(() => {
        const now = value()
        if (live && last !== undefined && now !== last && !prefersReducedMotion.current)
          line.animate([{ backgroundColor: 'rgba(242, 140, 40, .45)' }, { backgroundColor: 'rgba(242, 140, 40, 0)' }], { duration: 700, easing: 'ease-out' })
        last = now
      })
    }
</script>

{#snippet amount(value: number)}
  {#if live}<LiveMoney {value} />{:else}{money(value)}{/if}
{/snippet}

<div class="price-lines">
  <div {@attach flash(() => totals.product)}><span>Apparel</span><b>{@render amount(totals.product)}</b></div>
  <div {@attach flash(() => totals.printing)}><span>Printing</span><b>{@render amount(totals.printing)}</b></div>
  <div {@attach flash(() => totals.design)}><span>Design fees</span><b>{@render amount(totals.design)}</b></div>
  <div class="discount" {@attach flash(() => totals.discount)}><span>Quantity savings</span><b>−{@render amount(totals.discount)}</b></div>
</div>
