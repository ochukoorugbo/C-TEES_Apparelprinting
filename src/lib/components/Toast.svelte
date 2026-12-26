<script lang="ts">
  import { stopLoading, toast } from '#lib/toast.svelte.ts'
  import Icon from './Icon.svelte'

  /**
   * Shows `notify()` messages for a few seconds, and `notifyLoading()` ones until they're done. A popover, so it appears above an open dialog.
   * Screen readers can't reach it while a dialog is open: a change made in one should also show its own `role="status"`.
   */
  let element: HTMLDivElement

  let wasLoading = false

  $effect(() => {
    const current = toast.current
    const open = element.matches(':popover-open')
    // A loading message turns into its result in place; anything else appears afresh.
    if (open && !(current && wasLoading)) element.hidePopover()
    if (current && !(open && wasLoading)) element.showPopover()
    wasLoading = !!current?.loading
    if (!current || current.loading) return
    const timer = setTimeout(() => (toast.current = null), current.undo ? 7000 : 4000)
    return () => clearTimeout(timer)
  })
</script>

<!-- Coming back from Paystack can restore a page that was still loading. -->
<svelte:window onpageshow={(e) => e.persisted && stopLoading()} />

<div class="sr-only" role="status">{toast.current?.text}</div>
<div bind:this={element} class="toast" class:loading={toast.current?.loading} popover="manual" aria-hidden={!toast.current?.undo}>
  <span>
    {#if toast.current?.loading}<i class="spinner"></i>{:else}<Icon name="check" />{/if}
  </span>
  {toast.current?.text}
  {#if toast.current?.undo}
    <button
      onclick={() => {
        const undo = toast.current?.undo
        toast.current = null
        undo?.()
      }}
    >
      Undo
    </button>
  {/if}
</div>
