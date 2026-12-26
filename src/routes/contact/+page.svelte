<script lang="ts">
  import { enhance } from '$app/forms'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import { phoneLink, site } from '#lib/site.ts'

  let { form } = $props()
  let sending = $state(false)

  // After a successful send, show the thank-you note briefly, then bring back an empty form.
  const RESET_AFTER = 8
  let sent = $state(false)
  let countdown = $state(RESET_AFTER)
  $effect(() => {
    if (!sent) return
    countdown = RESET_AFTER
    const timer = setInterval(() => {
      countdown -= 1
      if (countdown <= 0) sent = false
    }, 1000)
    return () => clearInterval(timer)
  })
  const details = [
    ['Phone', site.phone, phoneLink],
    ['Email', site.email, `mailto:${site.email}`],
    ['Studio', site.studio],
    ['Hours', site.hours],
  ]
  const fields = [
    { name: 'name', label: 'Full Name', type: 'text', autocomplete: 'name', placeholder: '' },
    { name: 'email', label: 'Email Address', type: 'email', autocomplete: 'email', placeholder: '' },
    { name: 'phone', label: 'Phone Number', type: 'tel', autocomplete: 'tel', placeholder: '' },
    { name: 'subject', label: 'Subject', type: 'text', autocomplete: 'off', placeholder: 'How can we help?' },
  ] as const
</script>

<main>
  <section class="page-hero compact contact-hero-image" style="height: 267px; min-height: 267px; padding-left: 0; padding-right: 0">
    <div class="shell">
      <span class="eyebrow">GET IN TOUCH</span>
      <h1>Let’s Talk About Your Idea.</h1>
      <p>Questions about a product, print method or upcoming order? We are here to help.</p>
    </div>
  </section>
  <section class="section shell contact-grid">
    <div class="contact-details">
      <h2>We’d love to hear from you.</h2>
      <p>Send a message and our team will respond within one business day.</p>
      {#each details as [label, value, href] (label)}
        <div>
          <span>{label}</span><b>
            {#if href}<a {href}>{value}</a>{:else}{value}{/if}
          </b>
        </div>
      {/each}
      <a class="whatsapp" href={site.whatsapp}>Chat with us on WhatsApp <Icon name="arrow" /></a>
    </div>
    <form
      class="contact-form"
      method="POST"
      use:enhance={() => {
        sending = true
        notifyLoading('Sending your message…')
        return async ({ result, update }) => {
          await update()
          sending = false
          if (result.type === 'success') {
            sent = true
            notify('Sent. We’ll reply within one business day.')
          } else stopLoading()
        }
      }}
    >
      <h3>Send us a message</h3>
      {#if sent}
        <div class="sent-panel" role="status">
          <p class="sent"><Icon name="check" /> Thanks—your message has been sent. We’ll reply within one business day.</p>
          <div class="sent-again">
            <Button variant="secondary" onclick={() => (sent = false)}>Send another message</Button>
            <span>The form will come back in {countdown}s</span>
          </div>
        </div>
      {:else}
        <div class="form-grid">
          {#each fields as x (x.name)}
            <label class="field">
              <span>{x.label}</span>
              <input
                name={x.name}
                type={x.type}
                autocomplete={x.autocomplete}
                required
                placeholder={x.placeholder}
                value={form?.values?.[x.name] ?? ''}
                aria-invalid={!!form?.errors?.[x.name]}
              />
              {#if form?.errors?.[x.name]}<small class="field-error">{form.errors[x.name]}</small>{/if}
            </label>
          {/each}
          <label class="field full">
            <span>Message</span>
            <textarea name="message" required placeholder="Tell us a little about what you need…" aria-invalid={!!form?.errors?.message}
              >{form?.values?.message ?? ''}</textarea
            >
            {#if form?.errors?.message}<small class="field-error">{form.errors.message}</small>{/if}
          </label>
          <!-- Spam trap: hidden from people, often filled in by bots. -->
          <label class="contact-trap" aria-hidden="true">Website <input name="website" tabindex="-1" autocomplete="off" /></label>
        </div>
        {#if form?.message}<div class="errors"><p>{form.message}</p></div>{/if}
        <Button type="submit" disabled={sending}>
          {#if sending}<span class="spinner" aria-hidden="true"></span> Sending…{:else}Send Message <Icon name="arrow" />{/if}
        </Button>
      {/if}
    </form>
  </section>
</main>
