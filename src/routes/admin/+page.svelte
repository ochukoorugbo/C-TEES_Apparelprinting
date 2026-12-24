<script lang="ts">
  import { enhance } from '$app/forms'
  import { resolve } from '$app/paths'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import Modal from '#lib/components/Modal.svelte'
  import OrderCalendar from '#lib/components/OrderCalendar.svelte'
  import OrderDetails from '#lib/components/OrderDetails.svelte'
  import ProductForm from '#lib/components/ProductForm.svelte'
  import ProductGrid from '#lib/components/ProductGrid.svelte'
  import {
    isLate,
    money,
    needsAction,
    needsArtwork,
    needsDesign,
    orderPieces,
    orderStatuses,
    piecesThisWeek,
    shortDate,
    statusTone,
    type StoredOrder,
  } from '#lib/data.ts'
  import { downloadOrders } from '#lib/orders-csv.ts'
  import { notify } from '#lib/toast.svelte.ts'
  import type { SubmitFunction } from '$app/forms'

  let { data, form } = $props()
  const orders = $derived(data.orders)
  const products = $derived(data.products)
  const categories = $derived(data.categories)
  const tab = $derived(page.url.searchParams.get('tab') === 'products' ? 'products' : 'orders')
  const list = $derived(page.url.searchParams.get('view') === 'list')

  const thisWeek = $derived(piecesThisWeek(orders))
  // Orders: `filter` is one of these two, 'all' or an order status.
  const special: Record<string, (o: StoredOrder) => boolean> = {
    'Needs action': needsAction,
    Unpaid: (o) => o.paymentStatus !== 'Paid' && o.status !== 'Cancelled',
  }
  const matches = (o: StoredOrder, name: string) => name === 'all' || (special[name]?.(o) ?? o.status === name)
  const count = (name: string) => orders.filter((o) => matches(o, name)).length
  const tiles = [
    ['Order Received', 'New'],
    ['Needs action', 'Needs action'],
    ['In Production', 'In production'],
    ['Unpaid', 'Unpaid'],
  ]
  let filter = $state('all')
  let search = $state('')
  let sort = $state<'newest' | 'due'>('newest')

  const searched = (o: StoredOrder, text: string) => {
    const { name, organisation, email, phone } = o.customer
    const digits = text.replace(/\D/g, '').replace(/^0/, '')
    return (
      [o.reference, name, organisation, email].some((x) => x.toLowerCase().includes(text)) ||
      (digits.length > 2 && /^[\d\s()+-]+$/.test(text) && phone.replace(/\D/g, '').includes(digits))
    )
  }
  const shown = $derived.by(() => {
    const text = search.trim().toLowerCase()
    const list = orders.filter((o) => matches(o, filter) && (!text || searched(o, text)))
    return sort === 'due' ? list.sort((a, b) => (a.estimatedDelivery ?? '9999').localeCompare(b.estimatedDelivery ?? '9999')) : list
  })
  const showAll = () => {
    filter = 'all'
    search = ''
  }

  let viewRef = $state<string | null>(null)
  const view = $derived(orders.find((o) => o.reference === viewRef) ?? null)

  // Products. `&edit=<id>` and `&add` open the product form, so the back button returns to the catalogue.
  const productsLink = `${resolve('/admin')}?tab=products`
  const adding = $derived(page.url.searchParams.has('add'))
  const editing = $derived(products.find((p) => p.id === page.url.searchParams.get('edit')) ?? null)
  const inShop = $derived(products.filter((p) => p.active).length)
  let pickedProduct = $state<string | null>(null)
  let newCategory = $state('')
  let categoryBusy = $state(false)
  let saving = $state(false)
  let confirming = $state.raw<{ form: HTMLFormElement; category: string } | null>(null)
  const productCount = (category: string) => products.filter((p) => p.category === category).length
  const deleting: SubmitFunction = ({ formData }) => {
    saving = true
    return async ({ result, update }) => {
      confirming = null
      try {
        await update({ reset: false, navigate: false })
        if (result.type === 'success') notify(`Deleted. ${formData.get('name')} is no longer a category.`)
      } finally {
        saving = false
      }
    }
  }
