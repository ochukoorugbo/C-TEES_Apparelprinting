<script lang="ts">
  import { enhance } from '$app/forms'
  import { resolve } from '$app/paths'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'

  let { form } = $props()
  let showPassword = $state(false)
  let signingIn = $state(false)
</script>

<svelte:head><title>Sign in · C-TEES admin</title></svelte:head>

<main class="sign-in">
  <img src="/assets/sign-in.jpg" alt="" />
  <form
    method="POST"
    use:enhance={() => {
      signingIn = true
      return async ({ update }) => {
        await update({ reset: false })
        signingIn = false
      }
    }}
  >
    <a class="brand" href={resolve('/')} aria-label="C-TEES shop"><span class="brand-mark">C</span><span>C-TEES</span></a>
    <h1>Sign in</h1>
    <label class="field"><span>Email</span><input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} /></label>
    <label class="field">
      <span>Password</span>
      <div class="password-input">
        <input name="password" type={showPassword ? 'text' : 'password'} autocomplete="current-password" required />
        <button
          type="button"
          class="password-toggle"
          onclick={() => (showPassword = !showPassword)}
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          title={showPassword ? 'Hide password' : 'Show password'}
        >
          <Icon name={showPassword ? 'eye-off' : 'eye'} />
        </button>
      </div>
    </label>
    <div role="alert">
      {#if form?.message}<p class="errors">{form.message}</p>{/if}
    </div>
    <Button type="submit" disabled={signingIn}>
      {#if signingIn}<span class="spinner" aria-hidden="true"></span> Signing in…{:else}Sign in{/if}
    </Button>
  </form>
</main>
