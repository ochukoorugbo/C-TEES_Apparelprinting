<script lang="ts">
  let { eyebrow, title, copy }: { eyebrow?: string; title: string; copy?: string } = $props()
</script>

<div class="section-heading">
  {#if eyebrow}<span>{eyebrow}</span>{/if}
  <h2>{title}</h2>
  {#if copy}<p>{copy}</p>{/if}
</div>
