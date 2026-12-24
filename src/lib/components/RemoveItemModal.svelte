<script lang="ts">
  import type { OrderItem } from '#lib/data.ts'
  import { notify } from '#lib/toast.svelte.ts'
  import Button from './Button.svelte'
  import Modal from './Modal.svelte'

  let { item, remove, close }: { item: OrderItem; remove: (uid: string) => void; close: () => void } = $props()

  const confirmRemove = () => {
    const { uid, product } = item
    close()
    remove(uid)
    notify(`${product.name} is removed from your cart.`)
  }
</script>

<Modal title="Remove this product?" icon="trash" tone="danger" {close}>
  <p><b>{item.product.name}</b> will be removed from your order, along with its sizes, print positions and artwork choices.</p>
  {#snippet actions()}
    <Button variant="secondary" onclick={close}>Keep</Button>
    <Button variant="danger" onclick={confirmRemove}>Remove</Button>
  {/snippet}
</Modal>
