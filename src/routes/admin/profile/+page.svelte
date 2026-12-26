<script lang="ts">
  import { enhance } from '$app/forms'
  import { resolve } from '$app/paths'
  import Button from '#lib/components/Button.svelte'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'

  let { data, form } = $props()
  const values = $derived(form?.profile ?? data.profile)
  let saving = $state(false)
</script>

<svelte:head><title>{data.firstTime ? 'Complete your profile' : 'Your profile'} · C-TEES</title></svelte:head>

<main class="admin-page">
  <div class="shell admin-login">
    <form
      class="contact-form"
      method="POST"
      action="?/save"
      use:enhance={({ action }) => {
        saving = true
        notifyLoading(action.search.includes('logout') ? 'Signing out…' : 'Saving your profile…')
        return async ({ result, update }) => {
          await update({ reset: false })
          // Saving goes to the dashboard; signing out, or an expired session, goes to the sign-in page.
          if (result.type === 'redirect' && result.location === resolve('/admin')) notify('Saved. Your profile is updated.')
          stopLoading()
          saving = false
        }
      }}
    >
      <span class="eyebrow">ADMIN</span>
      {#if data.firstTime}
        <h3>Complete your profile</h3>
        <p class="profile-intro">Before you continue, tell us who you are.</p>
      {:else}
        <h3>Your profile</h3>
      {/if}
      <div class="form-grid">
        <label class="field full">
          <span>Email</span>
          <input type="email" value={data.email} disabled />
        </label>
        <label class="field full">
          <span>Full name</span>
          <input name="name" autocomplete="name" required minlength="2" maxlength="80" value={values.name} aria-invalid={!!form?.errors?.name} />
          {#if form?.errors?.name}<small class="field-error">{form.errors.name}</small>{/if}
        </label>
        <label class="field full">
          <span>Phone number</span>
          <input
            name="phone"
            type="tel"
            autocomplete="tel"
            required
            placeholder="+234 801 234 5678"
            value={values.phone}
            aria-invalid={!!form?.errors?.phone}
          />
          {#if form?.errors?.phone}<small class="field-error">{form.errors.phone}</small>{/if}
        </label>
      </div>
      {#if form?.message}<div class="errors"><p>{form.message}</p></div>{/if}
      <div class="profile-actions">
        <Button type="submit" disabled={saving}>
          {#if saving}<span class="spinner" aria-hidden="true"></span> Saving…{:else}{data.firstTime ? 'Save and continue' : 'Save changes'}{/if}
        </Button>
        {#if data.firstTime}
          <button class="admin-signout" type="submit" formaction="?/logout" formnovalidate>Sign out</button>
        {:else}
          <a class="admin-signout" href="/admin">Cancel</a>
        {/if}
      </div>
    </form>
  </div>
</main>
