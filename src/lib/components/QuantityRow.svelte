<script lang="ts">
  let { size, value, change }: { size: string; value: number; change: (n: number) => void } = $props()
</script>

<div class="qty-row">
  <b>{size}</b>
  <div>
    <button onclick={() => change(Math.max(0, value - 1))}>−</button>
    <span>{value}</span>
    <button onclick={() => change(value + 1)}>+</button>
  </div>
</div>
