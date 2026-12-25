<script lang="ts">
  import { prefersReducedMotion } from 'svelte/motion'
  import { maxPerSize } from '#lib/data.ts'

  let { size, colour, value, change }: { size: string; colour: string; value: number; change: (n: number) => void } = $props()

  const clamp = (n: number) => Math.min(maxPerSize, Math.max(0, n))

  let field = $state<HTMLInputElement>()

  /** One more or one less: the number rolls in from the side it's heading. */
  function step(by: 1 | -1) {
    change(clamp(value + by))
    if (prefersReducedMotion.current) return
    field?.animate(
      [
        { lineHeight: by > 0 ? '64px' : '24px', color: 'transparent' },
        { lineHeight: '44px', color: getComputedStyle(field).color },
      ],
      { duration: 160, easing: 'ease-out' },
    )
  }

  function oninput(e: Event & { currentTarget: HTMLInputElement }) {
    const input = e.currentTarget
    const digits = input.value.replace(/\D/g, '')
    const quantity = clamp(Number(digits))
    // Left empty while typing; `onblur` puts the 0 back.
    input.value = digits && String(quantity)
    change(quantity)
  }
</script>

<div class="qty-row">
  <b>{size}</b>
  <div>
    <button type="button" onclick={() => step(-1)} disabled={value === 0} aria-label="One less {colour} {size}">−</button>
    <input
      bind:this={field}
      type="text"
      inputmode="numeric"
      autocomplete="off"
      {value}
      aria-label="Quantity of {colour} {size}"
      {oninput}
      onfocus={(e) => e.currentTarget.select()}
      onblur={(e) => (e.currentTarget.value = String(value))}
    />
    <button type="button" onclick={() => step(1)} aria-label="One more {colour} {size}">+</button>
  </div>
</div>
