<script lang="ts">
  import '../app.css'
  import { resolve } from '$app/paths'
  import { page } from '$app/state'
  import AdminHeader from '#lib/components/AdminHeader.svelte'
  import Footer from '#lib/components/Footer.svelte'
  import Header from '#lib/components/Header.svelte'
  import Toast from '#lib/components/Toast.svelte'

  let { children } = $props()
  const admin = $derived(`${page.url.pathname}/`.startsWith(`${resolve('/admin')}/`))
  // The sign-in page fills the window by itself.
  const signIn = $derived(page.url.pathname.startsWith(resolve('/admin/login')))
</script>

{#if signIn}
  {@render children()}
{:else if admin}
  <AdminHeader />
  {@render children()}
{:else}
  <Header />
  {@render children()}
  <Footer />
{/if}
<Toast />
