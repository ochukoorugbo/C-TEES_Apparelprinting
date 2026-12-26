<script lang="ts">
  import { afterNavigate, goto } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { page } from '$app/state'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import Modal from '#lib/components/Modal.svelte'
  import {
    deliveryEstimate,
    money,
    paymentMethodLabels,
    progressStages,
    shortDate,
    statusDescriptions,
    statusTone,
    type OrderStatus,
    type PaymentMethod,
    type PaymentOptions,
    type TrackedOrder,
  } from '#lib/data.ts'
  import { go } from '#lib/nav.ts'
  import { recentOrders, rememberOrder, type OrderLookup } from '#lib/recent-orders.ts'
  import { notifyLoading, stopLoading } from '#lib/toast.svelte.ts'

  let lookups = $state<OrderLookup[]>(recentOrders())
  let orders = $state<TrackedOrder[]>([])
  let payment = $state<PaymentOptions>({ online: false })
  let loading = $state(true)
  let loadError = $state('')

  let selectedRef = $state<string | null>(page.url.searchParams.get('ref'))
  let paymentResult = $state<string | null>(page.url.searchParams.get('payment'))
  afterNavigate(({ to }) => {
    if (!to?.url) return
    selectedRef = to.url.searchParams.get('ref')
    paymentResult = to.url.searchParams.get('payment')
  })

  /** Drops `payment` from the address once the modal is closed, so refreshing doesn't show it again. */
  function closePaid() {
    const query = selectedRef ? `?ref=${encodeURIComponent(selectedRef)}` : ''
    goto(`${resolve('/track')}${query}`, { replace: true, reset: false })
  }

  const selected = $derived(orders.find((o) => o.reference === selectedRef) ?? null)

  // Lookup form ("Can't find your order?"); prefilled when a linked order isn't saved in this browser.
  let lookupRef = $state(page.url.searchParams.get('ref') ?? '')
  let lookupEmail = $state('')
  let lookupError = $state('')
  let searching = $state(false)
  let paying = $state<PaymentMethod | null>(null)
  let payError = $state('')

  async function fetchOrders(list: OrderLookup[]) {
    const response = await fetch('/api/track', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ orders: list }),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(result.message ?? 'We couldn’t load your orders.')
    payment = result.payment
    return result.orders as TrackedOrder[]
  }

  async function load() {
    loading = true
    loadError = ''
    try {
      orders = lookups.length ? await fetchOrders(lookups) : []
    } catch (e) {
      loadError = e instanceof Error ? e.message : 'We couldn’t load your orders.'
    } finally {
      loading = false
    }
  }
  load()

  async function findOrder(e: SubmitEvent) {
    e.preventDefault()
    const lookup = { reference: lookupRef.trim().toUpperCase(), email: lookupEmail.trim() }
    lookupError = ''
    if (!lookup.reference) return (lookupError = 'Enter your order reference.')
    if (!/^\S+@\S+\.\S+$/.test(lookup.email)) return (lookupError = 'Enter the email address used when placing your order.')
    searching = true
    try {
      const [found] = await fetchOrders([lookup])
      if (!found) return (lookupError = 'We couldn’t find an order with that reference and email address.')
      rememberOrder(lookup)
      lookups = recentOrders()
      orders = [found, ...orders.filter((o) => o.reference !== found.reference)]
      go('track', undefined, undefined, found.reference)
    } catch (err) {
      lookupError = err instanceof Error ? err.message : 'Something went wrong. Please try again.'
    } finally {
      searching = false
    }
  }

  async function pay(order: TrackedOrder, method: PaymentMethod) {
    const lookup = lookups.find((x) => x.reference === order.reference)
    if (!lookup) return
    paying = method
    payError = ''
    notifyLoading('Opening the payment page…')
    try {
      const response = await fetch('/api/orders/pay', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...lookup, method }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message ?? 'We couldn’t open the payment page.')
      window.location.href = result.authorizationUrl
    } catch (err) {
      payError = err instanceof Error ? err.message : 'We couldn’t open the payment page.'
      stopLoading()
      paying = null
    }
  }

  const summaryName = (order: TrackedOrder) =>
    order.items.length > 1 ? `${order.items[0].name} + ${order.items.length - 1} more` : (order.items[0]?.name ?? 'Order')

  /** When the order reached a stage, if it was recorded. */
  const reachedOn = (order: TrackedOrder, status: OrderStatus) => order.events.findLast((e) => e.status === status)?.date

  /** Each progress stage as done, current or upcoming. A cancelled order shows the stages it got through. */
  function timeline(order: TrackedOrder) {
    const cancelled = order.status === 'Cancelled'
    const reached = cancelled
      ? Math.max(0, ...order.events.map((e) => progressStages.indexOf(e.status as (typeof progressStages)[number])))
      : progressStages.indexOf(order.status as (typeof progressStages)[number])
    const stages = progressStages.map((status, i) => {
      const state: 'done' | 'current' | 'upcoming' =
        i < reached || (i === reached && (cancelled || status === 'Completed')) ? 'done' : i === reached ? 'current' : 'upcoming'
      return { status, state, date: reachedOn(order, status) }
    })
    return cancelled ? stages.filter((s) => s.state === 'done') : stages
  }

  const latest = (order: TrackedOrder) => order.events.at(-1) ?? { status: order.status, date: order.date }

  function deliveryText(order: TrackedOrder) {
    if (order.status === 'Cancelled') return '—'
    if (order.status === 'Completed') return 'Delivered'
    if (!order.estimatedDelivery) return deliveryEstimate(order.pieces).label
    return `${order.pieces > 10 ? 'From ' : ''}${shortDate(order.estimatedDelivery)}`
  }

  const linkedButMissing = $derived(!loading && selectedRef && !selected)
