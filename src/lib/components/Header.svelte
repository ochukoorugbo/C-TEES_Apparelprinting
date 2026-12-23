<script lang="ts">
  import { navigating, page } from '$app/state'
  import { cart } from '#lib/cart.svelte.ts'
  import { go, currentPage, type Page } from '#lib/nav.ts'
  import Icon from './Icon.svelte'
  import ThemeButton from './ThemeButton.svelte'

  let open = $state(false)
  // While a page is loading, highlight where we're going so the underline moves on click, not after the load.
  const active = $derived(navigating.to?.url ? currentPage(navigating.to.url.pathname) : page.error ? null : currentPage(page.url.pathname))
  const cartCount = $derived(cart.items.length)

  const nav: [Page, string][] = [
    ['home', 'Home'],
    ['products', 'Products'],
    ['about', 'About Us'],
    ['contact', 'Contact Us'],
    ['track', 'Track Order'],
  ]
  // One underline that slides to the active link (instead of a separate underline per link).
  let navEl = $state<HTMLElement>()
  let links: Record<string, HTMLButtonElement> = $state({})
  let underline = $state({ left: 0, width: 0, visible: false })
  let ready = $state(false) // no slide on first paint, only when navigating
  function placeUnderline() {
    const el = active ? links[active] : undefined
    // Off-menu pages (cart, admin, errors): fade out where it is rather than jumping.
    if (el) underline = { left: el.offsetLeft, width: el.offsetWidth, visible: true }
    else underline.visible = false
  }
  $effect(() => {
    void active
    placeUnderline()
    requestAnimationFrame(() => (ready = true))
  })
  $effect(() => {
    if (!navEl) return
    // Link widths change when the font loads or the window resizes.
    const observer = new ResizeObserver(placeUnderline)
    observer.observe(navEl)
    document.fonts?.ready.then(placeUnderline)
    return () => observer.disconnect()
  })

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
    <nav class={open ? 'nav-links open' : 'nav-links'} aria-label="Main navigation" bind:this={navEl}>
      {#each nav as [id, label] (id)}
        <button bind:this={links[id]} class={active === id ? 'active' : ''} aria-current={active === id ? 'page' : undefined} onclick={() => navigate(id)}>
          {label}
        </button>
      {/each}
      <span
        class="nav-underline"
        class:ready
        aria-hidden="true"
        style:transform="translateX({underline.left}px)"
        style:width="{underline.width}px"
        style:opacity={underline.visible ? 1 : 0}
      ></span>
    </nav>
    <div class="nav-tools">
      <button
        style="background-color: rgb(255, 255, 255)"
        class={active === 'cart' ? 'cart-button active' : 'cart-button'}
        onclick={() => navigate('cart')}
        aria-label={cartCount ? `View cart with ${cartCount} ${cartCount === 1 ? 'product' : 'products'}` : 'View cart'}
      >
        <Icon name="cart" />
        {#if cartCount > 0}<span>{cartCount}</span>{/if}
      </button>
      <ThemeButton />
      <button class="menu-btn" onclick={() => (open = !open)} aria-label="Menu" aria-expanded={open}>
        <Icon name={open ? 'close' : 'menu'} />
      </button>
    </div>
  </div>
</header>
