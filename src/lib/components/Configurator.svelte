<script lang="ts">
  import { tick } from 'svelte'
  import { backOut, cubicIn, cubicOut } from 'svelte/easing'
  import { prefersReducedMotion } from 'svelte/motion'
  import { fly, scale, slide } from 'svelte/transition'
  import { cart, drafts, withItem } from '#lib/cart.svelte.ts'
  import { rememberOrder } from '#lib/recent-orders.ts'
  import {
    artworkExtensions,
    awaitingArtwork,
    colourSummary,
    designAssistFee,
    itemImage,
    itemPricing,
    itemVariants,
    maxArtworkBytes,
    money,
    newItem,
    printingRate,
    productPositions,
    withProduct,
    quantitySummary,
    sumSizes,
    totalQty,
    type ColourVariant,
    type Customer,
    type OrderItem,
    type PaymentMethod,
    type PaymentOptions,
    type Product,
  } from '#lib/data.ts'
  import { go } from '#lib/nav.ts'
  import { notify, notifyLoading, stopLoading } from '#lib/toast.svelte.ts'
  import Button from './Button.svelte'
  import Icon from './Icon.svelte'
  import LiveMoney from './LiveMoney.svelte'
  import Modal from './Modal.svelte'
  import ProductGallery from './ProductGallery.svelte'
  import QuantityRow from './QuantityRow.svelte'
  import SummaryPanel from './SummaryPanel.svelte'

  let {
    initial,
    payment,
    checkout = false,
    exit,
  }: {
    initial: Product
    payment: PaymentOptions
    /** Start at Your details, for an order that is already in the cart. */
    checkout?: boolean
    exit: () => void
  } = $props()

  /** The copy of a product already in the cart, or a new item. `product` is fresh from the database, so it replaces the saved details. */
  const savedItem = (product: Product): OrderItem => {
    const saved = cart.items.find((x) => x.product.id === product.id)
    return saved ? withProduct(saved, product) : newItem(product)
  }

  // Pick up unfinished choices for this product, if there are any; checkout always uses what's in the cart.
  // The component is keyed by product, so reading the props once at mount is intended.
  const startingDraft = () => (checkout ? undefined : drafts.find(initial.id))
  const startingItem = () => {
    const draft = startingDraft()
    return draft ? withProduct(draft, initial) : savedItem(initial)
  }

  let resumed = $state(!!startingDraft())
  let item = $state.raw<OrderItem>(startingItem())
  const firstStep = () => (checkout ? 3 : 0)
  let step = $state(firstStep())
  /** Which way the steps slide: 1 going forward, -1 going back. */
  let direction = $state(1)
  let submitted = $state<{ ref: string; total: number; paymentError?: string } | null>(null)
  let paymentMethod = $state<PaymentMethod | null>(null)
  let errors = $state<string[]>([])
  let uploading = $state(0)
  let submitting = $state(false)
  let customer = $state<Customer>({ name: '', phone: '', email: '', organisation: '', location: '', instructions: '' })
  let fieldErrors = $state<Partial<Record<keyof Customer, string>>>({})
  let form = $state<HTMLFormElement>()
  let heading = $state<HTMLElement>()
  let errorBox = $state<HTMLElement>()
  let fileInput = $state<HTMLInputElement>()
  let gallery = $state<ProductGallery>()
  let colourColumns = $state<HTMLElement>()
  let draggingFile = $state(false)
  let askingForArtwork = $state(false)
  let confirmingPayment = $state(false)
  // Fixed when the modal opens: the cart is emptied just before leaving for Paystack.
  let payTotal = $state(0)

  const steps = ['Specifications', 'Design', 'Summary', 'Your details', 'Payment']
  const customerFields: {
    key: keyof Customer
    label: string
    placeholder: string
    type: 'text' | 'tel' | 'email'
    autocomplete: 'name' | 'tel' | 'email' | 'organization' | 'street-address'
    required: boolean
  }[] = [
    { key: 'name', label: 'Full Name', placeholder: 'e.g. Ada Okafor', type: 'text', autocomplete: 'name', required: true },
    { key: 'phone', label: 'Phone Number (WhatsApp)', placeholder: '+234 800 000 0000', type: 'tel', autocomplete: 'tel', required: true },
    { key: 'email', label: 'Email Address', placeholder: 'ada@example.com', type: 'email', autocomplete: 'email', required: true },
    {
      key: 'organisation',
      label: 'Organisation (Optional)',
      placeholder: 'Company or group name',
      type: 'text',
      autocomplete: 'organization',
      required: false,
    },
    { key: 'location', label: 'Delivery Location', placeholder: 'Area, city and state', type: 'text', autocomplete: 'street-address', required: true },
  ]

  const currentItems = $derived(withItem(cart.items, item))
  const orderTotal = $derived(currentItems.reduce((s, x) => s + itemPricing(x).total, 0))
  const orderPieces = $derived(currentItems.reduce((s, x) => s + totalQty(x), 0))
  const variants = $derived(itemVariants(item))

  /** Changes the item being customised. It stays a draft until the design step is finished; the cart keeps its own copy. */
  const update = (patch: Partial<OrderItem>) => {
    item = { ...item, ...patch }
    drafts.save(item)
  }

  /** Transition length, or none for people who ask for reduced motion. */
  const ms = (duration: number) => (prefersReducedMotion.current ? 0 : duration)

  /** Shows a step from its beginning, wherever the customer had scrolled to. */
  const goToStep = async (target: number) => {
    direction = target < step ? -1 : 1
    step = target
    errors = []
    await tick()
    window.scrollTo({ top: 0, behavior: 'instant' })
    // The step being left is still sliding away, before the new one.
    heading?.querySelector<HTMLElement>('.step-pane:last-child h2')?.focus({ preventScroll: true })
  }
  $effect(() => window.scrollTo({ top: 0, behavior: 'instant' }))

  const showErrors = async (messages: string[]) => {
    errors = messages
    await tick()
    errorBox?.scrollIntoView({ block: 'center' })
  }

  const startOver = () => {
    drafts.clear(item.uid)
    item = savedItem(item.product)
    resumed = false
  }

  const setVariants = (nextVariants: ColourVariant[]) => update({ variants: nextVariants, color: nextVariants[0].color, sizes: nextVariants[0].sizes })

  const toggleColour = (color: string) => {
    const selected = variants.some((variant) => variant.color === color)
    setVariants(
      selected
        ? variants.length === 1
          ? variants
          : variants.filter((variant) => variant.color !== color)
        : [...variants, { color, sizes: Object.fromEntries(item.product.sizes.map((size) => [size, 0])) }],
    )
    if (!selected) gallery?.showColour(color)
  }

  /** A newly added colour joins at the end of the row, which may be out of view. */
  const showLastColour = () => colourColumns?.scrollTo({ left: colourColumns.scrollWidth, behavior: prefersReducedMotion.current ? 'instant' : 'smooth' })

  const updateVariantQuantity = (color: string, size: string, quantity: number) =>
    setVariants(variants.map((variant) => (variant.color === color ? { ...variant, sizes: { ...variant.sizes, [size]: quantity } } : variant)))

  // The row has no scrollbar, so a mouse can drag it. Touch and trackpads already scroll it.
  const startDrag = (e: PointerEvent & { currentTarget: HTMLElement }) => {
    if (e.pointerType === 'mouse' && e.button === 0 && !(e.target as Element).closest('button, input')) e.currentTarget.setPointerCapture(e.pointerId)
  }
  const drag = (e: PointerEvent & { currentTarget: HTMLElement }) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.scrollLeft -= e.movementX
  }

  const togglePosition = (p: string) => update({ positions: item.positions.includes(p) ? item.positions.filter((x) => x !== p) : [...item.positions, p] })

  /** Uploads each chosen file straight away, so it survives leaving the configurator. */
  const addFiles = async (chosen: File[]) => {
    errors = []
    if (!chosen.length) return
    uploading += chosen.length
    let added = 0
    const showUploading = () => notifyLoading(`Uploading ${uploading} ${uploading === 1 ? 'file' : 'files'}…`)
    showUploading()
    await Promise.all(
      chosen.map(async (file) => {
        try {
          if (!artworkExtensions.some((ext) => file.name.toLowerCase().endsWith(ext))) throw new Error(`${file.name} isn’t a PNG, JPG, PDF or SVG file.`)
          if (file.size > maxArtworkBytes) throw new Error(`${file.name} is larger than 15 MB.`)
          // 1. Ask the server for a one-time upload link (it checks the name and size).
          const response = await fetch('/api/uploads', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name: file.name, size: file.size }),
          })
          const result = await response.json()
          if (!response.ok) throw new Error(`${file.name}: ${result.message ?? 'upload failed.'}`)
          // 2. Send the file straight to storage, without going through the server.
          const upload = await fetch(result.uploadUrl, {
            method: 'PUT',
            headers: { 'content-type': result.contentType, 'x-upsert': 'false' },
            body: file,
          })
          if (!upload.ok) throw new Error(`${file.name}: upload failed. Please try again.`)
          update({ files: [...item.files, { name: result.name, path: result.path }] })
          added += 1
        } catch (err) {
          errors = [...errors, err instanceof Error ? err.message : `${file.name}: upload failed.`]
        } finally {
          uploading -= 1
          if (uploading) showUploading()
        }
      }),
    )
    if (uploading) return
    if (added && !errors.length) notify(`Uploaded. Your ${added === 1 ? 'file is' : 'files are'} added.`)
    else stopLoading()
  }

  const chooseFiles = (e: Event & { currentTarget: HTMLInputElement }) => {
    const chosen = Array.from(e.currentTarget.files ?? [])
    e.currentTarget.value = ''
    addFiles(chosen)
  }

  // Files can be dropped on the upload box. A near miss is ignored: by default the browser would open the file and leave the order.
  const isFileDrag = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
  const ondragover = (e: DragEvent) => isFileDrag(e) && e.preventDefault()
  const dropFiles = (e: DragEvent) => {
    draggingFile = false
    addFiles(Array.from(e.dataTransfer?.files ?? []))
  }

  const next = () => {
    if (step === 0 && totalQty(item) < 1) return showErrors(['Add at least one item to continue.'])
    if (step === 1 && item.positions.length < 1) return showErrors(['Select at least one print position.'])
    if (step === 1 && uploading > 0) return showErrors(['Wait for your files to finish uploading.'])
    if (step === 1 && awaitingArtwork(item) && !item.artworkLater) return (askingForArtwork = true)
    if (step === 1) {
      const inCart = cart.items.some((x) => x.uid === item.uid)
      cart.save(item)
      notify(`${item.product.name} is ${inCart ? 'updated in' : 'added to'} your cart.`)
      resumed = false
    }
    if (step < 3) goToStep(step + 1)
  }

  const uploadNow = () => {
    askingForArtwork = false
    fileInput?.click()
  }
  const sendArtworkLater = () => {
    askingForArtwork = false
    update({ artworkLater: true })
    next()
  }
  const getDesignHelp = () => {
    askingForArtwork = false
    update({ designType: 'assist' })
  }

  const editItem = (x: OrderItem) => {
    const draft = drafts.find(x.product.id)
    item = draft ? { ...draft, product: x.product } : x
    resumed = !!draft
    goToStep(0)
  }

  const removeFromSummary = (uid: string) => {
    cart.remove(uid)
    if (uid === item.uid) exit()
  }

  /** Step 4: check the details, then move on to payment. */
  const toPayment = (e: SubmitEvent) => {
    e.preventDefault()
    fieldErrors = {}
    if (!customer.name.trim()) fieldErrors.name = 'Enter your full name.'
    if (!customer.phone.trim()) fieldErrors.phone = 'Enter your phone number.'
    if (!/^\S+@\S+\.\S+$/.test(customer.email.trim())) fieldErrors.email = 'Enter a valid email address.'
    if (!customer.location.trim()) fieldErrors.location = 'Enter your delivery location.'
    const firstInvalid = customerFields.find((field) => fieldErrors[field.key])
    if (firstInvalid) return form?.querySelector<HTMLInputElement>(`[name="${firstInvalid.key}"]`)?.focus()
    goToStep(4)
  }

  /** Step 5: tell the customer they're about to leave for Paystack; without online payment, submit straight away. */
  const confirmPayment = () => {
    if (!payment.online) return submit()
    if (!paymentMethod) return showErrors(['Choose a payment method.'])
    errors = []
    payTotal = orderTotal
    confirmingPayment = true
  }

  /** Coming back from Paystack with the browser's Back button can restore this page mid-submit; the order is already saved. */
  const onpageshow = (e: PageTransitionEvent) => {
    if (e.persisted && submitting) go('track')
  }

  const submit = async () => {
    if (submitting) return
    errors = []
    submitting = true
    notifyLoading(payment.online ? 'Opening the payment page…' : 'Submitting your order…')
    try {
      // The server re-prices everything from the database; only choices are sent.
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          customer: $state.snapshot(customer),
          paymentMethod,
          items: currentItems.map((x) => ({
            productId: x.product.id,
            variants: itemVariants(x),
            positions: x.positions,
            designType: x.designType,
            designNotes: x.designNotes,
            files: x.files,
          })),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.message ?? 'We could not submit your order. Please try again.')
      rememberOrder({ reference: result.reference, email: customer.email.trim() })
      cart.set([])
      if (result.authorizationUrl) {
        // Off to Paystack; it sends the customer back to the Track Order page. Stay "submitting" meanwhile.
        window.location.href = result.authorizationUrl
        return
      }
      submitted = { ref: result.reference, total: result.total, paymentError: result.paymentError }
      stopLoading()
      submitting = false
      confirmingPayment = false
    } catch (err) {
      confirmingPayment = false
      errors = [err instanceof Error ? err.message : 'We could not submit your order. Please try again.']
      stopLoading()
      submitting = false
    }
  }
