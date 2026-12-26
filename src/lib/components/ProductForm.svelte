<script lang="ts">
  import { enhance } from '$app/forms'
  import { beforeNavigate, goto } from '$app/navigation'
  import { colourMissingPhoto, maxProductImageBytes, maxProductUploadBytes, money, printMethods, productImageTypes, type AdminProduct } from '#lib/data.ts'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import { photoColour } from '#lib/photo-colour.ts'
  import { onDestroy, tick } from 'svelte'
  import Button from './Button.svelte'
  import Icon from './Icon.svelte'
  import ImageCropper from './ImageCropper.svelte'
  import Modal from './Modal.svelte'

  /** Adds or edits a product on one page, beside a preview of how it looks in the shop. Render it keyed by product. */
  let { product, categories, back, saved }: { product: AdminProduct | null; categories: string[]; back: string; saved: (id: string) => void } = $props()

  const usualSizes = ['S', 'M', 'L', 'XL', '2XL', '3XL', 'Adjustable']

  // The form's starting values; edits stay local until the admin saves.
  const start = () => product
  let name = $state(start()?.name ?? '')
  let description = $state(start()?.description ?? '')
  let price = $state<number | null>(start()?.price ?? null)
  let active = $state(start()?.active ?? true)
  let sizeOptions = $state([...new Set([...usualSizes, ...(start()?.sizes ?? [])])])
  let sizes = $state(start()?.sizes ?? [])
  let otherSize = $state('')
  /** `image` is what's shown: the saved photo, or a preview of `photo`, a new one to upload. */
  type Colour = { name: string; hex: string; image?: string; photo?: File }
  let colors = $state<Colour[]>(start()?.colors.map((c) => ({ ...c })) ?? [{ name: '', hex: '#142B49' }])
  const currentImage = start()?.image ?? ''
  let picked = $state<File | null>(null)
  let cropper = $state<ImageCropper>()
  // The colour photo being positioned, before it's used.
  let framing = $state.raw<{ color: Colour; file: File } | null>(null)
  let colourCropper = $state<ImageCropper>()
  let framingError = $state('')
  let preparing = $state(false)
  const previews: string[] = []
  onDestroy(() => previews.forEach((url) => URL.revokeObjectURL(url)))

  let saving = $state(false)
  let error = $state('')
  let changed = $state(false)
  // Marks the colour that stopped the last save, until it gets a photo.
  let needsPhoto = $state.raw<Colour | null>(null)
  // Where the admin was heading when unsaved changes stopped them.
  let leavingTo = $state<string | null>(null)
  let mayLeave = false

  // A product's own order is kept; newly chosen sizes follow the order of the buttons.
  const orderedSizes = $derived(sizeOptions.filter((x) => sizes.includes(x)))

  beforeNavigate(({ cancel, to, willUnload }) => {
    if (!changed || mayLeave || to?.url.pathname.endsWith('/login')) return
    cancel()
    if (!willUnload && to) leavingTo = to.url.href
  })
  async function leave() {
    mayLeave = true
    await goto(leavingTo ?? back)
  }

  function pickImage(event: Event & { currentTarget: HTMLInputElement }) {
    const file = event.currentTarget.files?.[0]
    error = ''
    if (!file) return
    if (!productImageTypes.includes(file.type)) error = 'The photo must be a PNG, JPG or WebP image.'
    else if (file.size > maxProductImageBytes) error = 'The photo must be 5 MB or smaller.'
    if (error) {
      event.currentTarget.value = ''
      return
    }
    picked = file
  }

  function pickColourPhoto(color: Colour, input: HTMLInputElement) {
    const file = input.files?.[0]
    // Lets the same photo be chosen again.
    input.value = ''
    error = ''
    framingError = ''
    if (!file) return
    // No size limit: only the framed part is uploaded, scaled down.
    if (!productImageTypes.includes(file.type)) error = 'The photo must be a PNG, JPG or WebP image.'
    else framing = { color, file }
  }
  async function useColourPhoto() {
    if (!framing || !colourCropper) return
    const { color } = framing
    preparing = true
    try {
      const photo = await colourCropper.toFile(1000)
      color.hex = await photoColour(photo)
      color.photo = photo
      color.image = URL.createObjectURL(photo)
      previews.push(color.image)
      changed = true
      if (needsPhoto === color) {
        needsPhoto = null
        error = ''
      }
      framing = null
    } catch {
      framingError = 'We couldn’t use that photo. Please try another one.'
    } finally {
      preparing = false
    }
  }

  function toggleSize(size: string) {
    sizes = sizes.includes(size) ? sizes.filter((x) => x !== size) : [...sizes, size]
    changed = true
  }
  function addSize() {
    // Sizes are saved as a list separated by commas.
    const size = otherSize.replaceAll(',', ' ').trim()
    if (!size) return
    const known = sizeOptions.find((x) => x.toLowerCase() === size.toLowerCase())
    if (!known) sizeOptions.push(size)
    if (!sizes.includes(known ?? size)) toggleSize(known ?? size)
    otherSize = ''
  }
