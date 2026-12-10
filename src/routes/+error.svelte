<script lang="ts">
  import { page } from '$app/state'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import { go } from '#lib/nav.ts'

  const copy: Record<number, [string, string]> = {
    400: ['Something in that request was off', 'Please check what you entered and try again.'],
    401: ['You need to sign in', 'Sign in to see this page.'],
    403: ["You don't have access to this page", 'If you think you should, contact the C-TEES team.'],
    404: ["We couldn't find that page", 'It may have moved, or the link might be mistyped. Our products are still right where you left them.'],
    429: ['Too many requests', 'Please wait a moment and try again.'],
  }

  const status = $derived(page.status)
  const serverError = $derived(status >= 500)
  const [title, text] = $derived(
    copy[status] ?? (serverError ? ['Something went wrong on our side', "We're sorry about that. Please try again in a moment."] : ['Something went wrong', page.error?.message || 'Please try again.']),
  )
</script>

<svelte:head><title>{status} · C-TEES</title></svelte:head>

<main class="error-page">
  <div class="shell error-card">
    <span class="error-code" aria-hidden="true">{status}</span>
    <span class="eyebrow">ERROR {status}</span>
    <h1>{title}</h1>
    <p>{text}</p>
    <div class="error-actions">
      {#if serverError}
        <Button onclick={() => location.reload()}>Try again <Icon name="arrow" /></Button>
      {:else}
        <Button onclick={() => go('products')}>Browse products <Icon name="arrow" /></Button>
      {/if}
      <Button variant="secondary" onclick={() => go('home')}>Back to home</Button>
    </div>
  </div>
</main>
