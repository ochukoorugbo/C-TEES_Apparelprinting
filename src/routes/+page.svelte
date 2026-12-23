<script lang="ts">
  import eventShirtsImage from '#lib/assets/IMG-20260910-WA0043-1.jpg'
  import staffUniformImage from '#lib/assets/file_00000000d0808210931d1591e7c783f3.png'
  import embroideredCapsImage from '#lib/assets/sylvia-carvalho-LLd3QRV8_cM-unsplash.jpg'
  import Button from '#lib/components/Button.svelte'
  import Icon from '#lib/components/Icon.svelte'
  import SectionHeading from '#lib/components/SectionHeading.svelte'
  import { go } from '#lib/nav.ts'
  import { phoneLink, site } from '#lib/site.ts'

  let gallery = $state<HTMLDivElement>()
  let reviews = $state<HTMLDivElement>()

  const categories = [
    ['T-shirts', '/assets/tshirt.jpg'],
    ['Polo Shirts', '/assets/polo.jpg'],
    ['Hats & Caps', '/assets/cap.jpg'],
  ]
  const steps = [
    ['01', 'Select Your Apparel', 'Choose your preferred product, colour, size and quantity.'],
    ['02', 'Add Your Design', 'Upload your artwork or ask our design team to assist you.'],
    ['03', 'Submit Your Order', 'Review your selections, see your estimate and submit online.'],
  ]
  const recentWork = [
    [eventShirtsImage, 'Event T-shirts'],
    [staffUniformImage, 'Staff Uniform'],
    [embroideredCapsImage, 'Embroidered Caps'],
    ['/assets/apparel-hero.png', 'Brand merchandise'],
    ['/assets/tshirt.jpg', 'Community apparel'],
    ['/assets/polo.jpg', 'Staff uniforms'],
  ]
  const testimonials = [
    ['The polos looked premium and the embroidery was incredibly neat. Our whole team loved them.', 'Amaka Eze', 'Operations Lead, North & Oak'],
    ['The ordering process was clear from the start. I knew the price, approved my proof and received everything on time.', 'Tobi Akinola', 'Event Organiser'],
    ['They helped refine our idea and made shirts the students are genuinely excited to wear. Excellent service.', 'Mrs. Adeyemi', 'School Administrator'],
    [
      'Our event shirts were vibrant, comfortable and delivered exactly as promised. The pricing was refreshingly transparent.',
      'Femi Balogun',
      'Community Director',
    ],
    ['From the first mock-up to the final caps, the team was responsive and attentive to every detail.', 'Ngozi Obi', 'Brand Manager'],
    ['We needed a mixed order for volunteers and staff. Everything was organised, labelled and easy to distribute.', 'David Okoro', 'Programme Coordinator'],
  ]
  const socials = [
    ['Instagram', site.instagram],
    ['Facebook', site.facebook],
  ].filter(([, url]) => url)
  const slideGallery = (direction: number) => gallery?.scrollBy({ left: direction * 390, behavior: 'smooth' })
  const slideReviews = (direction: number) => reviews?.scrollBy({ left: direction * 380, behavior: 'smooth' })
</script>

