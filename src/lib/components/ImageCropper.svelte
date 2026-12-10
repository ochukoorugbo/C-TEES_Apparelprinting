<script lang="ts">
  /**
   * Lets the admin drag and zoom a photo inside a frame shaped like the product cards
   * (width / height = ASPECT), then exports exactly what is inside the frame.
   * Positions are kept in "frame widths", so the layout doesn't depend on the frame's pixel size.
   */
  const ASPECT = 1.15 // matches .product-image img in app.css
  const OUTPUT_WIDTH = 1200
  const FRAME_H = 1 / ASPECT

  let { file }: { file: File } = $props()

  let img = $state<HTMLImageElement>()
  let frame = $state<HTMLDivElement>()
  let natural = $state({ w: 0, h: 0 })
  let frameWidth = $state(0)
  let zoom = $state(1)
  let ox = $state(0)
  let oy = $state(0)
  let drag = $state.raw<{ id: number; x: number; y: number; ox: number; oy: number } | null>(null)

  const src = $derived(URL.createObjectURL(file))
  $effect(() => {
    const url = src
    return () => URL.revokeObjectURL(url)
  })

  // Image size in frame widths at the current zoom; at zoom 1 it just covers the frame.
  const size = (z: number) => {
    const { w, h } = natural
    if (!w || !h) return { w: 1, h: FRAME_H }
    const cover = Math.max(1 / w, FRAME_H / h)
    return { w: w * cover * z, h: h * cover * z }
  }
  const dims = $derived(size(zoom))

  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
  function place(x: number, y: number, d = dims) {
    ox = clamp(x, 1 - d.w, 0)
    oy = clamp(y, FRAME_H - d.h, 0)
  }

  function loaded() {
    if (!img) return
    natural = { w: img.naturalWidth, h: img.naturalHeight }
    zoom = 1
    const d = size(1)
    place((1 - d.w) / 2, (FRAME_H - d.h) / 2, d)
  }

  /** Zooms around the centre of the frame. */
  function setZoom(next: number) {
    const before = dims
    const fx = (0.5 - ox) / before.w
    const fy = (FRAME_H / 2 - oy) / before.h
    zoom = clamp(next, 1, 4)
    const after = size(zoom)
    place(0.5 - fx * after.w, FRAME_H / 2 - fy * after.h, after)
  }

  function pointerdown(e: PointerEvent & { currentTarget: HTMLElement }) {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox, oy }
  }
  function pointermove(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId || !frameWidth) return
    place(drag.ox + (e.clientX - drag.x) / frameWidth, drag.oy + (e.clientY - drag.y) / frameWidth)
  }
  const pointerup = () => (drag = null)

  function keydown(e: KeyboardEvent) {
    const step = e.shiftKey ? 0.05 : 0.01
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (moves[e.key]) {
      e.preventDefault()
      place(ox + moves[e.key][0], oy + moves[e.key][1])
    } else if (e.key === '+' || e.key === '=') setZoom(zoom + 0.1)
    else if (e.key === '-') setZoom(zoom - 0.1)
  }

  // Wheel/trackpad zoom. Added by hand because Svelte's onwheel is passive and can't stop the page scrolling.
  $effect(() => {
    if (!frame) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      setZoom(zoom - e.deltaY * 0.002)
    }
    frame.addEventListener('wheel', wheel, { passive: false })
    return () => frame?.removeEventListener('wheel', wheel)
  })

  /** The framed part of the photo as a JPEG, ready to upload. */
  export async function toFile(): Promise<File> {
    if (!img || !natural.w) throw new Error('The photo has not loaded yet.')
    const canvas = document.createElement('canvas')
    canvas.width = OUTPUT_WIDTH
    canvas.height = Math.round(OUTPUT_WIDTH * FRAME_H)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#f3efe8' // card background, shows through transparent PNGs
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, ox * OUTPUT_WIDTH, oy * OUTPUT_WIDTH, dims.w * OUTPUT_WIDTH, dims.h * OUTPUT_WIDTH)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    if (!blob) throw new Error('The photo could not be prepared.')
    const name = file.name.replace(/\.[^.]+$/, '') || 'photo'
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' })
  }
</script>

<div class="cropper">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (keyboard users move the photo with the arrow keys) -->
  <div
    class="cropper-frame"
    bind:this={frame}
    class:dragging={drag}
    style:aspect-ratio={ASPECT}
    bind:clientWidth={frameWidth}
    role="application"
    tabindex="0"
    aria-label="Photo position. Drag, or use the arrow keys to move it and + or - to zoom."
    onpointerdown={pointerdown}
    onpointermove={pointermove}
    onpointerup={pointerup}
    onpointercancel={pointerup}
    onkeydown={keydown}
  >
    <img
      bind:this={img}
      {src}
      alt=""
      draggable="false"
      onload={loaded}
      style:left="{ox * 100}%"
      style:top="{oy * ASPECT * 100}%"
      style:width="{dims.w * 100}%"
    />
    <div class="cropper-grid" aria-hidden="true"></div>
  </div>
  <div class="cropper-controls">
    <button type="button" onclick={() => setZoom(zoom - 0.2)} disabled={zoom <= 1} aria-label="Zoom out">−</button>
    <input type="range" min="1" max="4" step="0.01" value={zoom} oninput={(e) => setZoom(Number(e.currentTarget.value))} aria-label="Zoom" />
    <button type="button" onclick={() => setZoom(zoom + 0.2)} disabled={zoom >= 4} aria-label="Zoom in">+</button>
    <button type="button" class="cropper-reset" onclick={loaded}>Reset</button>
  </div>
  <small>Drag the photo to position it, and zoom to fill the frame. This is how it will look on the product card.</small>
</div>
