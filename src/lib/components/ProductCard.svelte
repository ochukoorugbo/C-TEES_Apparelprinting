<script lang="ts">
  import { money, printingRate, type Product } from '#lib/data.ts'
  import Button from './Button.svelte'

  let { product, customise }: { product: Product; customise: (p: Product) => void } = $props()
</script>

<article class="product-card">
  <div class="product-image"><img src={product.image} alt={product.name} /><span>{product.category}</span></div>
  <div class="product-info">
    <h3>{product.name}</h3>
    <p>{product.description}</p>
    <div>
      <span><b>{money(product.price + printingRate())} printed</b>{money(product.price)} + {money(printingRate())} for one print position</span>
      <Button onclick={() => customise(product)}>Customise</Button>
    </div>
  </div>
</article>
