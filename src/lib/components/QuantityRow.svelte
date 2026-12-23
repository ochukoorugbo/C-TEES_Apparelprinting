<script lang="ts">
  import { maxPerSize } from '#lib/data.ts'

  let { size, colour, value, change }: { size: string; colour: string; value: number; change: (n: number) => void } = $props()

  const clamp = (n: number) => Math.min(maxPerSize, Math.max(0, n))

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
    <button type="button" onclick={() => change(clamp(value - 1))} disabled={value === 0} aria-label="One less {colour} {size}">−</button>
    <input
      type="text"
      inputmode="numeric"
      autocomplete="off"
      {value}
      aria-label="Quantity of {colour} {size}"
      {oninput}
      onfocus={(e) => e.currentTarget.select()}
      onblur={(e) => (e.currentTarget.value = String(value))}
    />
    <button type="button" onclick={() => change(clamp(value + 1))} aria-label="One more {colour} {size}">+</button>
  </div>
</div>
