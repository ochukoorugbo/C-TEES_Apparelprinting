<script lang="ts">
  import type { Snippet } from 'svelte'

  let {
    children,
    onclick,
    variant = 'primary',
    type = 'button',
    disabled = false,
  }: {
    children: Snippet
    onclick?: () => void
    variant?: 'primary' | 'secondary' | 'text' | 'danger'
    type?: 'button' | 'submit'
    disabled?: boolean
  } = $props()
</script>

<button class="btn btn-{variant}" {onclick} {type} {disabled}>
  {@render children()}
</button>
