<script lang="ts">
  import { enhance } from '$app/forms'
  import {
    awaitingArtwork,
    colourSummary,
    isLate,
    itemImage,
    money,
    orderPieces,
    paymentMethodLabels,
    progressStages,
    quantitySummary,
    shortDate,
    totalQty,
    whatsappLink,
    type StoredOrder,
  } from '#lib/data.ts'
  import { site } from '#lib/site.ts'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import type { SubmitFunction } from '$app/forms'
  import Button from './Button.svelte'
  import Dialog from './Dialog.svelte'
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'

  /** Keyed by order, so messages never carry over to another one. */
  let { order, emailsCustomers, close }: { order: StoredOrder; emailsCustomers: boolean; close: () => void } = $props()

  type Confirm = 'payment' | 'cancel' | 'production'
  // The change waiting for a yes in a confirmation modal; confirming submits its form.
  let confirming = $state.raw<{ kind: Confirm; form: HTMLFormElement } | null>(null)
  let saving = $state(false)
  let message = $state<{ ok: boolean; text: string } | null>(null)
  // The stage picked in the dropdown; goes back to the order's own status when that changes.
  let nextStatus = $derived(order.status)

  const titleId = $props.id()
  const paid = $derived(order.paymentStatus === 'Paid')
  const firstName = $derived(order.customer.name.split(/\s+/)[0])
  const stage = (status: string) => (progressStages as readonly string[]).indexOf(status)
  const startsUnpaidProduction = $derived(!paid && stage(nextStatus) >= stage('In Production') && stage(order.status) < stage('In Production'))

  const ask = (kind: Confirm, e: MouseEvent & { currentTarget: HTMLButtonElement }) => (confirming = { kind, form: e.currentTarget.form! })

  const save: SubmitFunction = ({ formData }) => {
    saving = true
    message = null
    notifyLoading(formData.get('status') === 'Cancelled' ? `Cancelling ${order.reference}…` : `Updating ${order.reference}…`)
    return async ({ result, update }) => {
      if (result.type === 'success') {
        // Stay on this view: the form's address has no ?view=list.
        await update({ reset: false, navigate: false })
        const status = formData.get('status')
        message = {
          ok: true,
          text: status ? `Saved. Order is now ${status}.` : `Saved. Order is marked as ${String(formData.get('paymentStatus')).toLowerCase()}.`,
        }
        notify(message.text)
      } else if (result.type === 'redirect') await update()
      else message = { ok: false, text: String((result.type === 'failure' && result.data?.message) || 'We couldn’t update the order. Please try again.') }
      stopLoading()
      confirming = null
      saving = false
    }
  }

  const confirmText = $derived(
    confirming &&
      {
        cancel: { title: 'Cancel this order?', no: 'Keep order', yes: 'Cancel order', danger: true },
        production: { title: 'This order isn’t paid', no: 'Go back', yes: 'Continue anyway', danger: false },
        payment: paid
          ? { title: 'Mark as not paid?', no: 'Go back', yes: 'Mark as not paid', danger: true }
          : { title: 'Mark as paid?', no: 'Go back', yes: 'Mark as paid', danger: false },
      }[confirming.kind],
  )
</script>

