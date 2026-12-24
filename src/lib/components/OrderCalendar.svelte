<script lang="ts">
  import {
    addDays,
    calendarStage,
    isLate,
    itemImage,
    longDate,
    money,
    monthEnd,
    monthStart,
    needsArtwork,
    needsDesign,
    orderPieces,
    shopToday,
    shortDate,
    type StoredOrder,
  } from '#lib/data.ts'
  import { tick } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import Icon from './Icon.svelte'
  import OrderPanel from './OrderPanel.svelte'

  /** A month of orders on their delivery dates. On phones: a small month of days, and the orders for the chosen one. */
  let { orders, open }: { orders: StoredOrder[]; open: (reference: string) => void } = $props()

  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const phone = new MediaQuery('max-width: 899px')
  const today = shopToday()

  const isOpen = (o: StoredOrder) => !['sent', 'cancelled'].includes(calendarStage(o))
  const byDate = (a: StoredOrder, b: StoredOrder) => a.estimatedDelivery!.localeCompare(b.estimatedDelivery!)

  let start = $state(monthStart(today))
  let day = $state(today)
  // Opens on the most urgent order on a computer; on a phone the details unfold under the order that's tapped.
  const urgent = () => orders.filter((o) => o.estimatedDelivery && isOpen(o)).sort(byDate)[0]?.reference ?? null
  let picked = $state<string | null>(phone.current ? null : urgent())
  // The date being tried out in the panel, marked on the calendar before it's saved.
  let draft = $state<string | null>(null)
  // Kept here because on phones the panel moves to another day once the date is saved.
  let message = $state<{ ok: boolean; text: string } | null>(null)

  const pieces = (list: StoredOrder[]) => list.filter(isOpen).reduce((sum, o) => sum + orderPieces(o), 0)
  const count = (n: number) => `${n.toLocaleString('en-NG')} ${n === 1 ? 'piece' : 'pieces'}`

  // Cancelled orders are only in the list.
  const active = $derived(orders.filter((o) => o.status !== 'Cancelled'))
  const end = $derived(monthEnd(start))
  // Empty cells before the 1st (weeks start on Monday) and after the last day.
  const before = $derived((new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7)
  const after = $derived((7 - ((before + Number(end.slice(8))) % 7)) % 7)
  const days = $derived(
    Array.from({ length: Number(end.slice(8)) }, (_, i) => {
      const date = addDays(start, i)
      const list = active.filter((o) => o.estimatedDelivery === date)
      return { date, name: dayNames[(before + i) % 7], number: Number(date.slice(8)), orders: list, pieces: pieces(list), late: list.some(isLate) }
    }),
  )
  const chosen = $derived(days.find((d) => d.date === day) ?? days[0])

  // Anything unfinished that this month doesn't show.
  const elsewhere = $derived([
    {
      title: 'Late from other months',
      orders: active.filter((o) => isLate(o) && (o.estimatedDelivery! < start || o.estimatedDelivery! > end)).sort(byDate),
    },
    { title: 'No delivery date', orders: active.filter((o) => !o.estimatedDelivery && isOpen(o)) },
  ])
  const selected = $derived(active.find((o) => o.reference === picked) ?? null)

  const who = (o: StoredOrder) => o.customer.organisation || o.customer.name
  const flags = (o: StoredOrder) =>
    [isLate(o) && 'Late', o.paymentStatus !== 'Paid' && 'Not paid', needsArtwork(o) && 'Needs artwork', needsDesign(o) && 'Design help'].filter(
      (x) => typeof x === 'string',
    )
  const stageNames = { waiting: 'Not started', printing: 'Printing', ready: 'Ready', sent: 'Sent', cancelled: 'Cancelled' }

  function pick(o: StoredOrder) {
    draft = null
    message = null
    picked = phone.current && picked === o.reference ? null : o.reference
  }
  function show(date: string) {
    if (date < start || date > end) start = monthStart(date)
    day = date
  }
  // The arrows go to the nearest month that has orders, and are off when there are none that way.
  const dates = $derived(active.flatMap((o) => o.estimatedDelivery ?? []).sort())
  const previous = $derived(dates.findLast((date) => date < start))
  const next = $derived(dates.find((date) => date > end))

  function move(to: string | undefined) {
    if (!to) return
    start = monthStart(to)
    day = start === monthStart(today) ? today : start
    if (phone.current) picked = null
    draft = null
  }
  async function saved(date: string) {
    draft = null
    show(date)
    await tick()
    // The save cleared the focus; keep keyboard users in the panel, which on phones is now under another day.
    const panel = document.getElementById('order-panel')
    panel?.focus({ preventScroll: true })
    if (phone.current) panel?.scrollIntoView({ block: 'nearest' })
  }
</script>

{#snippet panel()}
  {#if selected}
    {#key selected.reference}
      <OrderPanel order={selected} bind:draft bind:message {saved} open={() => open(selected.reference)} />
    {/key}
  {/if}
{/snippet}

{#snippet entry(o: StoredOrder)}
  <button class="cal-order stage-{calendarStage(o)}" aria-pressed={picked === o.reference} onclick={() => pick(o)}>
    <b>{who(o)}</b>
    <span>{count(orderPieces(o))}</span>
    <span class="sr-only">{stageNames[calendarStage(o)]}</span>
    {#if calendarStage(o) === 'sent'}<span>{o.status}</span>{/if}
    {#if flags(o).length}<span class="cal-flags">
        {#each flags(o) as flag (flag)}<span class="cal-flag">{flag}</span>{/each}
      </span>{/if}
  </button>
{/snippet}

{#snippet row(o: StoredOrder)}
  <button
    class="cal-order cal-row stage-{calendarStage(o)}"
    aria-pressed={picked === o.reference}
    aria-expanded={picked === o.reference}
    onclick={() => pick(o)}
  >
    <img src={o.items[0] && itemImage(o.items[0])} alt="" />
    <span>
      <b>{who(o)}</b>
      <span>{count(orderPieces(o))} · {money(o.total)}</span>
      <span class="cal-row-stage">{calendarStage(o) === 'sent' ? o.status : stageNames[calendarStage(o)]}</span>
      {#if flags(o).length}<span class="cal-flags">
          {#each flags(o) as flag (flag)}<span class="cal-flag">{flag}</span>{/each}
        </span>{/if}
    </span>
  </button>
  {#if picked === o.reference}{@render panel()}{/if}
{/snippet}

{#snippet groups()}
  <div class="cal-groups">
    {#each elsewhere as group (group.title)}
      {#if group.orders.length}
        <section class="cal-elsewhere" aria-label={group.title}>
          <h2>{group.title}</h2>
          <div>
            {#each group.orders as o (o.reference)}
              {#if phone.current}{@render row(o)}{:else}{@render entry(o)}{/if}
            {/each}
          </div>
        </section>
      {/if}
    {/each}
  </div>
{/snippet}

<div class="cal-bar">
  <div class="cal-nav">
    <button
      class="cal-arrow back"
      onclick={() => move(previous)}
      disabled={!previous}
      aria-label="Previous orders"
      title={previous ? undefined : 'No earlier orders'}
    >
      <Icon name="arrow" />
    </button>
    <b aria-live="polite">1st – {end.slice(8)}{end.endsWith('31') ? 'st' : 'th'} {shortDate(end).slice(3)}</b>
    <button class="cal-arrow" onclick={() => move(next)} disabled={!next} aria-label="Next orders" title={next ? undefined : 'No later orders'}>
      <Icon name="arrow" />
    </button>
    <button
      class="btn btn-secondary"
      onclick={() => {
        start = monthStart(today)
        day = today
      }}
      disabled={start === monthStart(today) && (!phone.current || day === today)}
    >
      Today
    </button>
  </div>
  <div class="cal-key">
    <span class="stage-waiting">Not started</span><span class="stage-printing">Printing</span><span class="stage-ready">Ready</span><span class="stage-sent">
      Sent
    </span>
  </div>
</div>

{#if phone.current}
  <div class="cal-strip">
    {#each dayNames as name (name)}<span aria-hidden="true">{name}</span>{/each}
    {#each days as d, i (d.date)}
      <button
        style:grid-column-start={i === 0 ? before + 1 : undefined}
        aria-pressed={d.date === chosen.date}
        aria-current={d.date === today ? 'date' : undefined}
        aria-label="{longDate(d.date)}, {d.orders.length ? `${d.orders.length} ${d.orders.length === 1 ? 'order' : 'orders'}` : 'no orders'}{d.late
          ? ', late'
          : ''}"
        class:target={draft === d.date}
        onclick={() => {
          day = d.date
          picked = null
          draft = null
        }}
      >
        <b>{d.number}</b>
        <i class:late={d.late} class:sent={!d.orders.some(isOpen)}>{d.orders.length || ''}</i>
      </button>
    {/each}
  </div>
  <section class="cal-day-list" aria-labelledby="cal-day-title">
    <h2 id="cal-day-title">{longDate(chosen.date)}{chosen.pieces ? `: ${count(chosen.pieces)}` : ''}</h2>
    {#each chosen.orders as o (o.reference)}{@render row(o)}{:else}<p>Nothing is due this day.</p>{/each}
  </section>
  {@render groups()}
{:else}
  {@render groups()}
  <div class="cal-layout" class:with-panel={selected}>
    <ol class="cal-grid">
      {#each { length: before }, i (i)}<li class="blank" aria-hidden="true"></li>{/each}
      {#each days as d (d.date)}
        <li class:past={d.date < today} class:today={d.date === today} class:target={draft === d.date} aria-label={longDate(d.date)}>
          <div class="cal-date"><b class:today={d.date === today} aria-current={d.date === today ? 'date' : undefined}>{d.number}</b><span>{d.name}</span></div>
          {#each d.orders as o (o.reference)}{@render entry(o)}{/each}
        </li>
      {/each}
      {#each { length: after }, i (i)}<li class="blank" aria-hidden="true"></li>{/each}
    </ol>
    {@render panel()}
  </div>
{/if}