</script>

<form
  class="product-form"
  method="POST"
  action="?/product"
  enctype="multipart/form-data"
  oninput={() => (changed = true)}
  use:enhance={async ({ formData, cancel }) => {
    error = ''
    if (!sizes.length) error = 'Choose at least one size.'
    else if (!formData.has('methods')) error = 'Choose at least one print method.'
    else if (new Set(colors.map((c) => c.name.trim().toLowerCase())).size < colors.length) error = 'Give each colour a different name.'
    needsPhoto = error ? null : (colourMissingPhoto(colors, product?.colors ?? []) ?? null)
    if (needsPhoto) error = `Add a photo of ${needsPhoto.name.trim()}.`
    if (error) return cancel()
    saving = true
    notifyLoading(product ? `Saving ${name.trim()}…` : `Adding ${name.trim()}…`)
    // Upload only the part of the photo inside the frame, as positioned by the admin.
    if (picked && cropper) {
      try {
        formData.set('image', await cropper.toFile())
      } catch (e) {
        error = e instanceof Error ? e.message : 'The photo could not be prepared.'
        saving = false
        stopLoading()
        cancel()
        return
      }
    }
    colors.forEach((c, i) => c.photo && formData.set(`colour-photo-${i}`, c.photo))
    const bytes = [...formData.values()].reduce((sum, value) => sum + (value instanceof File ? value.size : 0), 0)
    if (bytes > maxProductUploadBytes) {
      error = 'That’s too many new photos to save at once. Remove a few, save, then add the rest.'
      saving = false
      stopLoading()
      return cancel()
    }
    return async ({ result, update }) => {
      if (result.type === 'success') {
        mayLeave = true
        await update({ reset: false, navigate: false })
        notify(`Saved. ${name.trim()} is ${product ? 'updated' : 'added to your products'}.`)
        saved(String(result.data?.savedProduct ?? ''))
      } else if (result.type === 'failure') error = String(result.data?.productError ?? 'Please check the form and try again.')
      else if (result.type === 'error') error = "We couldn't save the product. Please try again."
      else await update()
      stopLoading()
      saving = false
    }
  }}
