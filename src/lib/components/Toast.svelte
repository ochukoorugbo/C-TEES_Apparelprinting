<script lang="ts">
  import { toast } from '#lib/toast.svelte.ts'
  import Icon from './Icon.svelte'

  /**
   * Shows `notify()` messages for a few seconds. A popover, so it appears above an open dialog.
   * Screen readers can't reach it while a dialog is open: a change made in one should also show its own `role="status"`.
   */
  let element: HTMLDivElement

  $effect(() => {
    if (!toast.current) return
    const popover = element
    popover.showPopover()
    const timer = setTimeout(() => (toast.current = null), 4000)
    return () => {
      clearTimeout(timer)
      if (popover.isConnected) popover.hidePopover()
    }
  })
</script>

<div class="sr-only" role="status">{toast.current?.text}</div>
<div bind:this={element} class="toast" popover="manual" aria-hidden="true">
  <span><Icon name="check" /></span>
  {toast.current?.text}
</div>
