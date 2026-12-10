<script lang="ts">
  import { enhance } from '$app/forms'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'

  let { form } = $props()
  let showPassword = $state(false)
  let signingIn = $state(false)
</script>

<main class="admin-page">
  <div class="shell admin-login">
    <form
      class="contact-form"
      method="POST"
      use:enhance={() => {
        signingIn = true
        return async ({ update }) => {
          await update()
          signingIn = false
        }
      }}
    >
      <span class="eyebrow">ADMIN</span>
      <h3>Sign in</h3>
      <div class="form-grid">
        <label class="field full"><span>Email</span><input name="email" type="email" autocomplete="username" required value={form?.email ?? ''} /></label>
        <label class="field full">
          <span>Password</span>
          <div class="password-input">
            <input name="password" type={showPassword ? 'text' : 'password'} autocomplete="current-password" required />
            <button
              type="button"
              class="password-toggle"
              onclick={() => (showPassword = !showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              <Icon name={showPassword ? 'eye-off' : 'eye'} />
            </button>
          </div>
        </label>
      </div>
      {#if form?.message}<div class="errors"><p>{form.message}</p></div>{/if}
      <Button type="submit" disabled={signingIn}>
        {#if signingIn}<span class="spinner" aria-hidden="true"></span> Signing in…{:else}Sign in{/if}
      </Button>
    </form>
  </div>
</main>
