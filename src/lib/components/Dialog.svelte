<script lang="ts">
  import { onMount, type Snippet } from 'svelte'
  import { onEscape } from '#lib/dialogs.ts'
  import Icon from './Icon.svelte'

  /**
   * A large dialog, open for as long as it's rendered. The close button, Escape and clicking outside all call
   * `close`, which may ask first instead of closing. `busy` keeps it open while something is saving.
   */
  let { labelledby, busy = false, close, children }: { labelledby: string; busy?: boolean; close: () => void; children: Snippet } = $props()

  let dialog: HTMLDialogElement
  let leaving = false
  const requestClose = () => !busy && close()

  onMount(() => {
    const element = dialog
    element.showModal()
    return () => {
      leaving = true
      element.close()
    }
  })
</script>

<svelte:window onkeydown={(e) => onEscape(e, dialog, requestClose)} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape is handled above) -->
<dialog
  bind:this={dialog}
  class="dialog dialog-large"
  aria-labelledby={labelledby}
  oncancel={(e) => {
    // A file picker inside the dialog also sends `cancel`.
    if (e.target !== dialog) return
    e.preventDefault()
    requestClose()
  }}
  onclose={() => {
    if (leaving) return
    // Browsers may close a dialog by themselves on a second Escape: put it back and ask as usual.
    dialog.showModal()
    requestClose()
  }}
  onclick={(e) => e.target === dialog && requestClose()}
>
  <div class="dialog-body">
    <button type="button" class="modal-close" onclick={requestClose} aria-label="Close" disabled={busy}><Icon name="close" /></button>
    {@render children()}
  </div>
</dialog>
