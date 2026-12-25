<script lang="ts">
  import { onMount } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import type { Product } from '#lib/data.ts'

  /** `startColour` opens the gallery on that colour's photo, if it has one. */
  let { product, startColour }: { product: Product; startColour?: string } = $props()

  /** The product's own photo, then each colour that has a different one. */
  const photos = $derived.by(() => {
    const list = [{ src: product.image, alt: product.name }]
    for (const { name, image } of product.colors) {
      if (image && !list.some((photo) => photo.src === image)) list.push({ src: image, alt: `${product.name} in ${name}` })
    }
    return list
  })

  let strip = $state<HTMLElement>()
  let current = $state(0)

  const show = (index: number) => strip?.scrollTo({ left: index * strip.clientWidth, behavior: prefersReducedMotion.current ? 'instant' : 'smooth' })

  const colourIndex = (color?: string) => {
    const image = product.colors.find((c) => c.name === color)?.image
    return photos.findIndex((photo) => photo.src === image)
  }

  /** Moves to a colour's photo, if it has one. */
  export function showColour(color: string) {
    const index = colourIndex(color)
    if (index >= 0) show(index)
  }

  onMount(() => {
    const index = colourIndex(startColour)
    if (strip && index > 0) strip.scrollLeft = index * strip.clientWidth
  })
</script>

<div class="product-gallery">
  <div class="gallery-photos" bind:this={strip} onscroll={(e) => (current = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
    {#each photos as photo (photo.src)}<img src={photo.src} alt={photo.alt} />{/each}
  </div>
  {#if photos.length > 1}
    <span class="gallery-count" aria-hidden="true">{current + 1}/{photos.length}</span>
    <div class="gallery-dots">
      {#each photos as photo, i (photo.src)}
        <button type="button" aria-label="Show photo {i + 1} of {photos.length}" aria-current={i === current} onclick={() => show(i)}></button>
      {/each}
    </div>
  {/if}
</div>
