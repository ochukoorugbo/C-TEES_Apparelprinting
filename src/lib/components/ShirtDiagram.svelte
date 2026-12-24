<script lang="ts">
  /**
   * A drawing of the front or back of a shirt with the print positions marked, to tap. The same positions are
   * always offered as ordinary buttons too, so the marks are left out for keyboards and screen readers.
   */
  let { hex, positions, toggle }: { hex: string; positions: string[]; toggle: (position: string) => void } = $props()

  let side = $state<'Front' | 'Back'>('Front')
  // Left and right are the wearer's. Sizes are percentages of the drawing.
  const zones = [
    { name: 'Front', side: 'Front', left: 35, top: 40, width: 30, height: 38 },
    { name: 'Left Chest', side: 'Front', left: 55, top: 22, width: 14, height: 14 },
    { name: 'Left Sleeve', side: 'Front', left: 81.5, top: 26, width: 11, height: 14 },
    { name: 'Right Sleeve', side: 'Front', left: 7.5, top: 26, width: 11, height: 14 },
    { name: 'Back', side: 'Back', left: 32, top: 24, width: 36, height: 46 },
  ]
</script>

<div class="shirt-diagram">
  <div class="shirt-drawing">
    <svg viewBox="0 0 200 190" role="img" aria-label="{side} of the shirt">
      <path
        d="M70 14 28 32 6 78l32 15 10-18v101h104V75l10 18 32-15-22-46-42-18c-6 13-17 19-30 19S76 27 70 14Z"
        fill={hex}
        stroke="#8b9099"
        stroke-width="1.5"
        stroke-linejoin="round"
      />
      <path
        d={side === 'Front' ? 'M70 14c6 13 17 19 30 19s24-6 30-19' : 'M70 14c8 6 18 8 30 8s22-2 30-8'}
        fill="none"
        stroke="#8b9099"
        stroke-width="4"
        opacity=".6"
      />
      <path d="M48 75c2 30 1 66 0 101M152 75c-2 30-1 66 0 101" fill="none" stroke="#8b9099" stroke-width="2" opacity=".5" />
    </svg>
    <div aria-hidden="true">
      {#each zones.filter((zone) => zone.side === side) as zone (zone.name)}
        <button
          type="button"
          tabindex="-1"
          class:selected={positions.includes(zone.name)}
          title={zone.name}
          style:left="{zone.left}%"
          style:top="{zone.top}%"
          style:width="{zone.width}%"
          style:height="{zone.height}%"
          onclick={() => toggle(zone.name)}
        ></button>
      {/each}
    </div>
  </div>
  <div class="shirt-sides" role="group" aria-label="Side of the shirt">
    {#each ['Front', 'Back'] as const as name (name)}
      <button type="button" aria-pressed={side === name} onclick={() => (side = name)}>{name}</button>
    {/each}
  </div>
</div>