<Dialog labelledby={titleId} busy={saving} {close}>
  <span class="eyebrow">ORDER DETAILS</span>
  <h2 id={titleId}>{order.reference}</h2>
  <p>Placed {shortDate(order.date)}</p>

  {#if order.customer.instructions}
    <div class="order-note">
      <b>Customer’s note</b>
      <p>{order.customer.instructions}</p>
    </div>
  {/if}

  <div class="modal-customer">
    <div>
      <span>Customer</span><b>{order.customer.name}</b>
      {#if order.customer.organisation}<small>{order.customer.organisation}</small>{/if}
      <small>{order.customer.phone}<br />{order.customer.email}</small>
    </div>
    <div>
      <span>Delivery</span><b>{order.customer.location}</b>
      {#if order.estimatedDelivery}
        <small>{isLate(order) ? 'Late, was due' : 'Due'} {shortDate(order.estimatedDelivery)}</small>
      {/if}
    </div>
    <div class="contact-actions">
      <a
        class="btn btn-secondary"
        href={whatsappLink(order.customer.phone, `Hello ${firstName}, this is ${site.name} about your order ${order.reference}.`)}
        target="_blank"
        rel="noopener"
      >
        <Icon name="chat" /> WhatsApp
      </a>
      <a class="btn btn-secondary" href="tel:{order.customer.phone.replace(/[^\d+]/g, '')}"><Icon name="phone" /> Call</a>
      <a class="btn btn-secondary" href="mailto:{order.customer.email}?subject={encodeURIComponent(`Your ${site.name} order ${order.reference}`)}">
        <Icon name="mail" /> Email
      </a>
    </div>
  </div>

  <div class="modal-controls">
    <form method="POST" action="?/status" use:enhance={save}>
      <input type="hidden" name="id" value={order.id} />
      <label class="field">
        <span>Order status</span>
        <select name="status" bind:value={nextStatus}>
          {#each progressStages as x (x)}<option>{x}</option>{/each}
          {#if order.status === 'Cancelled'}<option>Cancelled</option>{/if}
        </select>
      </label>
      {#if startsUnpaidProduction}
        <button type="button" class="btn btn-primary" onclick={(e) => ask('production', e)} disabled={saving}>Update status</button>
      {:else}
        <Button type="submit" disabled={saving || nextStatus === order.status}>{saving ? 'Saving…' : 'Update status'}</Button>
      {/if}
    </form>
    <form method="POST" action="?/payment" use:enhance={save}>
      <input type="hidden" name="id" value={order.id} />
      <input type="hidden" name="paymentStatus" value={paid ? 'Not paid' : 'Paid'} />
      <div class="field">
        <span>Payment{order.paymentMethod ? ` · ${paymentMethodLabels[order.paymentMethod]}` : ''}</span>
        <b class="payment-state" class:paid>{order.paymentStatus}</b>
      </div>
      <button type="button" class="btn btn-secondary" onclick={(e) => ask('payment', e)} disabled={saving}>{paid ? 'Mark as not paid' : 'Mark as paid'}</button>
    </form>
    {#if emailsCustomers}<small class="email-hint">{firstName} is emailed when the order status changes.</small>{/if}
    {#if order.status !== 'Cancelled'}
      <form class="cancel-order" method="POST" action="?/status" use:enhance={save}>
        <input type="hidden" name="id" value={order.id} />
        <input type="hidden" name="status" value="Cancelled" />
        <button type="button" onclick={(e) => ask('cancel', e)} disabled={saving}>Cancel this order</button>
      </form>
    {/if}
  </div>
  <div role="status">
    {#if message}<p class={message.ok ? 'saved-note' : 'errors'}>{message.text}</p>{/if}
  </div>

  {#each order.items as x (x.uid)}
    <div class="modal-item">
      <img src={itemImage(x)} alt="" />
      <div>
        <h3>{x.product.name}</h3>
        {#if x.designType === 'assist'}<span class="flag">Design help requested</span>{/if}
        {#if awaitingArtwork(x)}<span class="flag">Waiting for artwork</span>{/if}
        <p>{colourSummary(x)} · {totalQty(x)} pieces<br />{quantitySummary(x)}<br />Print: {x.positions.join(', ')}</p>
        {#if x.designNotes}<p><b>Design notes:</b> {x.designNotes}</p>{/if}
        {#each x.files as f (f.path)}
          <a class="view-btn" href="/admin/files/{f.path}" data-sveltekit-reload><Icon name="download" /> {f.name}</a>
        {/each}
      </div>
      <b>{money(x.total)}</b>
    </div>
  {/each}
  <div class="modal-total"><span>Order total · {orderPieces(order)} pieces</span><b>{money(order.total)}</b></div>
  {#if order.events.length}
    <ol class="modal-history">
      {#each order.events.toReversed() as e, i (i)}<li><b>{e.status}</b><span>{shortDate(e.date)}</span></li>{/each}
    </ol>
  {/if}
</Dialog>

{#if confirming && confirmText}
  <Modal
    title={confirmText.title}
    icon={confirming.kind === 'cancel' ? 'close' : 'card'}
    tone={confirmText.danger ? 'danger' : confirming.kind === 'payment' ? 'success' : 'neutral'}
    busy={saving}
    close={() => (confirming = null)}
  >
    <p>
      {#if confirming.kind === 'cancel'}
        The customer will see this order as cancelled on Track Order{emailsCustomers ? ' and be emailed about it' : ''}.
        {#if paid}It’s already paid, and cancelling doesn’t refund it. Send any refund separately.{/if}
      {:else if confirming.kind === 'production'}
        We haven’t recorded a payment for it. Move it to “{nextStatus}” anyway?
      {:else if paid}
        The customer will be asked to pay for this order again on Track Order.
      {:else}
        Only do this once you’ve received the money. Paystack payments are marked as paid automatically.
      {/if}
    </p>
    <div class="dialog-total"><span>Order reference</span><b>{order.reference}</b></div>
    <div class="dialog-total"><span>Order total</span><b>{money(order.total)}</b></div>
    {#snippet actions()}
      <Button variant="secondary" onclick={() => (confirming = null)} disabled={saving}>{confirmText.no}</Button>
      <Button variant={confirmText.danger ? 'danger' : 'primary'} onclick={() => confirming?.form.requestSubmit()} disabled={saving}>
        {saving ? 'Saving…' : confirmText.yes}
      </Button>
    {/snippet}
  </Modal>
{/if}