</script>

<svelte:head><title>{tab === 'orders' ? 'Orders' : 'Products'} · C-TEES admin</title></svelte:head>

<main class="admin-page">
  {#if tab === 'orders'}
    <div class="shell">
      <div class="admin-head orders-head">
        <h1>
          {thisWeek
            ? `${thisWeek.toLocaleString('en-NG')} ${thisWeek === 1 ? 'piece' : 'pieces'} still to deliver this week`
            : 'Nothing left to deliver this week'}
        </h1>
        <nav class="view-switch" class:list aria-label="Orders view" data-sveltekit-reset="false">
          <a href={resolve('/admin')} aria-current={list ? undefined : 'page'}>Calendar</a>
          <a href="{resolve('/admin')}?view=list" aria-current={list ? 'page' : undefined}>List</a>
        </nav>
      </div>
      <!-- Both views stay loaded: switching is only an animation, and each keeps its place. -->
      <div class="view-stack">
        <div class="cal-view" inert={list}><OrderCalendar {orders} open={(reference) => (viewRef = reference)} /></div>
        <div class="list-view" inert={!list}>
          <div class="stat-grid">
            {#each tiles as [name, label] (name)}
              <button aria-pressed={filter === name} onclick={() => (filter = filter === name ? 'all' : name)}>
                <b>{count(name)}</b><span>{label}</span>
              </button>
            {/each}
          </div>
          <section class="admin-card">
            <div class="order-tools">
              <label class="search-box">
                <Icon name="search" />
                <input type="search" bind:value={search} placeholder="Name, phone or reference" aria-label="Search orders by name, phone, email or reference" />
              </label>
              <select bind:value={filter} aria-label="Show">
                <option value="all">All orders ({orders.length})</option>
                {#each [...Object.keys(special), ...orderStatuses] as name (name)}<option value={name}>{name} ({count(name)})</option>{/each}
              </select>
              <select bind:value={sort} aria-label="Sort by">
                <option value="newest">Newest first</option>
                <option value="due">Due soonest</option>
              </select>
              <Button variant="secondary" onclick={() => downloadOrders(shown)} disabled={!shown.length}><Icon name="download" /> Export orders</Button>
            </div>
            {#if shown.length}
              <table class="orders-table">
                <thead>
                  <tr><th>Order</th><th>Customer</th><th>Pieces</th><th>Due</th><th>Total</th><th>Payment</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {#each shown as o (o.reference)}
                    <tr>
                      <td class="cell-ref">
                        <button class="row-link" onclick={() => (viewRef = o.reference)}>{o.reference}</button><small>Placed {shortDate(o.date)}</small>
                      </td>
                      <td class="cell-customer">
                        <b>{o.customer.name}</b>{#if o.customer.organisation}<small>{o.customer.organisation}</small>{/if}
                      </td>
                      <td class="cell-pieces">{orderPieces(o)}<span class="phone-only">&nbsp;pieces</span></td>
                      <td class="cell-due">
                        {#if o.estimatedDelivery}<span class="phone-only">Due&nbsp;</span>{shortDate(o.estimatedDelivery)}{:else}<span class="phone-only">
                            No due date
                          </span>{/if}
                      </td>
                      <td class="cell-total"><b>{money(o.total)}</b></td>
                      <td class="cell-payment"><span class="status {o.paymentStatus === 'Paid' ? 'done' : 'unpaid'}">{o.paymentStatus}</span></td>
                      <td class="cell-status">
                        <span class="status {statusTone(o.status)}">{o.status}</span>
                        {#if isLate(o)}<span class="flag late">Late</span>{/if}
                        {#if needsArtwork(o)}<span class="flag">Needs artwork</span>{/if}
                        {#if needsDesign(o)}<span class="flag">Design help</span>{/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            {:else if orders.length}
              <div class="empty-state">
                <b>No orders match</b>
                <p>Try another search or filter.</p>
                <Button variant="secondary" onclick={showAll}>Show all orders</Button>
              </div>
            {:else}
              <div class="empty-state">
                <b>No orders yet</b>
                <p>Submitted orders will appear here automatically.</p>
              </div>
            {/if}
          </section>
        </div>
      </div>
    </div>
  {:else if adding || editing}
    <div class="shell">
      <div class="admin-head orders-head"><h1>{editing?.name ?? 'Add a product'}</h1></div>
      {#key editing?.id}
        <ProductForm
          product={editing}
          {categories}
          back={productsLink}
          saved={(id) => {
            pickedProduct = id
            goto(productsLink)
          }}
        />
      {/key}
    </div>
  {:else}
    <div class="shell">
      <div class="admin-head orders-head products-head">
        <h1>{inShop} {inShop === 1 ? 'product' : 'products'} in the shop</h1>
        <a class="btn btn-primary" href="{productsLink}&add"><Icon name="plus" /> Add product</a>
      </div>
      <ProductGrid {products} {categories} bind:picked={pickedProduct} editLink={(id) => `${productsLink}&edit=${encodeURIComponent(id)}`} />
      <section class="admin-card" id="categories">
        <div class="admin-card-title">
          <div>
            <h2>Categories</h2>
            <p>Group products in the catalogue. A category can be deleted once no product uses it.</p>
          </div>
        </div>
        <div class="admin-categories">
          {#each categories as c (c)}
            {@const used = productCount(c)}
            <form method="POST" action="?/deleteCategory" use:enhance={deleting}>
              <input type="hidden" name="name" value={c} />
              <b>{c}</b>
              <span>{used} {used === 1 ? 'product' : 'products'}</span>
              <button
                class="view-btn"
                type="button"
                onclick={(e) => (confirming = { form: e.currentTarget.form!, category: c })}
                disabled={used > 0 || categoryBusy || saving}
                title={used > 0 ? 'Move or delete its products first' : `Delete ${c}`}
                aria-label="Delete {c}"
              >
                <Icon name="trash" />
              </button>
            </form>
          {/each}
          <form
            class="add-category"
            method="POST"
            action="?/addCategory"
            use:enhance={() => {
              categoryBusy = true
              return async ({ result, update }) => {
                categoryBusy = false
                await update({ reset: result.type === 'success', navigate: false })
                if (result.type === 'success') {
                  newCategory = ''
                  notify(`Saved. ${result.data?.addedCategory} is added to your categories.`)
                }
              }
            }}
          >
            <label class="field">
              <span>New category</span>
              <input name="name" bind:value={newCategory} placeholder="e.g. Hoodies" minlength="2" maxlength="40" required />
            </label>
            <Button type="submit" disabled={categoryBusy || newCategory.trim().length < 2}><Icon name="plus" /> Add category</Button>
          </form>
          {#if form?.categoryError}<div class="errors"><p>{form.categoryError}</p></div>{/if}
        </div>
      </section>
    </div>
  {/if}
</main>

{#if view}
  {#key view.reference}
    <OrderDetails order={view} emailsCustomers={data.emailsCustomers} close={() => (viewRef = null)} />
  {/key}
{/if}
{#if confirming}
  <Modal title="Delete this category?" icon="trash" tone="danger" busy={saving} close={() => (confirming = null)}>
    <p><b>{confirming.category}</b> will be removed from the catalogue. No products use it.</p>
    {#snippet actions()}
      <Button variant="secondary" onclick={() => (confirming = null)} disabled={saving}>Keep category</Button>
      <Button variant="danger" onclick={() => confirming?.form.requestSubmit()} disabled={saving}>{saving ? 'Saving…' : 'Delete category'}</Button>
    {/snippet}
  </Modal>
{/if}
