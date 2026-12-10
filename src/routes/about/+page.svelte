<script lang="ts">
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import { go } from '#lib/nav.ts'
</script>

<main>
  <section class="page-hero about-hero about-hero-image pb-[32px] pt-[32px]" style="height: 267px; min-height: 267px; padding-left: 0; padding-right: 0">
    <div class="shell about-hero-grid about-hero-copy-only">
      <div>
        <span class="eyebrow">ABOUT OUR WORK</span>
        <h1>We Make Ideas Worth Wearing.</h1>
        <p>C-Tees help you turn identity into quality custom apparel.</p>
      </div>
    </div>
  </section>
  <section class="section shell about-content-grid">
    <article>
      <span class="eyebrow text-[rgb(20,_43,_73)]" style="color: rgb(167, 90, 21)">WHO WE ARE &amp; WHAT WE DO</span>
      <p>
        We are a custom apparel design and printing company serving individuals, businesses and organisations. We specialise in personalised T-shirts, polo
        shirts, caps and other apparel for branding, events, uniforms and personal use.
      </p>
      <span class="eyebrow" style="display: block; margin-top: 28px; color: var(--navy)">OUR APPROACH</span>
      <p>
        Customers can submit their own designs or request design assistance, select their preferred product specifications and customise their orders through
        a straightforward process built around clear product information, transparent pricing and convenience.
      </p>
    </article>
    <article>
      <span class="eyebrow text-[var(--navy)]" style="color: rgb(167, 90, 21)">WHO WE SERVE</span>
      <p>
        Our services cater to individuals, businesses, schools, churches, clubs, NGOs and event organisers. Whether you need a few personalised pieces or
        apparel for a larger group, we offer flexible ordering options to accommodate different needs.
      </p>
    </article>
  </section>
  <section class="shell final-cta">
    <div>
      <span>LET’S MAKE SOMETHING</span>
      <h2>Your next idea starts here.</h2>
      <p>Explore our apparel and get an instant estimate.</p>
    </div>
    <Button onclick={() => go('products')}>Explore Products <Icon name="arrow" /></Button>
  </section>
</main>
