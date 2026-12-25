<script lang="ts">
  import { cubicOut } from 'svelte/easing'
  import { prefersReducedMotion, Tween } from 'svelte/motion'
  import { money } from '#lib/data.ts'

  /** An amount that counts up or down to its new value when it changes. */
  let { value }: { value: number } = $props()

  const shown = Tween.of(() => value, { duration: () => (prefersReducedMotion.current ? 0 : 380), easing: cubicOut })
</script>

{money(shown.current)}
