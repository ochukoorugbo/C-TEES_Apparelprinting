<script lang="ts">
  import { enhance } from '$app/forms'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import Modal from '#lib/components/Modal.svelte'
  import ProductForm from '#lib/components/ProductForm.svelte'
  import type { AdminProduct } from '#lib/data.ts'
  import {
    colourSummary,
    deliveryEstimate,
    itemPricing,
    money,
    orderStatuses,
    paymentMethodLabels,
    progressStages,
    quantitySummary,
    shortDate,
    statusTone,
    totalQty,
  } from '#lib/data.ts'

  let { data, form } = $props()
  const orders = $derived(data.orders)
  const products = $derived(data.products)
  const categories = $derived(data.categories)
  let newCategory = $state('')
  let categoryBusy = $state(false)
  const productCount = (category: string) => products.filter((p) => p.category === category).length
  // The change waiting for a yes in a confirmation modal; confirming submits its form.
  let confirming = $state.raw<{ kind: 'payment' | 'cancel' | 'category'; form: HTMLFormElement; category?: string } | null>(null)
  let saving = $state(false)
  const ask = (kind: 'payment' | 'cancel' | 'category', e: MouseEvent & { currentTarget: HTMLButtonElement }, category?: string) =>
    (confirming = { kind, form: e.currentTarget.form!, category })
  // Keeps the order modal open and the form values as they are after status/payment changes.
  const keepOpen = () => {
    saving = true
    return async ({ update }: { update: (opts?: { reset?: boolean }) => Promise<void> }) => {
      confirming = null
      try {
        await update({ reset: false })
      } finally {
        saving = false
      }
    }
  }
  let viewRef = $state<string | null>(null)
  let tab = $state<'orders' | 'products'>('orders')
  // undefined: closed, null: adding a new product, otherwise the product being edited.
  let editing = $state<AdminProduct | null | undefined>(undefined)

  const view = $derived(orders.find((o) => o.reference === viewRef) ?? null)
  // The stage picked in the dropdown; goes back to the order's own status when the order changes.
  let nextStatus = $derived(view?.status)
  const totalPieces = (o: (typeof orders)[number]) => o.items.reduce((sum, x) => sum + totalQty(x), 0)
  const counts = $derived(orderStatuses.map((x) => [x, orders.filter((o) => o.status === x).length] as const))
  const settings = ['Print position charges', 'Design assistance fee', 'Quantity discounts', 'Available colours & sizes']

  const hour = new Date().getHours()
  const timeOfDay = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const firstName = $derived(data.adminName.split(/\s+/)[0])
  const greeting = $derived(firstName ? `${timeOfDay}, ${firstName}.` : `${timeOfDay}.`)
  const initials = $derived(
    data.adminName
      ? data.adminName
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0])
          .join('')
          .toUpperCase()
      : data.adminEmail.slice(0, 2).toUpperCase(),
  )
</script>

<svelte:window
  onkeydown={(e) => {
    if (e.key !== 'Escape') return
    viewRef = null
    editing = undefined
  }}
/>

