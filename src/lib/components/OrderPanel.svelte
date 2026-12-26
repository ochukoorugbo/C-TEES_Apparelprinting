<script lang="ts">
  import { enhance } from '$app/forms'
  import {
    addDays,
    calendarStage,
    itemImage,
    longDate,
    maxDeliveryDays,
    money,
    orderPieces,
    quantitySummary,
    shopToday,
    totalQty,
    whatsappLink,
    type StoredOrder,
  } from '#lib/data.ts'
  import { site } from '#lib/site.ts'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import Button from './Button.svelte'
  import Icon from './Icon.svelte'

  /**
   * The order picked on the calendar. A new delivery date is only a `draft` until it's saved, because
   * customers see the date on Track Order.
   */
  let {
    order,
    draft = $bindable(),
    message = $bindable(),
    saved,
    open,
  }: { order: StoredOrder; draft: string | null; message: { ok: boolean; text: string } | null; saved: (date: string) => void; open: () => void } = $props()

  const titleId = $props.id()
  const min = shopToday()
  const max = addDays(min, maxDeliveryDays)
  const date = $derived(draft ?? order.estimatedDelivery)
  const changed = $derived(draft !== null && draft !== order.estimatedDelivery)
  const allowed = $derived(!!date && date >= min && date <= max)
  let saving = $state(false)

  function choose(value: string | null) {
    message = null
    draft = value === order.estimatedDelivery ? null : value
  }
  function shift(by: number) {
    const next = date ? addDays(date, by) : min
    choose(next < min ? min : next > max ? max : next)
  }
</script>

<section class="cal-panel" id="order-panel" tabindex="-1" aria-labelledby={titleId}>
  <img src={order.items[0] && itemImage(order.items[0])} alt="" />
  <div>
    <h2 id={titleId}>{order.customer.organisation || order.customer.name}</h2>
    <p>{order.reference} · {order.status}</p>
  </div>
  <ul>
    {#each order.items as x (x.uid)}<li><b>{totalQty(x)} × {x.product.name}</b><span>{quantitySummary(x)}</span></li>{/each}
  </ul>
  <p class="cal-price"><b>{money(order.total)}</b> <span class="status {order.paymentStatus === 'Paid' ? 'done' : 'unpaid'}">{order.paymentStatus}</span></p>
  {#if order.customer.instructions}
    <div class="order-note">
      <b>Customer’s note</b>
      <p>{order.customer.instructions}</p>
    </div>
  {/if}
  {#if calendarStage(order) !== 'sent'}
    <form
      class="cal-date-form"
      method="POST"
      action="?/deliveryDate"
      use:enhance={({ formData }) => {
        const chosen = String(formData.get('date'))
        saving = true
        message = null
        notifyLoading('Saving the new date…')
        return async ({ result, update }) => {
          if (result.type === 'success') {
            await update({ reset: false, navigate: false })
            message = { ok: true, text: `Saved. Now due ${longDate(chosen)}.` }
            notify(message.text)
            saved(chosen)
          } else if (result.type === 'redirect') await update()
          else message = { ok: false, text: String((result.type === 'failure' && result.data?.message) || 'We couldn’t save the date. Please try again.') }
          stopLoading()
          saving = false
        }
      }}
    >
      <input type="hidden" name="id" value={order.id} />
      <label class="field">
        <span>Delivery date{date ? `: ${longDate(date)}` : ''}</span>
        <input type="date" name="date" required {min} {max} value={date ?? ''} onchange={(e) => choose(e.currentTarget.value || null)} />
      </label>
      <div class="cal-shift">
        <button type="button" class="btn btn-secondary" onclick={() => shift(-1)} disabled={saving || !date || date <= min}>Earlier</button>
        <button type="button" class="btn btn-secondary" onclick={() => shift(1)} disabled={saving || (!!date && date >= max)}>Later</button>
      </div>
      {#if changed}
        <small>{orderPieces(order) > 10 ? 'The customer will see “From” this date on Track Order.' : 'The customer will see this date on Track Order.'}</small>
        <Button type="submit" disabled={saving || !allowed}>{saving ? 'Saving…' : 'Save new date'}</Button>
        <button type="button" class="view-btn" onclick={() => choose(null)} disabled={saving}>Undo</button>
      {/if}
    </form>
  {/if}
  <div role="status">
    {#if message}<p class={message.ok ? 'saved-note' : 'errors'}>{message.text}</p>{/if}
  </div>
  <Button variant={changed ? 'secondary' : 'primary'} onclick={open}>Open full order</Button>
  <a
    class="btn btn-secondary"
    href={whatsappLink(order.customer.phone, `Hello ${order.customer.name.split(/\s+/)[0]}, this is ${site.name} about your order ${order.reference}.`)}
    target="_blank"
    rel="noopener"
  >
    <Icon name="chat" /> WhatsApp
  </a>
</section>
