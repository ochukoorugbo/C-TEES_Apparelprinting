<script lang="ts">
  import { cart } from '#lib/cart.svelte.ts'
  import { rememberOrder } from '#lib/recent-orders.ts'
  import {
    artworkExtensions,
    colourSummary,
    itemPricing,
    itemVariants,
    maxArtworkBytes,
    money,
    newItem,
    printingRate,
    printPositions,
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
  import Button from './Button.svelte'
  import Icon from './Icon.svelte'
  import Modal from './Modal.svelte'
  import QuantityRow from './QuantityRow.svelte'
  import SummaryPanel from './SummaryPanel.svelte'

  let { initial, payment, exit }: { initial: Product; payment: PaymentOptions; exit: () => void } = $props()

  // Resume the saved configuration for this product, if there is one. The component is
  // keyed by product, so reading `initial` once at mount is intended.
  // `initial` comes fresh from the database, so it replaces the saved copy's product details.
  const startingItem = () => {
    const saved = cart.items.find((x) => x.product.id === initial.id)
    return saved ? { ...saved, product: initial } : newItem(initial)
  }

  let item = $state.raw<OrderItem>(startingItem())
  let step = $state(0)
  let submitted = $state<{ ref: string; total: number; paymentError?: string } | null>(null)
  let paymentMethod = $state<PaymentMethod | null>(null)
  let errors = $state<string[]>([])
  let uploading = $state(0)
  let submitting = $state(false)
  let customer = $state<Customer>({ name: '', phone: '', email: '', organisation: '', location: '', instructions: '' })
  let form = $state<HTMLFormElement>()
  let confirmingPayment = $state(false)
  // Fixed when the modal opens: the cart is emptied just before leaving for Paystack.
  let payTotal = $state(0)

  const steps = ['Specifications', 'Design', 'Summary', 'Your details', 'Payment']
  // Until Paystack is configured, orders go through and the shop arranges payment itself.
  const customerFields: { key: keyof Customer; label: string; placeholder: string; required: boolean }[] = [
    { key: 'name', label: 'Full Name', placeholder: 'e.g. Ada Okafor', required: true },
    { key: 'phone', label: 'Phone Number (Whatsapp)', placeholder: '+234 800 000 0000', required: true },
    { key: 'email', label: 'Email Address', placeholder: 'ada@example.com', required: true },
    { key: 'organisation', label: 'Organisation (Optional)', placeholder: 'Company or group name', required: false },
    { key: 'location', label: 'Delivery Location', placeholder: 'Area, city and state', required: true },
  ]

  const currentItems = $derived([...cart.items.filter((x) => x.uid !== item.uid), item])
  const orderTotal = $derived(currentItems.reduce((s, x) => s + itemPricing(x).total, 0))
  const orderPieces = $derived(currentItems.reduce((s, x) => s + totalQty(x), 0))
  const variants = $derived(itemVariants(item))

  const update = (patch: Partial<OrderItem>) => (item = { ...item, ...patch })

  const setVariants = (nextVariants: ColourVariant[]) =>
    update({ variants: nextVariants, color: nextVariants[0].color, sizes: nextVariants[0].sizes })

  const toggleColour = (color: string) => {
    const selected = variants.some((variant) => variant.color === color)
    setVariants(
      selected
        ? variants.length === 1
          ? variants
          : variants.filter((variant) => variant.color !== color)
        : [...variants, { color, sizes: Object.fromEntries(item.product.sizes.map((size) => [size, 0])) }],
    )
  }

  const updateVariantQuantity = (color: string, size: string, quantity: number) =>
    setVariants(variants.map((variant) => (variant.color === color ? { ...variant, sizes: { ...variant.sizes, [size]: quantity } } : variant)))

  const togglePosition = (p: string) =>
    update({ positions: item.positions.includes(p) ? item.positions.filter((x) => x !== p) : [...item.positions, p] })

  /** Uploads each chosen file straight away, so it survives leaving the configurator. */
  const addFiles = async (e: Event & { currentTarget: HTMLInputElement }) => {
    const input = e.currentTarget
    const chosen = Array.from(input.files || [])
    input.value = ''
    errors = []
    uploading += chosen.length
    await Promise.all(
      chosen.map(async (file) => {
        try {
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
        } catch (err) {
          errors = [...errors, err instanceof Error ? err.message : `${file.name}: upload failed.`]
        } finally {
          uploading -= 1
        }
      }),
    )
  }

  const next = () => {
    if (step === 0 && totalQty(item) < 1) return (errors = ['Add at least one item to continue.'])
    if (step === 1 && item.positions.length < 1) return (errors = ['Select at least one print position.'])
    errors = []
    if (step === 1) cart.set(currentItems)
    if (step < 3) step += 1
  }

  const saveAndShop = () => {
    cart.set(currentItems)
    exit()
  }

  const editItem = (x: OrderItem) => {
    cart.set(currentItems.filter((savedItem) => savedItem.uid !== x.uid))
    item = x
    step = 0
  }

  const removeFromSummary = (uid: string) => {
    cart.remove(uid)
    if (uid === item.uid) exit()
  }

  /** Step 4: check the details, then move on to payment. */
  const toPayment = (e: SubmitEvent) => {
    e.preventDefault()
    const nextErrors: string[] = []
    if (!customer.name.trim()) nextErrors.push('Full name is required.')
    if (!customer.phone.trim()) nextErrors.push('Phone number is required.')
    if (!/^\S+@\S+\.\S+$/.test(customer.email)) nextErrors.push('Enter a valid email address.')
    if (!customer.location.trim()) nextErrors.push('Delivery location is required.')
    if (nextErrors.length) return (errors = nextErrors)
    errors = []
    step = 4
  }

  /** Step 5: tell the customer they're about to leave for Paystack; without online payment, submit straight away. */
  const confirmPayment = () => {
    if (!payment.online) return submit()
    if (!paymentMethod) return (errors = ['Choose a payment method.'])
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
      submitting = false
      confirmingPayment = false
    } catch (err) {
      confirmingPayment = false
      errors = [err instanceof Error ? err.message : 'We could not submit your order. Please try again.']
      submitting = false
    }
  }
