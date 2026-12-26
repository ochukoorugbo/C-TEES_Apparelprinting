type Toast = { text: string; undo?: () => void; loading?: boolean }

/** The message showing at the top of the page, if any. A new object each time, so repeats show again. */
export const toast = $state<{ current: Toast | null }>({ current: null })

/** Shows a success message. Pass `undo` to offer an Undo button with it. */
export function notify(text: string, undo?: () => void) {
  toast.current = { text, undo }
}

/** Shows that something is being saved. It stays until `notify()` replaces it or `stopLoading()` takes it away. */
export function notifyLoading(text: string) {
  toast.current = { text, loading: true }
}

export function stopLoading() {
  if (toast.current?.loading) toast.current = null
}
