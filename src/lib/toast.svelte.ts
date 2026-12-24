/** The success message showing at the top of the page, if any. A new object each time, so repeats show again. */
export const toast = $state<{ current: { text: string } | null }>({ current: null })

export const notify = (text: string) => (toast.current = { text })
