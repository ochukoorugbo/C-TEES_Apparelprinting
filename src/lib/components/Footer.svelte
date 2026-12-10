<script lang="ts">
  import { go } from '#lib/nav.ts'
</script>

<footer>
  <div class="shell footer-grid">
    <div>
      <div class="brand brand-light"><span class="brand-mark">C</span><span>C-TEES</span></div>
      <p>Quality apparel, customised to help people and organisations show up with confidence.</p>
    </div>
    <div>
      <h4>Explore</h4>
      <button onclick={() => go('home')}>Home</button>
      <button onclick={() => go('products')}>Products</button>
      <button onclick={() => go('about')}>Our Story</button>
      <button onclick={() => go('contact')}>Contact</button>
    </div>
    <div>
      <h4>Products</h4>
      <button onclick={() => go('products')}>T-shirts</button>
      <button onclick={() => go('products')}>Polo Shirts</button>
      <button onclick={() => go('products')}>Hats &amp; Caps</button>
      <button onclick={() => go('admin')}>Admin prototype</button>
    </div>
  </div>
  <div class="shell footer-bottom"><span>© 2025 C-TEES. All rights reserved.</span><span>Made for ideas worth wearing.</span></div>
</footer>
