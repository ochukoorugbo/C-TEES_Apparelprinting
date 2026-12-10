<script lang="ts">
  import { money, type Product } from '#lib/data.ts'
  import Button from './Button.svelte'

  let { product, customise }: { product: Product; customise: (p: Product) => void } = $props()
</script>

<article class="product-card">
  <div class="product-image"><img src={product.image} alt={product.name} /><span>{product.category}</span></div>
  <div class="product-info">
    <h3>{product.name}</h3>
    <p>{product.description}</p>
    <div>
      <span>From <b>{money(product.price)}</b></span>
      <Button onclick={() => customise(product)}>Customise</Button>
    </div>
  </div>
</article>
