<script lang="ts">
  import type { Snippet } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import { slide } from 'svelte/transition'

  /** A question that opens to show its choices, and shows the answer (`summary`) while closed. Styled as the colour rows (`.spec-row`). */
  let { title, summary, open, toggle, children }: { title: string; summary: string; open: boolean; toggle: () => void; children: Snippet } = $props()

  const id = $props.id()
  let row: HTMLElement
  // Closing the row above can move this one out of view.
  const keepInView = () => row.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion.current ? 'instant' : 'smooth' })
</script>

<div class="spec-row" class:open bind:this={row}>
  <button type="button" class="spec-row-head" aria-expanded={open} aria-controls={id} onclick={toggle}>
    <span class="spec-row-name"><b>{title}</b><span class="spec-row-answer">{summary}</span></span>
    <span class="spec-row-count">{open ? 'Close' : 'Change'}</span>
  </button>
  {#if open}
    <div {id} class="spec-row-body" transition:slide={{ duration: prefersReducedMotion.current ? 0 : 260 }} onintroend={keepInView}>
      {@render children()}
    </div>
  {/if}
</div>