{#snippet stars()}
  <div class="stars">
    {#each { length: 5 } as _, i (i)}<Icon name="star" />{/each}
  </div>
{/snippet}

<main>
  <section class="hero">
    <div class="shell hero-grid grid static" style="flex-direction: row; position: static">
      <div
        class="hero-copy justify-center items-center pb-[0px] pt-[0px] w-fit ml-[16px] mr-[16px]"
        style="display: flex; flex-direction: column; align-items: center; text-align: center; margin-inline: auto"
      >
        <h1 style="line-height: 1.14; margin-left: 16px; margin-right: 16px">
          Custom Printing Made Simple. <span style="color: #f28c28">Your Design</span>, Your Identity
        </h1>
        <p>Bring your ideas to life with quality t-shirts and custom printing.</p>
        <div class="actions">
          <Button onclick={() => go('products')}>
            Start Your Order <span class="hero-cta-icon" style="background: transparent; color: #000000"><Icon name="arrow" /></span>
          </Button>
        </div>
        <div class="hero-proof" style="gap: 18px 44px">
          <div><b>Quality first</b><span>Premium apparel</span></div>
          <div><b>Clear pricing</b><span>No hidden costs</span></div>
          <div><b>Made for you</b><span>Flexible quantities</span></div>
        </div>
      </div>
      <div class="hero-image">
        <img src="/assets/apparel-hero.png" alt="Custom navy T-shirt, cream polo and orange cap" />
        <div class="image-note"><span>Built to stand out</span><b>Apparel that tells your story.</b></div>
      </div>
    </div>
  </section>

  <section class="section shell">
    <SectionHeading eyebrow="OUR COLLECTION" title="Explore Our Range of Products and Make It Yours" copy="What would you like to customize?" />
    <div class="category-grid">
      {#each categories as [name, image] (name)}
        <article class="category-card">
          <button class="category-image-link" onclick={() => go('products', name)} aria-label="View {name}"><img src={image} alt={name} /></button>
          <div>
            <h3>{name}</h3>
            <button onclick={() => go('products', name)}>Explore {name} <Icon name="arrow" /></button>
          </div>
        </article>
      {/each}
    </div>
  </section>

  <section class="section beige">
    <div class="shell">
      <SectionHeading eyebrow="HOW IT WORKS" title="Customising Your Apparel Is Easy" />
      <div class="steps-grid">
        {#each steps as [n, title, copy] (n)}
          <article class="step-card">
            <span>{n}</span>
            <h3>{title}</h3>
            <p>{copy}</p>
          </article>
        {/each}
      </div>
      <div class="how-cta items-center justify-start"><Button onclick={() => go('products')}>Start Your Order <Icon name="arrow" /></Button></div>
    </div>
  </section>

  <section class="gallery-section">
    <div class="shell">
      <div class="gallery-heading">
        <SectionHeading
          eyebrow="RECENT WORK"
          title="View Our Gallery"
          copy="A showcase of our latest projects for businesses, brands, events, organisations and individuals."
        />
      </div>
      <div class="gallery-carousel-wrap">
        <button class="gallery-edge gallery-edge-left" onclick={() => slideGallery(-1)} aria-label="View previous work"><Icon name="arrow" /></button>
        <div class="gallery-carousel" bind:this={gallery}>
          {#each recentWork as [image, label], index (index)}
            <figure>
              <img src={image} alt={label} />
              <figcaption><span>0{index + 1}</span><b>{label}</b></figcaption>
            </figure>
          {/each}
        </div>
        <button class="gallery-edge gallery-edge-right" onclick={() => slideGallery(1)} aria-label="View more work"><Icon name="arrow" /></button>
      </div>
    </div>
  </section>

  <section class="section reviews-section">
    <div class="shell">
      <div class="reviews-heading">
        <SectionHeading
          eyebrow="CUSTOMER REVIEWS"
          title="Trusted by Many"
          copy="Real feedback from customers who trusted us to bring their printing ideas to life."
        />
        <div class="rating-summary">
          <strong>4.9</strong>
          <div>{@render stars()}<span>Based on 120+ completed orders</span></div>
        </div>
      </div>
      <div class="reviews-carousel-wrap">
        <button class="review-edge review-edge-left" onclick={() => slideReviews(-1)} aria-label="View previous reviews"><Icon name="arrow" /></button>
        <div class="reviews-grid" bind:this={reviews}>
          {#each testimonials as [quote, name, role] (name)}
            <article class="review-card">
              {@render stars()}
              <blockquote>“{quote}”</blockquote>
              <div class="review-author">
                <span>
                  {name
                    .split(' ')
                    .map((part) => part[0])
                    .join('')}
                </span>
                <div><b>{name}</b><small>{role}</small></div>
              </div>
            </article>
          {/each}
        </div>
        <button class="review-edge review-edge-right" onclick={() => slideReviews(1)} aria-label="View more reviews"><Icon name="arrow" /></button>
      </div>
    </div>
  </section>

  <section class="home-contact">
    <div class="shell home-contact-grid">
      <div>
        <span class="eyebrow">CONTACT US</span>
        <h2>Let's Make Your Next Print Happen.</h2>
        <p>Talk to our team about products, print methods, quantities or design support. We’ll help you find the right way forward.</p>
        <Button variant="secondary" onclick={() => go('contact')}>Send Us a Message <Icon name="arrow" /></Button>
      </div>
      <div class="contact-options">
        <a href={phoneLink}><span>CALL US</span><b>{site.phone}</b><small>{site.hours}</small></a>
        <a href="mailto:{site.email}"><span>EMAIL US</span><b>{site.email}</b><small>Replies within one business day</small></a>
        <a href={site.whatsapp}><span>WHATSAPP</span><b>Chat with our team</b><small>Quick questions and order support</small></a>
        {#if socials.length}
          <div class="socials">
            {#each socials as [name, url] (name)}<a href={url} target="_blank" rel="noopener">{name}</a>{/each}
          </div>
        {/if}
      </div>
    </div>
  </section>
</main>
