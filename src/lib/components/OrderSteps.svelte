<script lang="ts">
  import Icon, { type IconName } from './Icon.svelte'

  /** Progress through the order. Finished steps can be clicked to go back; later ones can't be opened yet. */
  let { steps, step, go }: { steps: { label: string; icon: IconName }[]; step: number; go: (step: number) => void } = $props()
</script>

<nav class="shell" aria-label="Order steps">
  <ol class="order-steps">
    {#each steps as { label, icon }, i (label)}
      {@const done = i < step}
      <li class:done class:current={i === step}>
        <button
          type="button"
          aria-label={done ? `${label}, done. Go back to change it` : label}
          aria-current={i === step ? 'step' : undefined}
          disabled={i > step}
          onclick={() => done && go(i)}
        >
          <span class="order-step-icon"><Icon name={icon} /><i><Icon name="check" /></i></span>
          <b>{label}</b>
        </button>
      </li>
    {/each}
  </ol>
</nav>
