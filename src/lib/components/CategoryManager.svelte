<script lang="ts">
  import { applyAction, deserialize } from '$app/forms'
  import { invalidateAll } from '$app/navigation'
  import { maxPrintPositions, printPositions, type AdminProduct } from '#lib/data.ts'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import { tick } from 'svelte'
  import { prefersReducedMotion } from 'svelte/motion'
  import Button from './Button.svelte'
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'

  /** The admin's Categories page: pick a category on the left (a row to swipe on phones), then switch its print positions. Each change saves by itself. */
  let {
    categories,
    products,
    productsLink,
  }: { categories: { name: string; positions: string[] }[]; products: AdminProduct[]; productsLink: (category: string) => string } = $props()

  let picked = $state<string | null>(null)
  const selected = $derived(categories.find((c) => c.name === picked) ?? categories[0])
  const inCategory = (category: string) => products.filter((p) => p.category === category)

  /** Positions changed here but not yet back from the server, by category. */
  let pending = $state.raw<Record<string, string[]>>({})
  /** Every position listed for a category since the page opened, so one that's switched off can be switched back on. */
  let listed = $state.raw<Record<string, string[]>>({})
  const chosen = (c: { name: string; positions: string[] }) => pending[c.name] ?? c.positions
  const options = (c: { name: string; positions: string[] }) => [...new Set([...printPositions, ...(listed[c.name] ?? []), ...chosen(c)])]

  let error = $state('')
  let other = $state<string | null>(null)
  let otherInput = $state<HTMLInputElement>()
  let naming = $state(false)
  let name = $state('')
  let nameError = $state('')
  let nameInput = $state<HTMLInputElement>()
  let busy = $state(false)
  let confirming = $state<string | null>(null)
  let list = $state<HTMLElement>()

  /** Runs a form action. Returns what went wrong, or nothing if it was saved. */
  async function send(action: string, fields: [string, string][], failed: string): Promise<string | undefined> {
    const body = new FormData()
    for (const [key, value] of fields) body.append(key, value)
    try {
      const response = await fetch(`?/${action}`, { method: 'POST', body, headers: { 'x-sveltekit-action': 'true' } })
      const result = deserialize(await response.text())
      if (result.type === 'success') return
      if (result.type === 'redirect') await applyAction(result)
      return result.type === 'failure' ? String(result.data?.categoryError ?? failed) : failed
    } catch {
      return failed
    }
  }

  // Saves go one at a time, in the order they were made, so quick taps can't overtake each other.
  let queue = Promise.resolve()
  let waiting = 0

  function setPositions(category: string, positions: string[], message: string, before?: string[]) {
    error = ''
    pending = { ...pending, [category]: positions }
    waiting += 1
    notifyLoading(`Saving ${category}…`)
    queue = queue.then(async () => {
      const problem = await send(
        'categoryPositions',
        [['name', category], ...positions.map((p): [string, string] => ['positions', p])],
        "We couldn't save the print positions. Please try again.",
      )
      waiting -= 1
      if (problem) error = problem
      // With more changes waiting, the loading message stays until the last one is saved.
      if (problem && !waiting) stopLoading()
      if (!problem && !waiting) notify(message, before && (() => setPositions(category, before, `Undone. ${category} is back as it was.`)))
      if (waiting) return
      try {
        await invalidateAll()
      } finally {
        // Show what the database has, unless something else was changed meanwhile.
        if (!waiting) pending = {}
      }
    })
  }

  function toggle(position: string) {
    const before = chosen(selected)
    const on = !before.includes(position)
    if (!on && before.length === 1) return (error = `Keep at least one print position for ${selected.name}.`)
    if (on && before.length >= maxPrintPositions) return (error = `Choose up to ${maxPrintPositions} print positions.`)
    const all = [...new Set([...options(selected), position])]
    listed = { ...listed, [selected.name]: all }
    const positions = all.filter((p) => (p === position ? on : before.includes(p)))
    setPositions(selected.name, positions, `Saved. ${position} is ${on ? 'on' : 'off'} for ${selected.name}.`, before)
  }

  function addOther(e: SubmitEvent) {
    e.preventDefault()
    const typed = (other ?? '').trim().replace(/\s+/g, ' ')
    if (typed.length < 2) return
    const position = options(selected).find((p) => p.toLowerCase() === typed.toLowerCase()) ?? typed
    other = null
    if (!chosen(selected).includes(position)) toggle(position)
  }

  async function pick(category: string) {
    picked = category
    other = null
    error = ''
    await tick()
    // On phones the categories are a row: bring the open one fully into view.
    const open = list?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (list && open) {
      const left = open.offsetLeft - (list.clientWidth - open.offsetWidth) / 2
      list.scrollTo({ left, behavior: prefersReducedMotion.current ? 'instant' : 'smooth' })
    }
  }

  async function addCategory(e: SubmitEvent) {
    e.preventDefault()
    const added = name.trim().replace(/\s+/g, ' ')
    busy = true
    notifyLoading(`Adding ${added}…`)
    nameError =
      (await send(
        'addCategory',
        [
          ['name', added],
          ['positions', 'Front'],
        ],
        "We couldn't add the category. Please try again.",
      )) ?? ''
    if (!nameError) {
      await invalidateAll()
      naming = false
      notify(`Saved. ${added} is added. Now choose where it can be printed.`)
      await pick(added)
    } else stopLoading()
    busy = false
  }

  async function deleteCategory() {
    const category = confirming!
    busy = true
    notifyLoading(`Deleting ${category}…`)
    error = (await send('deleteCategory', [['name', category]], "We couldn't delete the category. Please try again.")) ?? ''
    if (!error) {
      await invalidateAll()
      notify(`Deleted. ${category} is no longer a category.`)
    } else stopLoading()
    confirming = null
    busy = false
  }
