<script lang="ts">
  import { enhance, type SubmitFunction } from '$app/forms'
  import { resolve } from '$app/paths'
  import { page } from '$app/state'
  import { notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import ThemeButton from './ThemeButton.svelte'

  const admin = resolve('/admin')
  const current = $derived(page.url.pathname !== admin ? null : page.url.searchParams.get('tab') === 'products' ? 'products' : 'orders')
  // The part of Products that is open, shown as "Products > Edit".
  const section = $derived.by(() => {
    if (current !== 'products') return ''
    if (page.url.searchParams.has('add')) return 'Add'
    if (page.url.searchParams.has('categories')) return 'Categories'
    const id = page.url.searchParams.get('edit')
    return page.data.products?.some((p: { id: string }) => p.id === id) ? 'Edit' : ''
  })

  const signOut: SubmitFunction = () => {
    notifyLoading('Signing out…')
    return async ({ update }) => {
      await update()
      stopLoading()
    }
  }
</script>

<header class="site-header admin-bar">
  <div class="shell">
    <a class="brand" href={admin}><span class="brand-mark">C</span><span>C-TEES <small>Admin</small></span></a>
    <nav aria-label="Admin">
      <a href={admin} aria-current={current === 'orders' ? 'page' : undefined}>Orders</a>
      <div class="nav-trail">
        <a href="{admin}?tab=products" class:parent={section} aria-current={current === 'products' && !section ? 'page' : undefined}>Products</a>
        {#if section}<span aria-hidden="true">›</span><b aria-current="page">{section}</b>{/if}
      </div>
    </nav>
    <div class="admin-bar-links">
      <a href={resolve('/')}>View shop</a>
      <a href={resolve('/admin/profile')}>Edit profile</a>
      <form method="POST" action="{admin}?/logout" use:enhance={signOut}><button type="submit">Sign out</button></form>
      <ThemeButton />
    </div>
  </div>
</header>
