<script lang="ts">
  import { enhance } from '$app/forms'
  import { maxProductImageBytes, printMethods, productImageTypes, type AdminProduct } from '#lib/data.ts'
  import Button from './Button.svelte'
  import Icon from './Icon.svelte'
  import ImageCropper from './ImageCropper.svelte'

  let { product, categories, close }: { product: AdminProduct | null; categories: string[]; close: () => void } = $props()

  // The form's starting values; edits stay local until the admin saves.
  const start = () => product
  let colors = $state(start()?.colors.map((c) => ({ ...c })) ?? [{ name: '', hex: '#142B49' }])
  const currentImage = start()?.image ?? ''
  let picked = $state<File | null>(null)
  let cropper = $state<ImageCropper>()
  let saving = $state(false)
  let error = $state('')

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
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (Escape closes the modal via the page's window handler) -->
<div class="modal-backdrop" onclick={() => !saving && close()}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="order-modal product-modal" role="dialog" tabindex="-1" aria-modal="true" aria-labelledby="product-form-title" onclick={(e) => e.stopPropagation()}>
    <button class="modal-close" onclick={close} aria-label="Close" disabled={saving}><Icon name="close" /></button>
    <span class="eyebrow">{product ? 'EDIT PRODUCT' : 'NEW PRODUCT'}</span>
    <h2 id="product-form-title">{product ? product.name : 'Add a product'}</h2>

    <form
      method="POST"
      action="?/product"
      enctype="multipart/form-data"
      use:enhance={async ({ formData, cancel }) => {
        saving = true
        error = ''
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
          saving = false
          if (result.type === 'success') {
            await update()
            close()
          } else if (result.type === 'failure') {
            error = String(result.data?.productError ?? 'Please check the form and try again.')
          } else if (result.type === 'error') {
            error = "We couldn't save the product. Please try again."
          } else {
            await update()
          }
        }
      }}
    >
      {#if product}<input type="hidden" name="id" value={product.id} />{/if}
      <input type="hidden" name="colors" value={JSON.stringify(colors)} />

      <div class="product-photo" class:cropping={picked}>
        {#if !picked}
          {#if currentImage}<img src={currentImage} alt="" />{:else}<div class="product-photo-empty"><Icon name="upload" /></div>{/if}
        {/if}
        <label class="field">
          <span>Photo {product ? '(optional, replaces the current one)' : ''}</span>
          <input name="image" type="file" accept={productImageTypes.join(',')} required={!product} onchange={pickImage} />
          <small>PNG, JPG or WebP, up to 5 MB.</small>
        </label>
      </div>
      {#if picked}
        {#key picked}<ImageCropper file={picked} bind:this={cropper} />{/key}
      {/if}

      <div class="form-grid">
        <label class="field full"><span>Name</span><input name="name" required minlength="2" maxlength="80" value={product?.name ?? ''} /></label>
        <label class="field">
          <span>Category</span>
          <select name="category" required value={product?.category ?? categories[0]}>
            {#each categories as c (c)}<option value={c}>{c}</option>{/each}
          </select>
        </label>
        <label class="field"><span>Price per piece (₦)</span><input name="price" type="number" min="0" max="10000000" step="1" required value={product?.price ?? ''} /></label>
        <label class="field full"><span>Description</span><textarea name="description" rows="2" maxlength="300">{product?.description ?? ''}</textarea></label>
        <label class="field full">
          <span>Sizes (separated by commas)</span>
          <input name="sizes" required placeholder="S, M, L, XL" value={product?.sizes.join(', ') ?? ''} />
        </label>
      </div>

      <fieldset class="field product-colors">
        <legend>Colours</legend>
        {#each colors as color, i (i)}
          <div class="product-color-row">
            <input type="color" bind:value={color.hex} aria-label="Colour {i + 1} swatch" />
            <input bind:value={color.name} placeholder="Colour name, e.g. Navy" maxlength="30" required aria-label="Colour {i + 1} name" />
            <button type="button" class="view-btn" onclick={() => colors.splice(i, 1)} disabled={colors.length === 1} aria-label="Remove colour {i + 1}">
              <Icon name="trash" />
            </button>
          </div>
        {/each}
        {#if colors.length < 12}
          <button type="button" class="add-color" onclick={() => colors.push({ name: '', hex: '#F7F7F4' })}><Icon name="plus" /> Add colour</button>
        {/if}
      </fieldset>

      <fieldset class="field product-methods">
        <legend>Print methods</legend>
        {#each printMethods as m (m)}
          <label><input type="checkbox" name="methods" value={m} checked={product ? product.methods.includes(m) : true} /> {m}</label>
        {/each}
      </fieldset>

      <label class="product-active"><input type="checkbox" name="active" checked={product?.active ?? true} /> Show in the catalogue</label>

      {#if error}<div class="errors"><p>{error}</p></div>{/if}
      <div class="profile-actions">
        <Button type="submit" disabled={saving}>
          {#if saving}<span class="spinner" aria-hidden="true"></span> Saving…{:else}{product ? 'Save changes' : 'Add product'}{/if}
        </Button>
        <button type="button" class="admin-signout" onclick={close} disabled={saving}>Cancel</button>
      </div>
    </form>
  </div>
</div>