</script>

{#snippet photo(category: string)}
  {@const image = inCategory(category)[0]?.image}
  {#if image}<img src={image} alt="" />{:else}<span class="no-photo"><Icon name="tag" /></span>{/if}
{/snippet}

<div class="admin-head orders-head products-head">
  <h1>Categories</h1>
  <Button
    onclick={async () => {
      naming = true
      name = nameError = ''
      await tick()
      nameInput?.focus()
    }}
    disabled={naming}
  >
    <Icon name="plus" /> Add category
  </Button>
</div>

<div class="category-page">
  <div class="category-side">
    {#if naming}
      <form class="category-new" onsubmit={addCategory}>
        <label class="field">
          <span>New category</span>
          <input bind:this={nameInput} bind:value={name} placeholder="e.g. Hoodies" minlength="2" maxlength="40" autocomplete="off" required />
        </label>
        <div role="alert">
          {#if nameError}<p class="errors">{nameError}</p>{/if}
        </div>
        <div>
          <Button type="submit" disabled={busy || name.trim().length < 2}>{busy ? 'Adding…' : 'Add'}</Button>
          <Button variant="secondary" onclick={() => (naming = false)} disabled={busy}>Cancel</Button>
        </div>
        <small>It starts with Front. Switch on the rest once it’s added.</small>
      </form>
    {/if}
    <div class="category-list" role="group" aria-label="Categories" bind:this={list}>
      {#each categories as c (c.name)}
        <button class="category-pick" aria-pressed={selected?.name === c.name} onclick={() => pick(c.name)}>
          {@render photo(c.name)}
          <span><b>{c.name}</b><small>{chosen(c).length} of {options(c).length} positions</small></span>
        </button>
      {/each}
    </div>
  </div>

  {#if selected}
    {@const used = inCategory(selected.name).length}
    <section class="category-details" aria-label={selected.name}>
      <div class="category-photo">{@render photo(selected.name)}</div>
      <div class="category-body">
        <div class="category-title">
          <h2>{selected.name}</h2>
          {#if used}<a href={productsLink(selected.name)}>{used} {used === 1 ? 'product' : 'products'}</a>{:else}<span>0 products</span>{/if}
          <button
            class="category-delete"
            onclick={() => (confirming = selected.name)}
            disabled={used > 0 || busy}
            title={used > 0 ? 'Move or delete its products first' : `Delete ${selected.name}`}
            aria-label="Delete {selected.name}"
          >
            <Icon name="trash" />
          </button>
        </div>
        <p>Where customers can have it printed. Changes save straight away.</p>
        <div class="position-switches" role="group" aria-label="Print positions for {selected.name}">
          {#each options(selected) as position (position)}
            <button role="switch" aria-checked={chosen(selected).includes(position)} onclick={() => toggle(position)}>{position}</button>
          {/each}
        </div>
        <div role="alert">
          {#if error}<p class="errors">{error}</p>{/if}
        </div>
        {#if other === null}
          <button
            class="btn btn-secondary"
            onclick={async () => {
              other = ''
              await tick()
              otherInput?.focus()
            }}
          >
            <Icon name="plus" /> Other position
          </button>
        {:else}
          <form class="category-other field" onsubmit={addOther}>
            <input
              bind:this={otherInput}
              bind:value={other}
              maxlength="30"
              placeholder="e.g. Left Side"
              aria-label="Another print position"
              autocomplete="off"
            />
            <Button type="submit" disabled={other.trim().length < 2}>Add</Button>
            <Button variant="secondary" onclick={() => (other = null)}>Cancel</Button>
          </form>
        {/if}
      </div>
    </section>
  {:else}
    <div class="empty-state">
      <b>No categories yet</b>
      <p>Add one, then choose where its products can be printed.</p>
    </div>
  {/if}
</div>

{#if confirming}
  <Modal title="Delete this category?" icon="trash" tone="danger" {busy} close={() => (confirming = null)}>
    <p><b>{confirming}</b> will be removed from the catalogue. No products use it.</p>
    {#snippet actions()}
      <Button variant="secondary" onclick={() => (confirming = null)} disabled={busy}>Keep category</Button>
      <Button variant="danger" onclick={deleteCategory} disabled={busy}>{busy ? 'Deleting…' : 'Delete category'}</Button>
    {/snippet}
  </Modal>
{/if}