<main class="admin-page">
  <div class="shell admin-head">
    <div>
      <span class="eyebrow">ADMIN</span>
      <h1>{greeting}</h1>
      <p>Here is what is happening with C-Tees orders.</p>
    </div>
    <form method="POST" action="?/logout" use:enhance>
      <div class="admin-avatar" title={data.adminName ? `${data.adminName} (${data.adminEmail})` : data.adminEmail}>{initials}</div>
      <a class="admin-signout" href="/admin/profile">Edit profile</a>
      <button class="admin-signout" type="submit">Sign out</button>
    </form>
  </div>
  <div class="shell admin-tabs">
    <button class={tab === 'orders' ? 'active' : ''} onclick={() => (tab = 'orders')}>Order management</button>
    <button class={tab === 'products' ? 'active' : ''} onclick={() => (tab = 'products')}>Product management</button>
  </div>
  {#if tab === 'orders'}
    <div class="shell">
      <div class="stat-grid">
        <div><span>Total orders</span><b>{orders.length}</b><small>All time</small></div>
        {#each counts as [x, n] (x)}
          <div><span>{x}</span><b>{n}</b><small>Current</small></div>
        {/each}
      </div>
      <section class="admin-card">
        <div class="admin-card-title">
          <div>
            <h2>Recent orders</h2>
            <p>Review and manage incoming custom orders.</p>
          </div>
          <button>Export list</button>
        </div>
        {#if orders.length}
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Reference</th><th>Customer</th><th>Date</th><th>Products</th><th>Estimated total</th><th>Payment</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {#each orders as o (o.reference)}
                  <tr>
                    <td><b>{o.reference}</b></td>
                    <td>{o.customer.name}</td>
                    <td>{new Date(o.date).toLocaleDateString('en-NG')}</td>
                    <td>{o.items.length}</td>
                    <td><b>{money(o.total)}</b></td>
                    <td><span class="status {o.paymentStatus === 'Paid' ? 'done' : 'new'}">{o.paymentStatus}</span></td>
                    <td><span class="status {statusTone(o.status)}">{o.status}</span></td>
                    <td><button class="view-btn" onclick={() => (viewRef = o.reference)}>View details</button></td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {:else}
          <div class="empty-state"><b>No orders yet</b><p>Submitted orders will appear here automatically.</p></div>
        {/if}
      </section>
    </div>
  {:else}
    <div class="shell">
      <section class="admin-card">
        <div class="admin-card-title">
          <div>
            <h2>Products</h2>
            <p>Manage catalogue availability and base pricing.</p>
          </div>
          <Button onclick={() => (editing = null)}><Icon name="plus" /> Add product</Button>
        </div>
        <div class="admin-products">
          {#each products as p (p.id)}
            <div>
              <img src={p.image} alt="" />
              <div><b>{p.name}</b><span>{p.category} · {p.colors.length} colours</span></div>
              <strong>{money(p.price)}</strong>
              <span class="status {p.active ? 'done' : 'new'}">{p.active ? 'Active' : 'Hidden'}</span>
              <button class="view-btn" onclick={() => (editing = p)}>Edit</button>
            </div>
          {/each}
        </div>
      </section>
      <section class="admin-card">
        <div class="admin-card-title">
          <div>
            <h2>Categories</h2>
            <p>Group products in the catalogue. A category can be deleted once no product uses it.</p>
          </div>
        </div>
        <div class="admin-categories">
          {#each categories as c (c)}
            {@const count = productCount(c)}
            <form
              method="POST"
              action="?/deleteCategory"
              use:enhance={keepOpen}
            >
              <input type="hidden" name="name" value={c} />
              <b>{c}</b>
              <span>{count} {count === 1 ? 'product' : 'products'}</span>
              <button
                class="view-btn"
                type="button"
                onclick={(e) => ask('category', e, c)}
                disabled={count > 0 || categoryBusy || saving}
                title={count > 0 ? 'Move or delete its products first' : `Delete ${c}`}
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
                await update({ reset: result.type === 'success' })
                if (result.type === 'success') newCategory = ''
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
      <section class="admin-card settings-grid">
        {#each settings as x (x)}
          <button><b>{x}</b><span>Configure catalogue settings →</span></button>
        {/each}
      </section>
    </div>
  {/if}
  {#if editing !== undefined}
    <ProductForm product={editing} {categories} close={() => (editing = undefined)} />
  {/if}
  {#if view}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (Escape closes the modal via the window handler) -->
    <div class="modal-backdrop" onclick={() => (viewRef = null)}>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="order-modal" onclick={(e) => e.stopPropagation()}>
        <button class="modal-close" onclick={() => (viewRef = null)} aria-label="Close"><Icon name="close" /></button>
        <span class="eyebrow">ORDER DETAILS</span>
        <h2>{view.reference}</h2>
        <div class="modal-customer">
          <div><span>Customer</span><b>{view.customer.name}</b><small>{view.customer.email}<br />{view.customer.phone}</small></div>
          <div>
            <span>Delivery</span><b>{view.customer.location}</b>
            <small>
              {view.estimatedDelivery
                ? `Estimated ${totalPieces(view) > 10 ? 'from ' : 'by '}${shortDate(view.estimatedDelivery)}`
                : deliveryEstimate(totalPieces(view)).label}
            </small>
          </div>
        </div>
        <div class="modal-controls">
          <form method="POST" action="?/status" use:enhance={keepOpen}>
            <input type="hidden" name="id" value={view.id} />
            <label class="field">
              <span>Order status</span>
              <select name="status" bind:value={nextStatus}>
                {#each progressStages as x (x)}<option>{x}</option>{/each}
                {#if view.status === 'Cancelled'}<option>Cancelled</option>{/if}
              </select>
            </label>
            <Button type="submit" disabled={saving || nextStatus === view.status}>Update status</Button>
          </form>
          <form method="POST" action="?/payment" use:enhance={keepOpen}>
            <input type="hidden" name="id" value={view.id} />
            <input type="hidden" name="paymentStatus" value={view.paymentStatus === 'Paid' ? 'Not paid' : 'Paid'} />
            <div class="field">
              <span>Payment{view.paymentMethod ? ` · ${paymentMethodLabels[view.paymentMethod]}` : ''}</span>
              <b class="payment-state {view.paymentStatus === 'Paid' ? 'paid' : ''}">{view.paymentStatus}</b>
            </div>
            <button type="button" class="btn btn-secondary" onclick={(e) => ask('payment', e)} disabled={saving}>
              {view.paymentStatus === 'Paid' ? 'Mark as not paid' : 'Mark as paid'}
            </button>
          </form>
          {#if view.status !== 'Cancelled'}
            <form class="cancel-order" method="POST" action="?/status" use:enhance={keepOpen}>
              <input type="hidden" name="id" value={view.id} />
              <input type="hidden" name="status" value="Cancelled" />
              <button type="button" onclick={(e) => ask('cancel', e)} disabled={saving}>Cancel this order</button>
            </form>
          {/if}
        </div>
        {#if form?.message}<div class="errors"><p>{form.message}</p></div>{/if}
        {#each view.items as x (x.uid)}
          <div class="modal-item">
            <img src={x.product.image} alt="" />
            <div>
              <h3>{x.product.name}</h3>
              <p>{colourSummary(x)} · {totalQty(x)} pieces<br />{quantitySummary(x)}<br />{x.positions.join(', ')}</p>
              {#if x.designNotes}<p><b>Notes:</b> {x.designNotes}</p>{/if}
              {#each x.files as f (f.path)}
                <a class="view-btn" href="/admin/files/{f.path}" data-sveltekit-reload>Download {f.name}</a>
              {/each}
            </div>
            <b>{money(itemPricing(x).total)}</b>
          </div>
        {/each}
        <div class="modal-total"><span>Estimated total</span><b>{money(view.total)}</b></div>
        {#if view.events.length}
          <ol class="modal-history">
            {#each view.events.toReversed() as e, i (i)}<li><b>{e.status}</b><span>{shortDate(e.date)}</span></li>{/each}
          </ol>
        {/if}
      </div>
    </div>
  {/if}
</main>

{#if confirming?.kind === 'category'}
  <Modal title="Delete this category?" icon="trash" tone="danger" busy={saving} close={() => (confirming = null)}>
    <p><b>{confirming.category}</b> will be removed from the catalogue. No products use it.</p>
    {#snippet actions()}{@render confirmButtons('Keep category', 'Delete category', true)}{/snippet}
  </Modal>
{:else if confirming && view}
  {@const cancelling = confirming.kind === 'cancel'}
  {@const paid = view.paymentStatus === 'Paid'}
  <Modal
    title={cancelling ? 'Cancel this order?' : paid ? 'Mark as not paid?' : 'Mark as paid?'}
    icon={cancelling ? 'close' : 'card'}
    tone={cancelling || paid ? 'danger' : 'success'}
    busy={saving}
    close={() => (confirming = null)}
  >
    <p>
      {#if cancelling}
        The customer will see this order as cancelled on Track Order.
        {#if paid}It’s already paid, and cancelling doesn’t refund it. Send any refund separately.{/if}
      {:else if paid}
        The customer will be asked to pay for this order again on Track Order.
      {:else}
        Only do this once you’ve received the money. Paystack payments are marked as paid automatically.
      {/if}
    </p>
    <div class="dialog-total"><span>Order reference</span><b>{view.reference}</b></div>
    <div class="dialog-total"><span>Order total</span><b>{money(view.total)}</b></div>
    {#snippet actions()}
      {@render confirmButtons(
        cancelling ? 'Keep order' : 'Go back',
        cancelling ? 'Cancel order' : paid ? 'Mark as not paid' : 'Mark as paid',
        cancelling || paid,
      )}
    {/snippet}
  </Modal>
{/if}

{#snippet confirmButtons(no: string, yes: string, danger: boolean)}
  <Button variant="secondary" onclick={() => (confirming = null)} disabled={saving}>{no}</Button>
  <Button variant={danger ? 'danger' : 'primary'} onclick={() => confirming?.form.requestSubmit()} disabled={saving}>{saving ? 'Saving…' : yes}</Button>
{/snippet}
