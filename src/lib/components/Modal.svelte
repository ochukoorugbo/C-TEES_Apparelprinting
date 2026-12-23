<script lang="ts">
  import { onMount, type Snippet } from 'svelte'
  import { onEscape } from '#lib/dialogs.ts'
  import Icon, { type IconName } from './Icon.svelte'

  /** A small message or confirmation, open for as long as it's rendered. `busy` keeps it open while something is saving. */
  let {
    title,
    icon,
    tone = 'neutral',
    busy = false,
    close,
    children,
    actions,
  }: {
    title: string
    icon: IconName
    tone?: 'neutral' | 'success' | 'danger'
    busy?: boolean
    close: () => void
    children: Snippet
    actions: Snippet
  } = $props()

  const titleId = $props.id()
  let dialog: HTMLDialogElement
  let leaving = false

  onMount(() => {
    const element = dialog
    element.showModal()
    // Closing (rather than just removing) the dialog gives focus back to whatever opened it.
    return () => {
      leaving = true
      element.close()
    }
  })
</script>

<svelte:window onkeydown={(e) => onEscape(e, dialog, () => !busy && close())} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape is handled above) -->
<dialog
  bind:this={dialog}
  class="dialog"
  aria-labelledby={titleId}
  oncancel={(e) => busy && e.preventDefault()}
  onclose={() => !leaving && close()}
  onclick={(e) => e.target === dialog && !busy && close()}
>
  <div class="dialog-body">
    <button type="button" class="modal-close" onclick={close} aria-label="Close" disabled={busy}><Icon name="close" /></button>
    <span class="payment-icon {tone}"><Icon name={icon} /></span>
    <h2 id={titleId}>{title}</h2>
    {@render children()}
    <div class="dialog-actions">{@render actions()}</div>
  </div>
</dialog>
