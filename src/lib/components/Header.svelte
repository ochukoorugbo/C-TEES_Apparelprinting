<script lang="ts">
  import { page } from '$app/state'
  import { cart } from '#lib/cart.svelte.ts'
  import { go, currentPage, type Page } from '#lib/nav.ts'
  import Icon from './Icon.svelte'

  let open = $state(false)
  let dark = $state(localStorage.getItem('c-tees-theme') === 'dark')
  const active = $derived(page.error ? null : currentPage(page.url.pathname))
  const cartCount = $derived(cart.items.length)

  $effect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('c-tees-theme', dark ? 'dark' : 'light')
  })

  const nav: [Page, string][] = [
    ['home', 'Home'],
    ['products', 'Products'],
    ['about', 'About Us'],
    ['contact', 'Contact Us'],
  ]
  const navigate = (target: Page) => {
    go(target)
    open = false
  }
</script>

<header class="site-header">
  <div class="shell nav-wrap">
    <button class="brand" onclick={() => go('home')} aria-label="C-TEES home">
      <span class="brand-mark">C</span>
      <span>C-TEES</span>
    </button>
    <nav class={open ? 'nav-links open' : 'nav-links'} aria-label="Main navigation">
      {#each nav as [id, label] (id)}
        <button class={active === id ? 'active' : ''} onclick={() => navigate(id)}>{label}</button>
      {/each}
      <button
        style="background-color: rgb(255, 255, 255)"
        class={active === 'cart' ? 'cart-button active' : 'cart-button'}
        onclick={() => navigate('cart')}
        aria-label={cartCount ? `View cart with ${cartCount} products` : 'View cart'}
      >
        <Icon name="cart" />
        {#if cartCount > 0}<span>{cartCount}</span>{/if}
      </button>
      <button
        class="theme-button bg-[var(--beige)] h-[52px]"
        onclick={() => (dark = !dark)}
        aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={dark ? 'Light mode' : 'Dark mode'}
      >
        <Icon name={dark ? 'sun' : 'moon'} />
      </button>
    </nav>
    <button class="menu-btn" onclick={() => (open = !open)} aria-label="Toggle menu">
      <Icon name={open ? 'close' : 'menu'} />
    </button>
  </div>
</header>