>
  {#if product}<input type="hidden" name="id" value={product.id} />{/if}
  <input type="hidden" name="colors" value={JSON.stringify(colors.map(({ name, hex, image, photo }) => ({ name, hex, image: photo ? undefined : image })))} />
  <input type="hidden" name="sizes" value={orderedSizes.join(',')} />

  <div class="product-cells">
    <div>
      <label class="field"><span>Name</span><input name="name" required minlength="2" maxlength="80" bind:value={name} /></label>
      <label class="field">
        <span>Category</span>
        <select name="category" required value={product?.category ?? categories[0]}>
          {#each categories as c (c)}<option value={c}>{c}</option>{/each}
        </select>
      </label>
      <label class="field">
        <span>Price per piece (₦)</span>
        <input name="price" type="number" inputmode="numeric" min="0" max="10000000" step="1" required bind:value={price} />
      </label>
    </div>
    <div>
      <label class="field"><span>Description</span><textarea name="description" rows="4" maxlength="300" bind:value={description}></textarea></label>
      <label class="check-row"><input type="checkbox" name="active" bind:checked={active} /> <b>Show in the shop</b></label>
    </div>
    <div>
      <fieldset class="field">
        <legend>Sizes</legend>
        <div class="size-buttons">
          {#each sizeOptions as size (size)}
            <button type="button" aria-pressed={sizes.includes(size)} onclick={() => toggleSize(size)}>{size}</button>
          {/each}
        </div>
        <div class="other-size">
          <input
            bind:value={otherSize}
            maxlength="12"
            placeholder="Another size"
            aria-label="Another size"
            onkeydown={(e) => {
              if (e.key !== 'Enter') return
              e.preventDefault()
              addSize()
            }}
          />
          <button type="button" class="btn btn-secondary" onclick={addSize} disabled={!otherSize.trim()}>Add</button>
        </div>
      </fieldset>
      <fieldset class="field">
        <legend>Print methods</legend>
        {#each printMethods as m (m)}
          <label class="check-row"><input type="checkbox" name="methods" value={m} checked={product ? product.methods.includes(m) : true} /> {m}</label>
        {/each}
      </fieldset>
    </div>
    <div>
      <fieldset class="field">
        <legend>Colours</legend>
        <p class="colour-help">Every new colour needs a photo. Customers see it when they choose that colour.</p>
        {#each colors as color, i (i)}
          <div class="product-color-row">
            <label class="colour-photo" class:empty={!color.image} class:missing={needsPhoto === color}>
              {#if color.image}<img src={color.image} alt="" />{:else}<Icon name="upload" /><span>Photo</span>{/if}
              <input
                type="file"
                accept={productImageTypes.join(',')}
                onchange={(e) => pickColourPhoto(color, e.currentTarget)}
                aria-label="{color.image ? 'Change' : 'Add'} photo of {color.name || `colour ${i + 1}`}"
              />
            </label>
            <input type="color" bind:value={color.hex} aria-label="Colour {i + 1} swatch" />
            <input class="color-name" bind:value={color.name} placeholder="Colour name, e.g. Navy" maxlength="30" required aria-label="Colour {i + 1} name" />
            <button
              type="button"
              onclick={() => {
                colors.splice(i, 1)
                changed = true
              }}
              disabled={colors.length === 1}
              aria-label="Remove {color.name || `colour ${i + 1}`}"
            >
              <Icon name="trash" />
            </button>
          </div>
        {/each}
        {#if colors.length < 12}
          <button
            type="button"
            class="btn btn-secondary add-color"
            onclick={async (e) => {
              const box = e.currentTarget.parentElement
              colors.push({ name: '', hex: '#F7F7F4' })
              changed = true
              await tick()
              ;[...(box?.querySelectorAll<HTMLInputElement>('.color-name') ?? [])].at(-1)?.focus()
            }}
          >
            <Icon name="plus" /> Add colour
          </button>
        {/if}
      </fieldset>
    </div>
  </div>

  <aside class="side-panel" aria-label="Photo and preview">
    <div class="preview-photo" class:cropping={picked}>
      {#if picked}
        {#key picked}<ImageCropper file={picked} bind:this={cropper} />{/key}
      {:else if currentImage}<img src={currentImage} alt="" />{:else}<div class="no-photo">No photo yet</div>{/if}
      <label class="btn btn-secondary photo-button">
        <Icon name="upload" />
        {picked || currentImage ? 'Change photo' : 'Choose photo'}
        <input name="image" type="file" accept={productImageTypes.join(',')} required={!product} onchange={pickImage} />
      </label>
      <small>PNG, JPG or WebP, up to 5 MB.</small>
    </div>
    <div class="preview-text">
      <h2>{name.trim() || 'Product name'}</h2>
      {#if description.trim()}<p>{description}</p>{/if}
      <b>{money(price ?? 0)}</b>
      <span class="swatches">
        {#each colors as c, i (i)}<i style:background={c.hex} title={c.name}></i>{/each}
      </span>
      <span>{orderedSizes.join(', ') || 'No sizes chosen'}</span>
      {#if !active}<strong>Hidden from the shop</strong>{/if}
    </div>
    <div class="form-actions">
      <div role="alert">
        {#if error}<p class="errors">{error}</p>{/if}
      </div>
      <Button type="submit" disabled={saving || (!!product && !changed)}>
        {#if saving}<span class="spinner" aria-hidden="true"></span> Saving…{:else}{product ? 'Save changes' : 'Add product'}{/if}
      </Button>
      <a class="btn btn-secondary" href={back}>Cancel</a>
    </div>
  </aside>
</form>

{#if framing}
  <Modal title="Position the photo" icon="upload" busy={preparing} close={() => (framing = null)}>
    <ImageCropper file={framing.file} bind:this={colourCropper} />
    <p>The colour dot is taken from the middle of the photo. You can change it afterwards.</p>
    <div role="alert">
      {#if framingError}<p class="errors">{framingError}</p>{/if}
    </div>
    {#snippet actions()}
      <Button variant="secondary" onclick={() => (framing = null)} disabled={preparing}>Cancel</Button>
      <Button onclick={useColourPhoto} disabled={preparing}>{preparing ? 'Preparing…' : 'Use photo'}</Button>
    {/snippet}
  </Modal>
{/if}
{#if leavingTo}
  <Modal title="Discard your changes?" icon="trash" tone="danger" close={() => (leavingTo = null)}>
    <p>What you changed on this product hasn’t been saved.</p>
    {#snippet actions()}
      <Button variant="secondary" onclick={leave}>Discard</Button>
      <Button onclick={() => (leavingTo = null)}>Keep editing</Button>
    {/snippet}
  </Modal>
{/if}
