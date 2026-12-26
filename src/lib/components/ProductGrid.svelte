<script lang="ts">
  import { enhance } from '$app/forms'
  import { money, type AdminProduct } from '#lib/data.ts'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import { untrack } from 'svelte'
  import { MediaQuery } from 'svelte/reactivity'
  import Icon from './Icon.svelte'

  /** The catalogue as pictures. On a computer a click shows the product at the side; on a phone it opens for editing. */
  let {
    products,
    categories,
    picked = $bindable(),
    editLink,
    categoriesLink,
    startCategory,
  }: {
    products: AdminProduct[]
    categories: string[]
    picked: string | null
    editLink: (id: string) => string
    categoriesLink: string
    startCategory: string | null
  } = $props()

  const phone = new MediaQuery('max-width: 899px')
  let category = $state(untrack(() => (startCategory && categories.includes(startCategory) ? startCategory : 'All')))
  let saving = $state(false)
  let error = $state('')

  const inCategory = (c: string) => (c === 'All' ? products : products.filter((p) => p.category === c))
  const shown = $derived(inCategory(category))
  const selected = $derived(shown.find((p) => p.id === picked) ?? shown[0])
</script>

{#snippet swatches(p: AdminProduct)}
  <span class="swatches">
    {#each p.colors as c, i (i)}<i style:background={c.hex} title={c.name}></i>{/each}
  </span>
{/snippet}

{#snippet tile(p: AdminProduct)}
  <img src={p.image} alt="" loading="lazy" />
  <b>{p.name}</b>
  <span class="tile-price"><strong>{money(p.price)}</strong>{@render swatches(p)}</span>
  {#if !p.active}<small>Hidden from the shop</small>{/if}
{/snippet}

<div class="category-bar">
  <div class="category-buttons" role="group" aria-label="Category">
    {#each ['All', ...categories] as c (c)}
      <button aria-pressed={category === c} onclick={() => (category = c)}>{c} <span>{inCategory(c).length}</span></button>
    {/each}
  </div>
  <a class="btn btn-secondary" href={categoriesLink}><Icon name="tag" /> Manage categories</a>
</div>

{#if shown.length}
  <div class="product-browser">
    <div class="product-tiles">
      {#each shown as p (p.id)}
        {#if phone.current}
          <a class="tile" class:off={!p.active} href={editLink(p.id)}>{@render tile(p)}</a>
        {:else}
          <button
            class="tile"
            class:off={!p.active}
            aria-pressed={selected?.id === p.id}
            onclick={() => {
              picked = p.id
              error = ''
            }}
          >
            {@render tile(p)}
          </button>
        {/if}
      {/each}
    </div>
    {#if !phone.current && selected}
      <section class="side-panel" aria-label="Selected product">
        <img src={selected.image} alt="" />
        <div class="preview-text">
          <h2>{selected.name}</h2>
          <span>{selected.category}</span>
          {#if selected.description}<p>{selected.description}</p>{/if}
          <strong>{money(selected.price)} a piece, before printing</strong>
          <span>{selected.sizes.join(', ')}</span>
          <span>{selected.methods.join(', ')}</span>
          {@render swatches(selected)}
        </div>
        <div class="form-actions">
          <a class="btn btn-primary" href={editLink(selected.id)}>Edit product</a>
          <form
            method="POST"
            action="?/productVisibility"
            use:enhance={({ formData }) => {
              const { name } = selected
              saving = true
              error = ''
              notifyLoading(`${formData.get('active') === 'on' ? 'Showing' : 'Hiding'} ${name}…`)
              return async ({ result, update }) => {
                if (result.type === 'failure' || result.type === 'error') error = "We couldn't change the product. Please try again."
                else await update({ reset: false, navigate: false })
                if (result.type === 'success') notify(`Saved. ${name} is ${formData.get('active') === 'on' ? 'showing in' : 'hidden from'} the shop.`)
                stopLoading()
                saving = false
              }
            }}
          >
            <input type="hidden" name="id" value={selected.id} />
            <input type="hidden" name="active" value={selected.active ? 'off' : 'on'} />
            <button class="btn btn-secondary" disabled={saving}>{saving ? 'Saving…' : selected.active ? 'Hide from the shop' : 'Show in the shop'}</button>
          </form>
          <div role="alert">
            {#if error}<p class="errors">{error}</p>{/if}
          </div>
        </div>
      </section>
    {/if}
  </div>
{:else}
  <div class="empty-state">
    <b>No products here yet</b>
    <p>Products you add to this category will appear here.</p>
  </div>
{/if}
