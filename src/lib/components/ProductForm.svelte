<script lang="ts">
  import { enhance } from '$app/forms'
  import { beforeNavigate, goto } from '$app/navigation'
  import { maxProductImageBytes, money, printMethods, productImageTypes, type AdminProduct } from '#lib/data.ts'
  import { tick } from 'svelte'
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
  let colors = $state(start()?.colors.map((c) => ({ ...c })) ?? [{ name: '', hex: '#142B49' }])
  const currentImage = start()?.image ?? ''
  let picked = $state<File | null>(null)
  let cropper = $state<ImageCropper>()

  let saving = $state(false)
  let error = $state('')
  let changed = $state(false)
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
    if (error) return cancel()
    saving = true
    // Upload only the part of the photo inside the frame, as positioned by the admin.
    if (picked && cropper) {
      try {
        formData.set('image', await cropper.toFile())
      } catch (e) {
        error = e instanceof Error ? e.message : 'The photo could not be prepared.'
        saving = false
        cancel()
        return
      }
    }
    return async ({ result, update }) => {
      if (result.type === 'success') {
        mayLeave = true
        await update({ reset: false, navigate: false })
        saved(String(result.data?.savedProduct ?? ''))
      } else if (result.type === 'failure') error = String(result.data?.productError ?? 'Please check the form and try again.')
      else if (result.type === 'error') error = "We couldn't save the product. Please try again."
      else await update()
      saving = false
    }
  }}
>
  {#if product}<input type="hidden" name="id" value={product.id} />{/if}
  <input type="hidden" name="colors" value={JSON.stringify(colors)} />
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
        {#each colors as color, i (i)}
          <div class="product-color-row">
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

{#if leavingTo}
  <Modal title="Discard your changes?" icon="trash" tone="danger" close={() => (leavingTo = null)}>
    <p>What you changed on this product hasn’t been saved.</p>
    {#snippet actions()}
      <Button variant="secondary" onclick={leave}>Discard</Button>
      <Button onclick={() => (leavingTo = null)}>Keep editing</Button>
    {/snippet}
  </Modal>
{/if}
