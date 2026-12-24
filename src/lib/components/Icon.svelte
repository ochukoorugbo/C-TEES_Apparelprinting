<script lang="ts">
  export type IconName =
    | 'arrow'
    | 'check'
    | 'upload'
    | 'menu'
    | 'close'
    | 'plus'
    | 'trash'
    | 'star'
    | 'cart'
    | 'sun'
    | 'moon'
    | 'eye'
    | 'eye-off'
    | 'card'
    | 'bank'
    | 'truck'
    | 'search'
    | 'download'
    | 'phone'
    | 'mail'
    | 'chat'
    | 'shirt'
    | 'brush'
    | 'receipt'
    | 'person'
  let { name }: { name: IconName } = $props()
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  {#if name === 'arrow'}
    <path d="M5 12h14m-5-5 5 5-5 5" />
  {:else if name === 'check'}
    <path d="m5 12 4 4L19 6" />
  {:else if name === 'upload'}
    <path d="M12 16V4m0 0L7 9m5-5 5 5M5 19h14" />
  {:else if name === 'menu'}
    <path d="M4 7h16M4 12h16M4 17h16" />
  {:else if name === 'close'}
    <path d="m6 6 12 12M18 6 6 18" />
  {:else if name === 'plus'}
    <path d="M12 5v14M5 12h14" />
  {:else if name === 'trash'}
    <path d="M5 7h14m-9 4v5m4-5v5M9 7l1-2h4l1 2m2 0-1 12H8L7 7" />
  {:else if name === 'star'}
    <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
  {:else if name === 'cart'}
    <path d="M3 4h2l1.7 10.2a2 2 0 0 0 2 1.7h7.9a2 2 0 0 0 1.9-1.4L21 7H6" /><path d="M9 20h.01M17 20h.01" />
  {:else if name === 'sun'}
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  {:else if name === 'moon'}
    <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" />
  {:else if name === 'eye'}
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
  {:else if name === 'eye-off'}
    <path
      d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"
    />
  {:else if name === 'card'}
    <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" />
  {:else if name === 'bank'}
    <path d="M3 9.5 12 4l9 5.5M4 20h16M6 10v7m4-7v7m4-7v7m4-7v7" />
  {:else if name === 'truck'}
    <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.5" /><circle cx="17" cy="17.5" r="1.5" />
  {:else if name === 'search'}
    <circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" />
  {:else if name === 'download'}
    <path d="M12 4v12m0 0 5-5m-5 5-5-5M5 20h14" />
  {:else if name === 'phone'}
    <path d="M6 4h3l1.5 4.5-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2L20 15v3a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2Z" />
  {:else if name === 'mail'}
    <rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" />
  {:else if name === 'chat'}
    <path d="M4 20l1.3-4A8 8 0 1 1 8.5 19L4 20Z" />
  {:else if name === 'shirt'}
    <path d="M8 4 3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3c-1 2-2 3-4 3S9 6 8 4Z" />
  {:else if name === 'brush'}
    <path d="M4 20c3 0 5-1 5-4a3 3 0 0 1 3-3l8-8-1-1-8 8M12 13l-1-1M9 16l-1-2" />
  {:else if name === 'receipt'}
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6" />
  {:else if name === 'person'}
    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3-6 8-6s8 2 8 6" />
  {/if}
</svg>
