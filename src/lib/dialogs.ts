/**
 * Handles Escape for a modal dialog: put it on `window`'s keydown. Left to themselves, browsers can close
 * a confirmation together with the dialog under it, so only the one on top answers here.
 */
export function onEscape(e: KeyboardEvent, dialog: HTMLDialogElement, close: () => void) {
  if (e.key !== 'Escape' || e.defaultPrevented) return
  if ([...document.querySelectorAll('dialog[open]')].at(-1) !== dialog) return
  e.preventDefault()
  close()
}