</script>

<svelte:window {onpageshow} {ondragover} ondrop={ondragover} />

{#if submitted}
  <div class="success-screen shell">
    <div class="success-check"><Icon name="check" /></div>
    <span>ORDER RECEIVED</span>
    <h1>Thank you, {customer.name.split(' ')[0]}.</h1>
    <p>Your order has been submitted for review. Our team will contact you to confirm artwork, production timing and final pricing.</p>
    <div>
      <span>Order reference<b>{submitted.ref}</b></span>
      <span>Estimated total<b>{money(submitted.total)}</b></span>
    </div>
    {#if submitted.paymentError}<div class="errors"><p>{submitted.paymentError}</p></div>{/if}
    <div class="success-actions">
      <Button onclick={() => go('track', undefined, undefined, submitted?.ref)}>Track Your Order <Icon name="arrow" /></Button>
      <Button variant="secondary" onclick={exit}>Continue Shopping</Button>
    </div>
  </div>
{:else}
  <main class="config-page">
    <div class="shell config-top">
      <button onclick={exit}>← Back to products</button>
      <span>Customising <b>{item.product.name}</b></span>
    </div>
    <div class="shell progress">
      {#each steps as label, i (label)}
        <button class={i === step ? 'active' : i < step ? 'done' : ''} onclick={() => i < step && goToStep(i)}>
          <span>{i < step ? '✓' : i + 1}</span><b>{label}</b>
        </button>
      {/each}
    </div>
    <div class="shell config-layout">
      <section class="config-card" bind:this={heading}>
        {#key step}
          <div
            class="step-pane"
            in:fly={{ x: 70 * direction, duration: ms(300), delay: ms(70), easing: cubicOut }}
            out:fly={{ x: -60 * direction, duration: ms(160), easing: cubicIn }}
          >
            {#if step === 0}
              <div class="config-title">
                <span>STEP 1 OF 5</span>
                <h2 tabindex="-1">Product Specifications</h2>
                <p>Choose your colour and tell us how many of each size you need.</p>
              </div>
              <div class="selected-product">
                <ProductGallery bind:this={gallery} product={item.product} />
                <div class="selected-product-text">
                  <span>{item.product.category}</span>
                  <h3>{item.product.name}</h3>
                  <p>{money(item.product.price)} per piece</p>
                </div>
              </div>
              {#if resumed}
                <p class="notice resumed">We kept your unfinished choices. <button onclick={startOver}>Start over</button></p>
              {/if}
              <fieldset>
                <legend>Product colours <small>{variants.length} selected</small></legend>
                <div class="swatches">
                  {#each item.product.colors as c (c.name)}
                    <button class={variants.some((variant) => variant.color === c.name) ? 'selected' : ''} onclick={() => toggleColour(c.name)}>
                      <i style:background={c.hex}></i>{c.name}
                    </button>
                  {/each}
                </div>
                <p class="selection-help">Select every colour you need, then set its size quantities below.</p>
              </fieldset>
              <fieldset>
                <legend>Size &amp; quantity by colour <small>{totalQty(item)} total pieces</small></legend>
                <div
                  class="colour-quantity-groups"
                  role="group"
                  aria-label="Quantities by colour"
                  bind:this={colourColumns}
                  onpointerdown={startDrag}
                  onpointermove={drag}
                >
                  {#each variants as variant (variant.color)}
                    {@const colour = item.product.colors.find((option) => option.name === variant.color)}
                    {@const variantTotal = sumSizes(variant.sizes)}
                    <section class="colour-quantity-group" transition:slide={{ axis: 'x', duration: ms(240), easing: cubicOut }} onintroend={showLastColour}>
                      <div class="colour-group-title">
                        <div><i style:background={colour?.hex}></i><b>{variant.color}</b></div>
                        <span>{variantTotal} {variantTotal === 1 ? 'piece' : 'pieces'}</span>
                      </div>
                      <div class="quantity-grid">
                        {#each item.product.sizes as size (size)}
                          <QuantityRow
                            {size}
                            colour={variant.color}
                            value={variant.sizes[size] || 0}
                            change={(quantity) => updateVariantQuantity(variant.color, size, quantity)}
                          />
                        {/each}
                      </div>
                    </section>
                  {/each}
                </div>
              </fieldset>
            {:else if step === 1}
              <div class="config-title">
                <span>STEP 2 OF 5</span>
                <h2 tabindex="-1">Design Options</h2>
                <p>Choose your print positions, then upload artwork or request design assistance.</p>
              </div>
              <div class="selected-product">
                <ProductGallery product={item.product} startColour={variants[0]?.color} />
                <div class="selected-product-text">
                  <span>{item.product.category}</span>
                  <h3>{item.product.name}</h3>
                  <p>{money(item.product.price)} per piece</p>
                </div>
              </div>
              <fieldset>
                <legend>Print positions <small>Select all that apply</small></legend>
                <p class="position-charge-note">Each selected print position adds {money(printingRate())} per piece.</p>
                <div class="position-grid">
                  {#each productPositions(item.product) as p (p)}
                    <button class={item.positions.includes(p) ? 'selected' : ''} onclick={() => togglePosition(p)}>
                      <span>
                        {#if item.positions.includes(p)}<i in:scale={{ duration: ms(260), start: 0.3, easing: backOut }}>✓</i>{/if}
                      </span>{p}
                    </button>
                  {/each}
                </div>
              </fieldset>
              <div class="design-options">
                <button class={item.designType === 'upload' ? 'selected' : ''} onclick={() => update({ designType: 'upload' })}>
                  <span class="radio"></span><b>I have my design</b><small>Upload ready artwork for production.</small>
                </button>
                <button class={item.designType === 'assist' ? 'selected' : ''} onclick={() => update({ designType: 'assist' })}>
                  <span class="radio"></span><b>I need design assistance</b><small>Work with our designer. From {money(designAssistFee)}.</small>
                </button>
              </div>
              <label
                class="upload-zone"
                class:dragging={draggingFile}
                ondragover={(e) => (draggingFile = isFileDrag(e))}
                ondragleave={() => (draggingFile = false)}
                ondrop={dropFiles}
              >
                <Icon name="upload" />
                <b>
                  {draggingFile ? 'Drop to upload' : item.designType === 'upload' ? 'Drop your artwork here, or browse' : 'Upload reference images (optional)'}
                </b>
                <span>PNG, JPG, PDF or SVG, up to 15 MB each</span>
                <input bind:this={fileInput} type="file" multiple accept={artworkExtensions.join(',')} onchange={chooseFiles} />
              </label>
              {#if uploading > 0}<p class="upload-status">Uploading {uploading} {uploading === 1 ? 'file' : 'files'}…</p>{/if}
              <div class="file-list">
                {#each item.files as f (f.path)}
                  <div transition:slide={{ duration: ms(240), easing: cubicOut }}>
                    <span>{f.name}</span><button onclick={() => update({ files: item.files.filter((x) => x.path !== f.path) })}>Remove</button>
                  </div>
                {/each}
              </div>
              <label class="field">
                <span>{item.designType === 'assist' ? 'Describe your design requirements' : 'Design instructions (optional)'}</span>
                <textarea
                  value={item.designNotes}
                  oninput={(e) => update({ designNotes: e.currentTarget.value })}
                  placeholder="Tell us about colours, placement, text or any important details…"></textarea>
              </label>
              {#if item.designType === 'assist'}
                <p class="notice">A digital proof will be shared for your approval before production begins.</p>
              {/if}
            {:else if step === 2}
              <div class="config-title">
                <span>STEP 3 OF 5</span>
                <h2 tabindex="-1">Review Your Order</h2>
                <p>Check your selections and estimated pricing before adding your details.</p>
              </div>
              {#each currentItems as x, index (x.uid)}
                {@const price = itemPricing(x)}
                <article class="review-item">
                  <img src={itemImage(x)} alt="" />
                  <div class="review-body">
                    <div>
                      <span>ITEM {index + 1}</span>
                      <h3>{x.product.name}</h3>
                      <button onclick={() => editItem(x)}>Edit item</button>
                    </div>
                    <dl>
                      <div>
                        <dt>Colours</dt>
                        <dd>{colourSummary(x)}</dd>
                      </div>
                      <div>
                        <dt>Size quantities</dt>
                        <dd>{quantitySummary(x)}</dd>
                      </div>
                      <div>
                        <dt>Print positions</dt>
                        <dd>{x.positions.join(', ')}</dd>
                      </div>
                      <div>
                        <dt>Design</dt>
                        <dd>
                          {x.designType === 'assist'
                            ? 'Design assistance'
                            : x.files.length
                              ? x.files.map((f) => f.name).join(', ')
                              : 'Waiting for your artwork'}
                        </dd>
                      </div>
                    </dl>
                    <div class="line-total"><span>{price.qty} × {money(x.product.price)} + printing</span><b>{money(price.total)}</b></div>
                  </div>
                </article>
              {/each}
              <button class="add-product" onclick={exit}><Icon name="plus" /> Add another product</button>
            {:else if step === 3}
              <form bind:this={form} onsubmit={toPayment} novalidate>
                <div class="config-title">
                  <span>STEP 4 OF 5</span>
                  <h2 tabindex="-1">Your Details</h2>
                  <p>Where should we send your proof and order updates?</p>
                </div>
                <div class="form-grid">
                  {#each customerFields as field (field.key)}
                    <label class="field {field.key === 'location' ? 'full' : ''}">
                      <span>{field.label}{field.required ? ' *' : ''}</span>
                      <input
                        name={field.key}
                        type={field.type}
                        autocomplete={field.autocomplete}
                        value={customer[field.key]}
                        oninput={(e) => {
                          customer[field.key] = e.currentTarget.value
                          delete fieldErrors[field.key]
                        }}
                        placeholder={field.placeholder}
                        required={field.required}
                        aria-invalid={!!fieldErrors[field.key]}
                        aria-describedby={fieldErrors[field.key] ? `error-${field.key}` : undefined}
                      />
                      {#if fieldErrors[field.key]}<small class="field-error" id="error-{field.key}">{fieldErrors[field.key]}</small>{/if}
                    </label>
                  {/each}
                  <label class="field full">
                    <span>Additional Instructions</span>
                    <textarea bind:value={customer.instructions} placeholder="Anything else we should know?"></textarea>
                  </label>
                </div>
                <div class="final-review">
                  <b>Ready to submit</b>
                  <span>
                    {currentItems.length} product {currentItems.length === 1 ? 'type' : 'types'} · {orderPieces} total pieces
                  </span>
                  <strong>{money(orderTotal)} estimated</strong>
                </div>
                <div class="config-actions">
                  <Button variant="secondary" onclick={() => goToStep(2)}>Back</Button>
                  <Button type="submit">Continue <Icon name="arrow" /></Button>
                </div>
              </form>
            {:else}
              <div class="config-title">
                <span>STEP 5 OF 5</span>
                <h2 tabindex="-1">Payment</h2>
                <p>Choose your preferred payment method to complete your order.</p>
              </div>
              {#if payment.online}
                <fieldset class="payment-methods">
                  <legend>Payment method</legend>
                  <button class:selected={paymentMethod === 'card'} aria-pressed={paymentMethod === 'card'} onclick={() => (paymentMethod = 'card')}>
                    <span class="payment-icon"><Icon name="card" /></span>
                    <span class="payment-copy">
                      <b>Card Payment</b>
                      <small>Pay securely using your debit or credit card.</small>
                      <span class="card-brands"><i>VISA</i><i class="mastercard" aria-label="Mastercard"><span></span><span></span></i><i>Verve</i></span>
                    </span>
                    <span class="radio"></span>
                  </button>
                  <button
                    class:selected={paymentMethod === 'transfer'}
                    aria-pressed={paymentMethod === 'transfer'}
                    onclick={() => (paymentMethod = 'transfer')}
                  >
                    <span class="payment-icon"><Icon name="bank" /></span>
                    <span class="payment-copy">
                      <b>Bank Transfer</b>
                      <small>Transfer from your bank app to a one-time account number.</small>
                    </span>
                    <span class="radio"></span>
                  </button>
                </fieldset>
              {:else}
                <p class="notice">Our team will contact you with payment details after reviewing your order.</p>
              {/if}
              <div class="config-actions">
                <Button variant="secondary" onclick={() => goToStep(3)}>Back</Button>
                <Button onclick={confirmPayment} disabled={submitting || (payment.online && !paymentMethod)}>
                  {submitting ? 'Submitting…' : payment.online ? 'Continue to Payment' : 'Submit Order'}
                  <Icon name="arrow" />
                </Button>
              </div>
            {/if}
            {#if errors.length > 0}
              <div class="errors" role="alert" bind:this={errorBox}>
                {#each errors as x (x)}<p>{x}</p>{/each}
              </div>
            {/if}
            {#if step < 3}
              <div class="config-actions">
                {#if step > 0}
                  <Button variant="secondary" onclick={() => goToStep(step - 1)}>Back</Button>
                {:else}
                  <span></span>
                {/if}
                <Button onclick={next}>Continue <Icon name="arrow" /></Button>
              </div>
            {/if}
          </div>
        {/key}
      </section>
      <SummaryPanel items={cart.items} active={item} remove={removeFromSummary} />
    </div>
    <div class="mobile-total">
      {#if step > 0}<Button variant="secondary" onclick={() => goToStep(step - 1)}>Back</Button>{/if}
      <div><span>Estimated total</span><b><LiveMoney value={orderTotal} /></b></div>
      {#if step === 3}
        <Button onclick={() => form?.requestSubmit()}>Continue</Button>
      {:else if step === 4}
        <Button onclick={confirmPayment} disabled={submitting || (payment.online && !paymentMethod)}>
          {submitting ? 'Submitting…' : payment.online ? 'Continue' : 'Submit'}
        </Button>
      {:else}
        <Button onclick={next}>Continue</Button>
      {/if}
    </div>
  </main>

  {#if askingForArtwork}
    <Modal title="You haven’t added your artwork" icon="upload" close={() => (askingForArtwork = false)}>
      <p>Upload it now, or place your order and our team will contact you to collect it. Printing starts once we have it.</p>
      <p>No artwork yet? Our designer can help, from {money(designAssistFee)}.</p>
      {#snippet actions()}
        <Button onclick={uploadNow}>Upload now</Button>
        <Button variant="secondary" onclick={sendArtworkLater}>Send it later</Button>
        <Button variant="secondary" onclick={getDesignHelp}>Get design help</Button>
      {/snippet}
    </Modal>
  {/if}

  {#if confirmingPayment}
    <Modal title="Continue to Paystack" icon={paymentMethod === 'transfer' ? 'bank' : 'card'} busy={submitting} close={() => (confirmingPayment = false)}>
      <p>
        {#if paymentMethod === 'transfer'}
          You’ll be taken to Paystack’s secure page to get the account number for your transfer. Your order is marked as paid once the money arrives.
        {:else}
          You’ll be taken to Paystack’s secure page to pay by card, then brought back here.
        {/if}
      </p>
      <div class="dialog-total"><span>Amount to pay</span><b>{money(payTotal)}</b></div>
      {#snippet actions()}
        <Button variant="secondary" onclick={() => (confirmingPayment = false)} disabled={submitting}>Cancel</Button>
        <Button onclick={submit} disabled={submitting}>{submitting ? 'Opening Paystack…' : 'Continue'} <Icon name="arrow" /></Button>
      {/snippet}
    </Modal>
  {/if}
{/if}