</script>

<!-- Coming back from Paystack can restore this page as it was left. -->
<svelte:window onpageshow={(e) => e.persisted && (paying = null)} />

<main class="track-page">
  <section class="page-hero compact">
    <div class="shell">
      <span class="eyebrow">ORDER TRACKING</span>
      <h1>Track Your Orders</h1>
      <p>View your recent orders and follow their progress from production to delivery.</p>
    </div>
  </section>

  <div class="track-shell">
    {#if paymentResult === 'unpaid'}
      <div class="track-banner">
        We haven’t received your payment yet. If you’ve made a transfer, give it a few minutes and refresh this page before paying again. Otherwise, you can try
        again from your order.
      </div>
    {/if}

    {#if selected}
      {@const update = latest(selected)}
      <button class="track-back" onclick={() => go('track')}>← <span>Back to Recent Orders</span></button>
      <article class="track-detail">
        <h2>Order {selected.reference}</h2>
        <dl class="track-facts">
          <div>
            <dt>Order reference</dt>
            <dd>{selected.reference}</dd>
          </div>
          <div>
            <dt>Order date</dt>
            <dd>{shortDate(selected.date)}</dd>
          </div>
          <div>
            <dt>Payment status</dt>
            <dd>{selected.paymentStatus}{selected.paymentMethod ? ` · ${paymentMethodLabels[selected.paymentMethod]}` : ''}</dd>
          </div>
          <div>
            <dt>Order status</dt>
            <dd><span class="status-pill {statusTone(selected.status)}">{selected.status}</span></dd>
          </div>
          <div>
            <dt>Product summary</dt>
            <dd>
              {#each selected.items as item, i (i)}<span class="block">{item.quantity} × {item.name}</span>{/each}
            </dd>
          </div>
          <div>
            <dt>Order total</dt>
            <dd>{money(selected.total)}</dd>
          </div>
          <div>
            <dt>Estimated delivery</dt>
            <dd>{deliveryText(selected)}</dd>
          </div>
        </dl>

        <div class="track-update">
          <div><b>Latest update · {update.status}</b><span>{shortDate(update.date)}</span></div>
          <p>{statusDescriptions[update.status]}</p>
        </div>

        {#if selected.paymentStatus === 'Not paid' && selected.status !== 'Cancelled'}
          <div class="track-payment">
            <b>Complete your payment</b>
            {#if payment.online}
              <p>Pay {money(selected.total)} securely through Paystack, by card or bank transfer.</p>
              <div class="track-pay-actions">
                <Button onclick={() => pay(selected, 'card')} disabled={paying !== null}>
                  <Icon name="card" />
                  {paying === 'card' ? 'Opening payment page…' : 'Pay with card'}
                </Button>
                <Button variant="secondary" onclick={() => pay(selected, 'transfer')} disabled={paying !== null}>
                  <Icon name="bank" />
                  {paying === 'transfer' ? 'Opening payment page…' : 'Pay by bank transfer'}
                </Button>
              </div>
            {:else}
              <p>Our team will contact you with payment details.</p>
            {/if}
            {#if payError}<div class="errors"><p>{payError}</p></div>{/if}
          </div>
        {/if}

        <h3>Order progress</h3>
        <ol class="track-timeline">
          {#each timeline(selected) as stage, i (stage.status)}
            <li class={stage.state}>
              <span class="track-dot">
                {#if stage.state === 'done'}<Icon name="check" />{:else}{i + 1}{/if}
              </span>
              <div>
                <b>{stage.status}</b>
                <small>
                  {stage.state === 'done' ? 'Completed' : stage.state === 'current' ? 'Current stage' : 'Upcoming'}{stage.date && stage.state !== 'upcoming'
                    ? ` · ${shortDate(stage.date)}`
                    : ''}
                </small>
                {#if stage.state !== 'upcoming'}<p>{statusDescriptions[stage.status]}</p>{/if}
              </div>
            </li>
          {/each}
          {#if selected.status === 'Cancelled'}
            <li class="cancelled">
              <span class="track-dot"><Icon name="close" /></span>
              <div>
                <b>Cancelled</b>
                <small>{reachedOn(selected, 'Cancelled') ? shortDate(reachedOn(selected, 'Cancelled')!) : ''}</small>
                <p>{statusDescriptions.Cancelled}</p>
              </div>
            </li>
          {/if}
        </ol>
      </article>
    {:else}
      <section class="track-recent">
        <div class="track-recent-head">
          <h2>Recent Orders</h2>
          <p>{loading ? 'Loading…' : `Orders placed on this device · ${orders.length} ${orders.length === 1 ? 'order' : 'orders'}`}</p>
        </div>
        {#if loadError}
          <div class="errors"><p>{loadError}</p></div>
          <Button variant="secondary" onclick={load}>Try again</Button>
        {:else if !loading && orders.length === 0}
          <div class="track-empty">
            <Icon name="truck" />
            <b>{linkedButMissing ? 'Find this order below' : 'No recent orders on this device'}</b>
            <p>
              {linkedButMissing
                ? 'Enter the email address you used when placing the order to see its progress.'
                : 'Orders you place on this device appear here. Placed one somewhere else? Look it up below.'}
            </p>
          </div>
        {/if}
        {#each orders as order (order.reference)}
          {@const finished = order.status === 'Completed' || order.status === 'Cancelled'}
          <article class="track-card">
            <img src={order.items[0]?.image} alt="" />
            <div class="track-card-title">
              <span>{order.reference}</span>
              <b>{summaryName(order)}</b>
              <span class="status-pill {statusTone(order.status)}">{order.status}</span>
            </div>
            <dl>
              <div>
                <dt>Order date</dt>
                <dd>{shortDate(order.date)}</dd>
              </div>
              <div>
                <dt>Items</dt>
                <dd>{order.pieces}</dd>
              </div>
              <div>
                <dt>Order total</dt>
                <dd>{money(order.total)}</dd>
              </div>
              <div>
                <dt>Payment</dt>
                <dd>{order.paymentStatus}</dd>
              </div>
            </dl>
            <button class={finished ? 'track-card-action finished' : 'track-card-action'} onclick={() => go('track', undefined, undefined, order.reference)}>
              {finished ? order.status : 'Track Order'}
              {#if !finished}<Icon name="arrow" />{/if}
            </button>
          </article>
        {/each}
      </section>
    {/if}

    {#if !selected}
      <form class="track-lookup" onsubmit={findOrder}>
        <h2>Can’t Find Your Order?</h2>
        <p>Enter your order details below to look up an order that isn’t appearing in your recent orders.</p>
        <div class="form-grid">
          <label class="field">
            <span>Order Reference</span>
            <input bind:value={lookupRef} placeholder="e.g. CT-2026-12345" autocomplete="off" />
          </label>
          <label class="field">
            <span>Email Address</span>
            <input type="email" bind:value={lookupEmail} placeholder="The email used when placing your order" autocomplete="email" />
          </label>
        </div>
        {#if lookupError}<div class="errors"><p>{lookupError}</p></div>{/if}
        <Button type="submit" disabled={searching}>{searching ? 'Finding…' : 'Find Order'} <Icon name="arrow" /></Button>
      </form>
    {/if}

    <p class="track-help">Need help with an order? <button onclick={() => go('contact')}>Contact Support</button></p>
  </div>
</main>

{#if paymentResult === 'paid'}
  <Modal title="Payment received" icon="check" tone="success" close={closePaid}>
    <p>Thank you! We’ll start on your order right away. You can follow its progress on this page.</p>
    {#if selectedRef}
      <div class="dialog-total"><span>Order reference</span><b>{selectedRef}</b></div>
    {/if}
    {#if selected}
      <div class="dialog-total"><span>Amount paid</span><b>{money(selected.total)}</b></div>
    {/if}
    {#snippet actions()}
      <Button onclick={closePaid}>View Order <Icon name="arrow" /></Button>
    {/snippet}
  </Modal>
{/if}
