<script lang="ts">
  import { enhance } from '$app/forms'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import ProductForm from '#lib/components/ProductForm.svelte'
  import type { AdminProduct } from '#lib/data.ts'
  import { colourSummary, itemPricing, money, orderStatuses, quantitySummary, totalQty } from '#lib/data.ts'

  let { data, form } = $props()
  const orders = $derived(data.orders)
  const products = $derived(data.products)
  let viewRef = $state<string | null>(null)
  let tab = $state<'orders' | 'products'>('orders')
  // undefined: closed, null: adding a new product, otherwise the product being edited.
  let editing = $state<AdminProduct | null | undefined>(undefined)

  const view = $derived(orders.find((o) => o.reference === viewRef) ?? null)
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
                <tr><th>Reference</th><th>Customer</th><th>Date</th><th>Products</th><th>Estimated total</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {#each orders as o (o.reference)}
                  <tr>
                    <td><b>{o.reference}</b></td>
                    <td>{o.customer.name}</td>
                    <td>{new Date(o.date).toLocaleDateString('en-NG')}</td>
                    <td>{o.items.length}</td>
                    <td><b>{money(o.total)}</b></td>
                    <td><span class="status {o.status.toLowerCase().replace(' ', '-')}">{o.status}</span></td>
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
              <span class="status {p.active ? 'confirmed' : 'new'}">{p.active ? 'Active' : 'Hidden'}</span>
              <button class="view-btn" onclick={() => (editing = p)}>Edit</button>
            </div>
          {/each}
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
    <ProductForm product={editing} close={() => (editing = undefined)} />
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
          <div><span>Delivery</span><b>{view.customer.location}</b></div>
        </div>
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
        <form method="POST" action="?/status" use:enhance={() => ({ update }) => update({ reset: false })}>
          <input type="hidden" name="id" value={view.id} />
          <label class="field">
            <span>Order status</span>
            <select name="status" value={view.status} onchange={(e) => e.currentTarget.form?.requestSubmit()}>
              {#each orderStatuses as x (x)}<option>{x}</option>{/each}
            </select>
          </label>
          {#if form?.message}<div class="errors"><p>{form.message}</p></div>{/if}
        </form>
      </div>
    </div>
  {/if}
</main>