</script>

<svelte:window {onpageshow} />

{#if submitted}
  <div class="success-screen shell">
    <div class="success-check"><Icon name="check" /></div>
    <span>ORDER RECEIVED</span>
    <h1>Thank you, {customer.name.split(' ')[0]}.</h1>
    <p>
      Your order has been submitted for review. Our team will contact you to confirm artwork, production timing and final pricing.
    </p>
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
      <button onclick={saveAndShop}>← Back to products</button>
      <span>Customising <b>{item.product.name}</b></span>
    </div>
    <div class="shell progress">
      {#each steps as label, i (label)}
        <button class={i === step ? 'active' : i < step ? 'done' : ''} onclick={() => i < step && (step = i)}>
          <span>{i < step ? '✓' : i + 1}</span><b>{label}</b>
        </button>
      {/each}
    </div>
    <div class="shell config-layout">
      <section class="config-card">
        {#if step === 0}
          <div class="config-title">
            <span>STEP 1 OF 5</span>
            <h2>Product Specifications</h2>
            <p>Choose your colour and tell us how many of each size you need.</p>
          </div>
          <div class="selected-product">
            <img src={item.product.image} alt="" />
            <div>
              <span>{item.product.category}</span>
              <h3>{item.product.name}</h3>
              <p>{money(item.product.price)} per piece</p>
            </div>
          </div>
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
            <div class="colour-quantity-groups">
              {#each variants as variant (variant.color)}
                {@const colour = item.product.colors.find((option) => option.name === variant.color)}
                {@const variantTotal = sumSizes(variant.sizes)}
                <section class="colour-quantity-group">
                  <div class="colour-group-title">
                    <div><i style:background={colour?.hex}></i><b>{variant.color}</b></div>
                    <span>{variantTotal} {variantTotal === 1 ? 'piece' : 'pieces'}</span>
                  </div>
                  <div class="quantity-grid">
                    {#each item.product.sizes as size (size)}
                      <QuantityRow {size} value={variant.sizes[size] || 0} change={(quantity) => updateVariantQuantity(variant.color, size, quantity)} />
                    {/each}
                  </div>
                </section>
              {/each}
            </div>
          </fieldset>
        {:else if step === 1}
          <div class="config-title">
            <span>STEP 2 OF 5</span>
            <h2>Design Options</h2>
            <p>Choose your print positions, then upload artwork or request design assistance.</p>
          </div>
          <fieldset>
            <legend>Print positions <small>Select all that apply</small></legend>
            <p class="position-charge-note">Each selected print position adds {money(printingRate())} per piece.</p>
            <div class="position-grid">
              {#each printPositions as p (p)}
                <button class={item.positions.includes(p) ? 'selected' : ''} onclick={() => togglePosition(p)}>
                  <span>{item.positions.includes(p) ? '✓' : ''}</span>{p}
                </button>
              {/each}
            </div>
          </fieldset>
          <div class="design-options">
            <button class={item.designType === 'upload' ? 'selected' : ''} onclick={() => update({ designType: 'upload' })}>
              <span class="radio"></span><b>I have my design</b><small>Upload ready artwork for production.</small>
            </button>
            <button class={item.designType === 'assist' ? 'selected' : ''} onclick={() => update({ designType: 'assist' })}>
              <span class="radio"></span><b>I need design assistance</b><small>Work with our designer. From ₦5,000.</small>
            </button>
          </div>
          <label class="upload-zone">
            <Icon name="upload" />
            <b>{item.designType === 'upload' ? 'Drop your artwork here, or browse' : 'Upload reference images (optional)'}</b>
            <span>PNG, JPG, JPEG, PDF or SVG</span>
            <input type="file" multiple accept={artworkExtensions.join(',')} onchange={addFiles} />
          </label>
          {#if uploading > 0}<p class="upload-status">Uploading {uploading} {uploading === 1 ? 'file' : 'files'}…</p>{/if}
          {#if item.files.length > 0}
            <div class="file-list">
              {#each item.files as f (f.path)}
                <div><span>{f.name}</span><button onclick={() => update({ files: item.files.filter((x) => x.path !== f.path) })}>Remove</button></div>
              {/each}
            </div>
          {/if}
          <label class="field">
            <span>{item.designType === 'assist' ? 'Describe your design requirements' : 'Design instructions (optional)'}</span>
            <textarea
              value={item.designNotes}
              oninput={(e) => update({ designNotes: e.currentTarget.value })}
              placeholder="Tell us about colours, placement, text or any important details…"
            ></textarea>
          </label>
          {#if item.designType === 'assist'}
            <p class="notice">A digital proof will be shared for your approval before production begins.</p>
          {/if}
        {:else if step === 2}
          <div class="config-title">
            <span>STEP 3 OF 5</span>
            <h2>Review Your Order</h2>
            <p>Check your selections and estimated pricing before adding your details.</p>
          </div>
          {#each currentItems as x, index (x.uid)}
            {@const price = itemPricing(x)}
            <article class="review-item">
              <img src={x.product.image} alt="" />
              <div class="review-body">
                <div>
                  <span>ITEM {index + 1}</span>
                  <h3>{x.product.name}</h3>
                  <button onclick={() => editItem(x)}>Edit item</button>
                </div>
                <dl>
                  <div><dt>Colours</dt><dd>{colourSummary(x)}</dd></div>
                  <div><dt>Size quantities</dt><dd>{quantitySummary(x)}</dd></div>
                  <div><dt>Print positions</dt><dd>{x.positions.join(', ')}</dd></div>
                  <div>
                    <dt>Design</dt>
                    <dd>{x.designType === 'assist' ? 'Design assistance' : x.files.length ? x.files.map((f) => f.name).join(', ') : 'Artwork to follow'}</dd>
                  </div>
                </dl>
                <div class="line-total"><span>{price.qty} × {money(x.product.price)} + printing</span><b>{money(price.total)}</b></div>
              </div>
            </article>
          {/each}
          <button class="add-product" onclick={saveAndShop}><Icon name="plus" /> Add another product</button>
        {:else if step === 3}
          <form bind:this={form} onsubmit={toPayment}>
            <div class="config-title">
              <span>STEP 4 OF 5</span>
              <h2>Your Details</h2>
              <p>Where should we send your proof and order updates?</p>
            </div>
            <div class="form-grid">
              {#each customerFields as field (field.key)}
                <label class="field {field.key === 'location' ? 'full' : ''}">
                  <span>{field.label}{field.required ? ' *' : ''}</span>
                  <input bind:value={customer[field.key]} placeholder={field.placeholder} />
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
              <Button variant="secondary" onclick={() => (step = 2)}>Back</Button>
              <Button type="submit">Continue <Icon name="arrow" /></Button>
            </div>
          </form>
        {:else}
          <div class="config-title">
            <span>STEP 5 OF 5</span>
            <h2>Payment</h2>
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
              <button class:selected={paymentMethod === 'transfer'} aria-pressed={paymentMethod === 'transfer'} onclick={() => (paymentMethod = 'transfer')}>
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
            <Button variant="secondary" onclick={() => (step = 3)}>Back</Button>
            <Button onclick={confirmPayment} disabled={submitting || (payment.online && !paymentMethod)}>
              {submitting ? 'Submitting…' : payment.online ? 'Continue to Payment' : 'Submit Order'}
              <Icon name="arrow" />
            </Button>
          </div>
        {/if}
        {#if errors.length > 0}
          <div class="errors">
            {#each errors as x (x)}<p>{x}</p>{/each}
          </div>
        {/if}
        {#if step < 3}
          <div class="config-actions">
            {#if step > 0}
              <Button variant="secondary" onclick={() => (step -= 1)}>Back</Button>
            {:else}
              <span></span>
            {/if}
            <Button onclick={next}>Continue <Icon name="arrow" /></Button>
          </div>
        {/if}
      </section>
      <SummaryPanel items={cart.items} active={item} remove={removeFromSummary} />
    </div>
    <div class="mobile-total">
      <div><span>Estimated total</span><b>{money(orderTotal)}</b></div>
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

  {#if confirmingPayment}
    <Modal
      title="Continue to Paystack"
      icon={paymentMethod === 'transfer' ? 'bank' : 'card'}
      busy={submitting}
      close={() => (confirmingPayment = false)}
    >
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
