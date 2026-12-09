import { useEffect, useMemo, useRef, useState } from "react";
import eventShirtsImage from "@/imports/IMG-20260910-WA0043-1.jpg";
import staffUniformImage from "@/imports/file_00000000d0808210931d1591e7c783f3.png";
import embroideredCapsImage from "@/imports/sylvia-carvalho-LLd3QRV8_cM-unsplash.jpg";

type Page = "home" | "products" | "about" | "contact" | "cart" | "admin";
type Product = {
  id: string;
  name: string;
  category: "T-shirts" | "Polo Shirts" | "Hats & Caps";
  description: string;
  price: number;
  image: string;
  colors: { name: string; hex: string }[];
  sizes: string[];
  methods: string[];
};
type ColourVariant = {
  color: string;
  sizes: Record<string, number>;
};
type OrderItem = {
  uid: string;
  product: Product;
  color: string;
  sizes: Record<string, number>;
  variants?: ColourVariant[];
  positions: string[];
  designType: "upload" | "assist";
  files: string[];
  designNotes: string;
};

const products: Product[] = [
  {
    id: "classic-tee",
    name: "Classic Round-Neck T-shirt",
    category: "T-shirts",
    description: "Soft, everyday cotton with a clean unisex fit.",
    price: 8000,
    image: "/assets/tshirt.jpg",
    colors: [
      { name: "Navy", hex: "#142B49" },
      { name: "White", hex: "#F7F7F4" },
      { name: "Black", hex: "#20252B" },
      { name: "Orange", hex: "#D76C2C" },
    ],
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    methods: ["Direct-to-Film (DTF)", "Screen Printing"],
  },
  {
    id: "oversized-tee",
    name: "Premium Oversized T-shirt",
    category: "T-shirts",
    description: "Heavyweight cotton and a relaxed, modern silhouette.",
    price: 10500,
    image: "/assets/apparel-hero.png",
    colors: [
      { name: "Navy", hex: "#142B49" },
      { name: "Cream", hex: "#E8DDC8" },
      { name: "Black", hex: "#20252B" },
    ],
    sizes: ["S", "M", "L", "XL", "2XL"],
    methods: ["Direct-to-Film (DTF)", "Screen Printing"],
  },
  {
    id: "classic-polo",
    name: "Classic Polo Shirt",
    category: "Polo Shirts",
    description: "Breathable pique fabric for teams and everyday workwear.",
    price: 12000,
    image: "/assets/polo.jpg",
    colors: [
      { name: "White", hex: "#F7F7F4" },
      { name: "Navy", hex: "#142B49" },
      { name: "Forest", hex: "#304B3B" },
    ],
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    methods: ["Embroidery", "Direct-to-Film (DTF)"],
  },
  {
    id: "corporate-polo",
    name: "Corporate Polo Shirt",
    category: "Polo Shirts",
    description: "Premium structured polo designed for branded teams.",
    price: 14500,
    image: "/assets/apparel-hero.png",
    colors: [
      { name: "Cream", hex: "#E8DDC8" },
      { name: "Navy", hex: "#142B49" },
      { name: "Slate", hex: "#66737D" },
    ],
    sizes: ["S", "M", "L", "XL", "2XL", "3XL"],
    methods: ["Embroidery", "Direct-to-Film (DTF)"],
  },
  {
    id: "baseball-cap",
    name: "Classic Baseball Cap",
    category: "Hats & Caps",
    description: "Adjustable six-panel cap with a structured crown.",
    price: 6500,
    image: "/assets/cap.jpg",
    colors: [
      { name: "Orange", hex: "#D76C2C" },
      { name: "Navy", hex: "#142B49" },
      { name: "Black", hex: "#20252B" },
      { name: "Stone", hex: "#B7A88E" },
    ],
    sizes: ["Adjustable"],
    methods: ["Embroidery", "Direct-to-Film (DTF)"],
  },
  {
    id: "trucker-cap",
    name: "Mesh Trucker Cap",
    category: "Hats & Caps",
    description: "A breathable casual cap for events and merchandise.",
    price: 7000,
    image: "/assets/apparel-hero.png",
    colors: [
      { name: "Navy", hex: "#142B49" },
      { name: "Orange", hex: "#D76C2C" },
      { name: "White", hex: "#F7F7F4" },
    ],
    sizes: ["Adjustable"],
    methods: ["Embroidery", "Direct-to-Film (DTF)"],
  },
];

const money = (value: number) => `₦${Math.round(value).toLocaleString("en-NG")}`;
const itemVariants = (item: OrderItem): ColourVariant[] =>
  item.variants?.length ? item.variants : [{ color: item.color, sizes: item.sizes }];
const totalQty = (item: OrderItem) =>
  itemVariants(item).reduce((total, variant) => total + Object.values(variant.sizes).reduce((a, b) => a + b, 0), 0);
const colourSummary = (item: OrderItem) => itemVariants(item).map((variant) => variant.color).join(", ");
const quantitySummary = (item: OrderItem) =>
  itemVariants(item)
    .map((variant) => {
      const sizes = Object.entries(variant.sizes).filter(([, quantity]) => quantity > 0).map(([size, quantity]) => `${size}: ${quantity}`).join(", ");
      return sizes ? `${variant.color} — ${sizes}` : `${variant.color} — no quantity`;
    })
    .join(" · ");
const printingRate = () => 2000;
const itemPricing = (item: OrderItem) => {
  const qty = totalQty(item);
  const product = qty * item.product.price;
  const printing = qty * item.positions.length * printingRate();
  const design = item.designType === "assist" ? 5000 : 0;
  const discountRate = qty >= 50 ? 0.15 : qty >= 30 ? 0.1 : qty >= 10 ? 0.05 : 0;
  const discount = product * discountRate;
  return { qty, product, printing, design, discount, total: product + printing + design - discount };
};

function Icon({ name }: { name: "arrow" | "check" | "upload" | "menu" | "close" | "plus" | "trash" | "star" | "cart" | "sun" | "moon" }) {
  const paths = {
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    check: <path d="m5 12 4 4L19 6" />,
    upload: <path d="M12 16V4m0 0L7 9m5-5 5 5M5 19h14" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    plus: <path d="M12 5v14M5 12h14" />,
    trash: <path d="M5 7h14m-9 4v5m4-5v5M9 7l1-2h4l1 2m2 0-1 12H8L7 7" />,
    star: <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
    cart: <><path d="M3 4h2l1.7 10.2a2 2 0 0 0 2 1.7h7.9a2 2 0 0 0 1.9-1.4L21 7H6" /><path d="M9 20h.01M17 20h.01" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    moon: <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z" />,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>;
}

function Button({
  children,
  onClick,
  variant = "primary",
  type = "button",
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "text";
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button className={`btn btn-${variant}`} onClick={onClick} type={type} disabled={disabled}>
      {children}
    </button>
  );
}

function Header({ page, go, cartCount }: { page: Page; go: (page: Page) => void; cartCount: number }) {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("c-tees-theme") === "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("c-tees-theme", dark ? "dark" : "light");
  }, [dark]);
  const nav = [
    ["home", "Home"],
    ["products", "Products"],
    ["about", "About Us"],
  ] as [Page, string][];
  return (
    <header className="site-header">
      <div className="shell nav-wrap">
        <button className="brand" onClick={() => go("home")} aria-label="C-TEES home">
          <span className="brand-mark">C</span>
          <span>C-TEES</span>
        </button>
        <nav className={open ? "nav-links open" : "nav-links"} aria-label="Main navigation">
          {nav.map(([id, label]) => (
            <button className={page === id ? "active" : ""} onClick={() => { go(id); setOpen(false); }} key={id}>
              {label}
            </button>
          ))}
          <button className={page === "contact" ? "active" : ""} onClick={() => { go("contact"); setOpen(false); }}>Contact Us</button>
          <button style={{ backgroundColor: "rgb(255, 255, 255)" }} className={page === "cart" ? "cart-button active" : "cart-button"} onClick={() => { go("cart"); setOpen(false); }} aria-label={cartCount ? `View cart with ${cartCount} products` : "View cart"}>
            <Icon name="cart" />
            {cartCount > 0 && <span>{cartCount}</span>}
          </button>
          <button className="theme-button bg-[var(--beige)] h-[52px]" onClick={() => setDark(!dark)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
            <Icon name={dark ? "sun" : "moon"} />
          </button>
        </nav>
        <button className="menu-btn" onClick={() => setOpen(!open)} aria-label="Toggle menu">
          <Icon name={open ? "close" : "menu"} />
        </button>
      </div>
    </header>
  );
}

function Footer({ go }: { go: (page: Page) => void }) {
  return (
    <footer>
      <div className="shell footer-grid">
        <div>
          <div className="brand brand-light"><span className="brand-mark">C</span><span>C-TEES</span></div>
          <p>Quality apparel, customised to help people and organisations show up with confidence.</p>
        </div>
        <div><h4>Explore</h4><button onClick={() => go("home")}>Home</button><button onClick={() => go("products")}>Products</button><button onClick={() => go("about")}>Our Story</button><button onClick={() => go("contact")}>Contact</button></div>
        <div><h4>Products</h4><button onClick={() => go("products")}>T-shirts</button><button onClick={() => go("products")}>Polo Shirts</button><button onClick={() => go("products")}>Hats & Caps</button><button onClick={() => go("admin")}>Admin prototype</button></div>
      </div>
      <div className="shell footer-bottom"><span>© 2025 C-TEES. All rights reserved.</span><span>Made for ideas worth wearing.</span></div>
    </footer>
  );
}

function SectionHeading({ eyebrow, title, copy }: { eyebrow?: string; title: string; copy?: React.ReactNode }) {
  return <div className="section-heading">{eyebrow && <span>{eyebrow}</span>}<h2>{title}</h2>{copy && <p>{copy}</p>}</div>;
}

function Home({ go }: { go: (page: Page, category?: string) => void }) {
  const galleryRef = useRef<HTMLDivElement>(null);
  const reviewsRef = useRef<HTMLDivElement>(null);
  const categories = [
    ["T-shirts", "From everyday classics to premium oversized fits.", "/assets/tshirt.jpg"],
    ["Polo Shirts", "Smart, comfortable apparel for teams and brands.", "/assets/polo.jpg"],
    ["Hats & Caps", "Finish the look with a cap made uniquely yours.", "/assets/cap.jpg"],
  ];
  const recentWork = [
    [eventShirtsImage, "Event T-shirts"],
    [staffUniformImage, "Staff Uniform"],
    [embroideredCapsImage, "Embroidered Caps"],
    ["/assets/apparel-hero.png", "Brand merchandise"],
    ["/assets/tshirt.jpg", "Community apparel"],
    ["/assets/polo.jpg", "Staff uniforms"],
  ];
  const slideGallery = (direction: number) => galleryRef.current?.scrollBy({ left: direction * 390, behavior: "smooth" });
  const slideReviews = (direction: number) => reviewsRef.current?.scrollBy({ left: direction * 380, behavior: "smooth" });
  return (
    <>
      <main>
        <section className="hero">
          <div className="shell hero-grid grid static" style={{ flexDirection: "row", position: "static" }}>
            <div className="hero-copy justify-center items-center pb-[0px] pt-[0px] w-fit ml-[16px] mr-[16px]" style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", marginInline: "auto" }}>
              <h1 style={{ lineHeight: 1.14, marginLeft: "16px", marginRight: "16px" }}>Custom Printing Made Simple. <span style={{ color: "#F28C28" }}>Your Design</span>, Your Identity</h1>
              <p>Bring your ideas to life with quality t-shirts and custom printing.</p>
              <div className="actions"><Button onClick={() => go("products")}>Start Your Order <span className="hero-cta-icon" style={{ background: "transparent", color: "#000000" }}><Icon name="arrow" /></span></Button></div>
              <div className="hero-proof" style={{ rowGap: "18px", columnGap: "44px", gap: "18px 44px" }}><div><b>Quality first</b><span>Premium apparel</span></div><div><b>Clear pricing</b><span>No hidden costs</span></div><div><b>Made for you</b><span>Flexible quantities</span></div></div>
            </div>
            <div className="hero-image"><img src="/assets/apparel-hero.png" alt="Custom navy T-shirt, cream polo and orange cap" /><div className="image-note"><span>Built to stand out</span><b>Apparel that tells your story.</b></div></div>
          </div>
        </section>

        <section className="section shell">
          <SectionHeading eyebrow="OUR COLLECTION" title="Explore Our Range of Products and Make It Yours" copy="What would you like to customize?" />
          <div className="category-grid">
            {categories.map(([name, , image]) => <article className="category-card" key={name}><button className="category-image-link" onClick={() => go("products", name)} aria-label={`View ${name}`}><img src={image} alt={name} /></button><div><h3>{name}</h3><button onClick={() => go("products", name)}>Explore {name} <Icon name="arrow" /></button></div></article>)}
          </div>
        </section>

        <section className="section beige">
          <div className="shell">
            <SectionHeading eyebrow="HOW IT WORKS" title="Customising Your Apparel Is Easy" />
            <div className="steps-grid">
              {[
                ["01", "Select Your Apparel", "Choose your preferred product, colour, size and quantity."],
                ["02", "Add Your Design", "Upload your artwork or ask our design team to assist you."],
                ["03", "Submit Your Order", "Review your selections, see your estimate and submit online."],
              ].map(([n, title, copy]) => <article className="step-card" key={n}><span>{n}</span><h3>{title}</h3><p>{copy}</p></article>)}
            </div>
            <div className="how-cta items-center justify-start"><Button onClick={() => go("products")}>Start Your Order <Icon name="arrow" /></Button></div>
          </div>
        </section>

        <section className="gallery-section">
          <div className="shell"><div className="gallery-heading"><SectionHeading eyebrow="RECENT WORK" title="View Our Gallery" copy="A showcase of our latest projects for businesses, brands, events, organisations and individuals." /></div>
            <div className="gallery-carousel-wrap">
              <button className="gallery-edge gallery-edge-left" onClick={() => slideGallery(-1)} aria-label="View previous work"><Icon name="arrow" /></button>
              <div className="gallery-carousel" ref={galleryRef}>{recentWork.map(([image, label], index) => <figure key={`${label}-${index}`}><img src={image} alt={label} /><figcaption><span>0{index + 1}</span><b>{label}</b></figcaption></figure>)}</div>
              <button className="gallery-edge gallery-edge-right" onClick={() => slideGallery(1)} aria-label="View more work"><Icon name="arrow" /></button>
            </div>
          </div>
        </section>

        <section className="section reviews-section">
          <div className="shell">
            <div className="reviews-heading">
              <SectionHeading eyebrow="CUSTOMER REVIEWS" title="Trusted by Many" copy="Real feedback from customers who trusted us to bring their printing ideas to life." />
              <div className="rating-summary"><strong>4.9</strong><div><div className="stars">{Array.from({ length: 5 }).map((_, i) => <Icon name="star" key={i} />)}</div><span>Based on 120+ completed orders</span></div></div>
            </div>
            <div className="reviews-carousel-wrap">
              <button className="review-edge review-edge-left" onClick={() => slideReviews(-1)} aria-label="View previous reviews"><Icon name="arrow" /></button>
              <div className="reviews-grid" ref={reviewsRef}>
                {[
                  ["The polos looked premium and the embroidery was incredibly neat. Our whole team loved them.", "Amaka Eze", "Operations Lead, North & Oak"],
                  ["The ordering process was clear from the start. I knew the price, approved my proof and received everything on time.", "Tobi Akinola", "Event Organiser"],
                  ["They helped refine our idea and made shirts the students are genuinely excited to wear. Excellent service.", "Mrs. Adeyemi", "School Administrator"],
                  ["Our event shirts were vibrant, comfortable and delivered exactly as promised. The pricing was refreshingly transparent.", "Femi Balogun", "Community Director"],
                  ["From the first mock-up to the final caps, the team was responsive and attentive to every detail.", "Ngozi Obi", "Brand Manager"],
                  ["We needed a mixed order for volunteers and staff. Everything was organised, labelled and easy to distribute.", "David Okoro", "Programme Coordinator"],
                ].map(([quote, name, role]) => <article className="review-card" key={name}><div className="stars">{Array.from({ length: 5 }).map((_, i) => <Icon name="star" key={i} />)}</div><blockquote>“{quote}”</blockquote><div className="review-author"><span>{name.split(" ").map((part) => part[0]).join("")}</span><div><b>{name}</b><small>{role}</small></div></div></article>)}
              </div>
              <button className="review-edge review-edge-right" onClick={() => slideReviews(1)} aria-label="View more reviews"><Icon name="arrow" /></button>
            </div>
          </div>
        </section>

        <section className="home-contact">
          <div className="shell home-contact-grid">
            <div><span className="eyebrow">CONTACT US</span><h2>Let's Make Your Next Print Happen.</h2><p>Talk to our team about products, print methods, quantities or design support. We’ll help you find the right way forward.</p><Button variant="secondary" onClick={() => go("contact")}>Send Us a Message <Icon name="arrow" /></Button></div>
            <div className="contact-options">
              <a href="tel:+2348000000000"><span>CALL US</span><b>+234 800 000 0000</b><small>Mon–Fri, 9:00 am – 6:00 pm</small></a>
              <a href="mailto:hello@c-tees.ng"><span>EMAIL US</span><b>hello@c-tees.ng</b><small>Replies within one business day</small></a>
              <a href="https://wa.me/2348000000000"><span>WHATSAPP</span><b>Chat with our team</b><small>Quick questions and order support</small></a>
              <div className="socials"><span>IG</span><span>FB</span><span>WA</span></div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function ProductCard({ product, customise }: { product: Product; customise: (p: Product) => void }) {
  return <article className="product-card"><div className="product-image"><img src={product.image} alt={product.name} /><span>{product.category}</span></div><div className="product-info"><h3>{product.name}</h3><p>{product.description}</p><div><span>From <b>{money(product.price)}</b></span><Button onClick={() => customise(product)}>Customise</Button></div></div></article>;
}

function newItem(product: Product): OrderItem {
  return {
    uid: `${Date.now()}-${Math.random()}`,
    product,
    color: product.colors[0].name,
    sizes: Object.fromEntries(product.sizes.map((s, i) => [s, i === 0 ? 1 : 0])),
    variants: [{ color: product.colors[0].name, sizes: Object.fromEntries(product.sizes.map((s, i) => [s, i === 0 ? 1 : 0])) }],
    positions: ["Front"],
    designType: "upload",
    files: [],
    designNotes: "",
  };
}

function QuantityRow({ size, value, change }: { size: string; value: number; change: (n: number) => void }) {
  return <div className="qty-row"><b>{size}</b><div><button onClick={() => change(Math.max(0, value - 1))}>−</button><span>{value}</span><button onClick={() => change(value + 1)}>+</button></div></div>;
}

function SummaryPanel({ items, active, remove }: { items: OrderItem[]; active: OrderItem; remove: (uid: string) => void }) {
  const all = [...items.filter((x) => x.uid !== active.uid), active];
  const total = all.reduce((sum, x) => sum + itemPricing(x).total, 0);
  return <aside className="summary-panel"><span className="eyebrow">LIVE ESTIMATE</span><h3>Your Order</h3>{all.map((item) => {
    const price = itemPricing(item);
    return <div className="summary-item" key={item.uid}><img src={item.product.image} alt="" /><div><b>{item.product.name}</b><span>{price.qty} {price.qty === 1 ? "piece" : "pieces"} · {colourSummary(item)}</span><strong>{money(price.total)}</strong></div>{all.length > 1 && <button onClick={() => remove(item.uid)} aria-label="Remove product"><Icon name="trash" /></button>}</div>;
  })}<div className="price-lines"><div><span>Apparel</span><b>{money(all.reduce((s, x) => s + itemPricing(x).product, 0))}</b></div><div><span>Printing</span><b>{money(all.reduce((s, x) => s + itemPricing(x).printing, 0))}</b></div><div><span>Design fees</span><b>{money(all.reduce((s, x) => s + itemPricing(x).design, 0))}</b></div><div className="discount"><span>Quantity savings</span><b>−{money(all.reduce((s, x) => s + itemPricing(x).discount, 0))}</b></div></div><div className="grand-total"><span>Estimated total</span><b>{money(total)}</b><small>Final price confirmed after artwork review.</small></div></aside>;
}

function Configurator({ initial, saved, setSaved, exit }: { initial: Product; saved: OrderItem[]; setSaved: (x: OrderItem[]) => void; exit: () => void }) {
  const existing = saved.find((x) => x.product.id === initial.id);
  const [item, setItem] = useState<OrderItem>(existing || newItem(initial));
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState<{ ref: string; total: number } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [customer, setCustomer] = useState({ name: "", phone: "", email: "", organisation: "", location: "", instructions: "" });
  const steps = ["Specifications", "Design", "Summary", "Your details"];
  const currentItems = [...saved.filter((x) => x.uid !== item.uid), item];
  const orderTotal = currentItems.reduce((s, x) => s + itemPricing(x).total, 0);
  const update = (patch: Partial<OrderItem>) => setItem((old) => ({ ...old, ...patch }));
  const variants = itemVariants(item);
  const toggleColour = (color: string) => {
    const selected = variants.some((variant) => variant.color === color);
    const nextVariants = selected
      ? variants.length === 1 ? variants : variants.filter((variant) => variant.color !== color)
      : [...variants, { color, sizes: Object.fromEntries(item.product.sizes.map((size) => [size, 0])) }];
    update({ variants: nextVariants, color: nextVariants[0].color, sizes: nextVariants[0].sizes });
  };
  const updateVariantQuantity = (color: string, size: string, quantity: number) => {
    const nextVariants = variants.map((variant) => variant.color === color ? { ...variant, sizes: { ...variant.sizes, [size]: quantity } } : variant);
    update({ variants: nextVariants, color: nextVariants[0].color, sizes: nextVariants[0].sizes });
  };
  const next = () => {
    if (step === 0 && totalQty(item) < 1) return setErrors(["Add at least one item to continue."]);
    if (step === 1 && item.positions.length < 1) return setErrors(["Select at least one print position."]);
    setErrors([]);
    if (step === 1) setSaved(currentItems);
    if (step < 3) setStep(step + 1);
  };
  const saveAndShop = () => { setSaved(currentItems); exit(); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors = [];
    if (!customer.name.trim()) nextErrors.push("Full name is required.");
    if (!customer.phone.trim()) nextErrors.push("Phone number is required.");
    if (!/^\S+@\S+\.\S+$/.test(customer.email)) nextErrors.push("Enter a valid email address.");
    if (!customer.location.trim()) nextErrors.push("Delivery location is required.");
    if (nextErrors.length) return setErrors(nextErrors);
    const ref = `CT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const record = { reference: ref, customer, items: currentItems, total: orderTotal, date: new Date().toISOString(), status: "New" };
    const old = JSON.parse(localStorage.getItem("c-tees-orders") || "[]");
    localStorage.setItem("c-tees-orders", JSON.stringify([record, ...old]));
    setSaved([]);
    setSubmitted({ ref, total: orderTotal });
  };
  if (submitted) return <div className="success-screen shell"><div className="success-check"><Icon name="check" /></div><span>ORDER RECEIVED</span><h1>Thank you, {customer.name.split(" ")[0]}.</h1><p>Your order has been submitted for review. Our team will contact you to confirm artwork, production timing and final pricing.</p><div><span>Order reference<b>{submitted.ref}</b></span><span>Estimated total<b>{money(submitted.total)}</b></span></div><Button onClick={exit}>Continue Shopping</Button></div>;
  return <main className="config-page">
    <div className="shell config-top"><button onClick={saveAndShop}>← Back to products</button><span>Customising <b>{item.product.name}</b></span></div>
    <div className="shell progress">{steps.map((x, i) => <button className={i === step ? "active" : i < step ? "done" : ""} onClick={() => i < step && setStep(i)} key={x}><span>{i < step ? "✓" : i + 1}</span><b>{x}</b></button>)}</div>
    <div className="shell config-layout">
      <section className="config-card">
        {step === 0 && <><div className="config-title"><span>STEP 1 OF 4</span><h2>Product Specifications</h2><p>Choose your colour and tell us how many of each size you need.</p></div>
          <div className="selected-product"><img src={item.product.image} alt="" /><div><span>{item.product.category}</span><h3>{item.product.name}</h3><p>{money(item.product.price)} per piece</p></div></div>
          <fieldset><legend>Product colours <small>{variants.length} selected</small></legend><div className="swatches">{item.product.colors.map((c) => <button className={variants.some((variant) => variant.color === c.name) ? "selected" : ""} onClick={() => toggleColour(c.name)} key={c.name}><i style={{ background: c.hex }} />{c.name}</button>)}</div><p className="selection-help">Select every colour you need, then set its size quantities below.</p></fieldset>
          <fieldset><legend>Size & quantity by colour <small>{totalQty(item)} total pieces</small></legend><div className="colour-quantity-groups">{variants.map((variant) => { const colour = item.product.colors.find((option) => option.name === variant.color); const variantTotal = Object.values(variant.sizes).reduce((sum, quantity) => sum + quantity, 0); return <section className="colour-quantity-group" key={variant.color}><div className="colour-group-title"><div><i style={{ background: colour?.hex }} /><b>{variant.color}</b></div><span>{variantTotal} {variantTotal === 1 ? "piece" : "pieces"}</span></div><div className="quantity-grid">{item.product.sizes.map((size) => <QuantityRow key={size} size={size} value={variant.sizes[size] || 0} change={(quantity) => updateVariantQuantity(variant.color, size, quantity)} />)}</div></section>; })}</div></fieldset>
        </>}
        {step === 1 && <><div className="config-title"><span>STEP 2 OF 4</span><h2>Design Options</h2><p>Choose your print positions, then upload artwork or request design assistance.</p></div>
          <fieldset><legend>Print positions <small>Select all that apply</small></legend><p className="position-charge-note">Each selected print position adds {money(printingRate())} per piece.</p><div className="position-grid">{["Front", "Back", "Left Chest", "Left Sleeve", "Right Sleeve"].map((p) => <button className={item.positions.includes(p) ? "selected" : ""} onClick={() => update({ positions: item.positions.includes(p) ? item.positions.filter((x) => x !== p) : [...item.positions, p] })} key={p}><span>{item.positions.includes(p) && "✓"}</span>{p}</button>)}</div></fieldset>
          <div className="design-options"><button className={item.designType === "upload" ? "selected" : ""} onClick={() => update({ designType: "upload" })}><span className="radio" /><b>I have my design</b><small>Upload ready artwork for production.</small></button><button className={item.designType === "assist" ? "selected" : ""} onClick={() => update({ designType: "assist" })}><span className="radio" /><b>I need design assistance</b><small>Work with our designer. From ₦5,000.</small></button></div>
          <label className="upload-zone"><Icon name="upload" /><b>{item.designType === "upload" ? "Drop your artwork here, or browse" : "Upload reference images (optional)"}</b><span>PNG, JPG, JPEG, PDF or SVG</span><input type="file" multiple accept=".png,.jpg,.jpeg,.pdf,.svg" onChange={(e) => update({ files: [...item.files, ...Array.from(e.target.files || []).map((f) => f.name)] })} /></label>
          {item.files.length > 0 && <div className="file-list">{item.files.map((f) => <div key={f}><span>{f}</span><button onClick={() => update({ files: item.files.filter((x) => x !== f) })}>Remove</button></div>)}</div>}
          <label className="field"><span>{item.designType === "assist" ? "Describe your design requirements" : "Design instructions (optional)"}</span><textarea value={item.designNotes} onChange={(e) => update({ designNotes: e.target.value })} placeholder="Tell us about colours, placement, text or any important details…" /></label>
          {item.designType === "assist" && <p className="notice">A digital proof will be shared for your approval before production begins.</p>}
        </>}
        {step === 2 && <><div className="config-title"><span>STEP 3 OF 4</span><h2>Review Your Order</h2><p>Check your selections and estimated pricing before adding your details.</p></div>
          {currentItems.map((x, index) => { const price = itemPricing(x); return <article className="review-item" key={x.uid}><img src={x.product.image} alt="" /><div className="review-body"><div><span>ITEM {index + 1}</span><h3>{x.product.name}</h3><button onClick={() => { setSaved(currentItems.filter((savedItem) => savedItem.uid !== x.uid)); setItem(x); setStep(0); }}>Edit item</button></div><dl><div><dt>Colours</dt><dd>{colourSummary(x)}</dd></div><div><dt>Size quantities</dt><dd>{quantitySummary(x)}</dd></div><div><dt>Print positions</dt><dd>{x.positions.join(", ")}</dd></div><div><dt>Design</dt><dd>{x.designType === "assist" ? "Design assistance" : x.files.length ? x.files.join(", ") : "Artwork to follow"}</dd></div></dl><div className="line-total"><span>{price.qty} × {money(x.product.price)} + printing</span><b>{money(price.total)}</b></div></div></article>; })}
          <button className="add-product" onClick={saveAndShop}><Icon name="plus" /> Add another product</button>
        </>}
        {step === 3 && <form onSubmit={submit}><div className="config-title"><span>STEP 4 OF 4</span><h2>Your Details</h2><p>Where should we send your proof and order updates?</p></div>
          <div className="form-grid">{[
            ["name", "Full Name", "e.g. Ada Okafor", true],
            ["phone", "Phone Number (Whatsapp)", "+234 800 000 0000", true],
            ["email", "Email Address", "ada@example.com", true],
            ["organisation", "Organisation (Optional)", "Company or group name", false],
            ["location", "Delivery Location", "Area, city and state", true],
          ].map(([key, label, placeholder, required]) => <label className={`field ${key === "location" ? "full" : ""}`} key={key as string}><span>{label}{required && " *"}</span><input value={customer[key as keyof typeof customer]} onChange={(e) => setCustomer({ ...customer, [key as string]: e.target.value })} placeholder={placeholder as string} /></label>)}
          <label className="field full"><span>Additional Instructions</span><textarea value={customer.instructions} onChange={(e) => setCustomer({ ...customer, instructions: e.target.value })} placeholder="Anything else we should know?" /></label></div>
          <div className="final-review"><b>Ready to submit</b><span>{currentItems.length} product {currentItems.length === 1 ? "type" : "types"} · {currentItems.reduce((s, x) => s + totalQty(x), 0)} total pieces</span><strong>{money(orderTotal)} estimated</strong></div>
          <div className="desktop-submit"><Button type="submit">Submit Order <Icon name="arrow" /></Button></div>
        </form>}
        {errors.length > 0 && <div className="errors">{errors.map((x) => <p key={x}>{x}</p>)}</div>}
        {step < 3 && <div className="config-actions">{step > 0 ? <Button variant="secondary" onClick={() => setStep(step - 1)}>Back</Button> : <span />}<Button onClick={next}>Continue <Icon name="arrow" /></Button></div>}
      </section>
      <SummaryPanel items={saved} active={item} remove={(uid) => { if (uid === item.uid) { setSaved(saved.filter((x) => x.uid !== uid)); exit(); } else setSaved(saved.filter((x) => x.uid !== uid)); }} />
    </div>
    <div className="mobile-total"><div><span>Estimated total</span><b>{money(orderTotal)}</b></div>{step === 3 ? <Button type="submit" onClick={() => document.querySelector<HTMLFormElement>(".config-card form")?.requestSubmit()}>Submit Order</Button> : <Button onClick={next}>Continue</Button>}</div>
  </main>;
}

function Products({ saved, setSaved }: { saved: OrderItem[]; setSaved: (items: OrderItem[]) => void }) {
  const requestedCategory = new URLSearchParams(window.location.search).get("category");
  const requestedEdit = new URLSearchParams(window.location.search).get("edit");
  const [filter, setFilter] = useState(requestedCategory && ["T-shirts", "Polo Shirts", "Hats & Caps"].includes(requestedCategory) ? requestedCategory : "All Products");
  const [selected, setSelected] = useState<Product | null>(products.find((product) => product.id === requestedEdit) || null);
  const filtered = filter === "All Products" ? products : products.filter((p) => p.category === filter);
  if (selected) return <Configurator initial={selected} saved={saved} setSaved={setSaved} exit={() => setSelected(null)} />;
  return <main><section className="page-hero compact products-hero"><div className="shell"><span className="eyebrow">OUR PRODUCTS</span><h1>Find What You Need</h1><p>Select a product to begin. You can combine T-shirts, polos and caps in one order.</p>{saved.length > 0 && <button className="saved-order" onClick={() => setSelected(saved[0].product)}>{saved.length} item {saved.length === 1 ? "type" : "types"} in your order · Continue <Icon name="arrow" /></button>}</div></section>
    <section className="section shell catalogue"><div className="filter-bar">{["All Products", "T-shirts", "Polo Shirts", "Hats & Caps"].map((x) => <button className={filter === x ? "active" : ""} onClick={() => setFilter(x)} key={x}>{x}</button>)}</div><div className="product-grid">{filtered.map((p) => <ProductCard product={p} customise={(x) => setSelected(x)} key={p.id} />)}</div><section className="pricing-note"><div><span>ORDER MORE, SAVE MORE</span><h2>Simple quantity discounts</h2></div><div><b>1–9</b><span>Standard pricing</span></div><div><b>10–49</b><span>Save 5%</span></div><div><b>50+</b><span>Save 10%{" "}</span></div></section></section>
  </main>;
}

function Cart({ items, setItems, go }: { items: OrderItem[]; setItems: (items: OrderItem[]) => void; go: (page: Page, category?: string, editId?: string) => void }) {
  const apparel = items.reduce((sum, item) => sum + itemPricing(item).product, 0);
  const printing = items.reduce((sum, item) => sum + itemPricing(item).printing, 0);
  const design = items.reduce((sum, item) => sum + itemPricing(item).design, 0);
  const discount = items.reduce((sum, item) => sum + itemPricing(item).discount, 0);
  const total = items.reduce((sum, item) => sum + itemPricing(item).total, 0);
  return <main className="cart-page">
    <section className="page-hero compact"><div className="shell"><span className="eyebrow">YOUR ORDER</span><h1>Cart & Order Summary</h1><p>Review your configured products and estimated pricing before completing your order.</p></div></section>
    <section className="section shell cart-layout">
      <div className="cart-items">
        <div className="cart-title"><div><h2>Your products</h2><p>{items.length} configured {items.length === 1 ? "product" : "products"}</p></div>{items.length > 0 && <button onClick={() => go("products")}>+ Add another product</button>}</div>
        {items.length === 0 ? <div className="cart-empty"><div><Icon name="cart" /></div><h2>Your cart is empty</h2><p>Customise a product and reach the order summary to add it here.</p><Button onClick={() => go("products")}>Explore Products</Button></div> : items.map((item) => {
          const price = itemPricing(item);
          return <article className="cart-item" key={item.uid}><img src={item.product.image} alt={item.product.name} /><div className="cart-item-main"><span>{item.product.category}</span><h3>{item.product.name}</h3><div className="cart-specs"><p><b>Colours</b>{colourSummary(item)}</p><p><b>Quantity</b>{price.qty} pieces</p><p><b>Size distribution</b>{quantitySummary(item)}</p><p><b>Print positions</b>{item.positions.join(", ")}</p></div><div className="cart-item-actions"><button onClick={() => go("products", undefined, item.product.id)}>Edit configuration</button><button onClick={() => setItems(items.filter((savedItem) => savedItem.uid !== item.uid))}><Icon name="trash" /> Remove</button></div></div><strong>{money(price.total)}</strong></article>;
        })}
      </div>
      {items.length > 0 && <aside className="cart-totals"><span className="eyebrow">ESTIMATED TOTAL</span><h2>Order Summary</h2><div className="price-lines"><div><span>Apparel</span><b>{money(apparel)}</b></div><div><span>Printing</span><b>{money(printing)}</b></div><div><span>Design fees</span><b>{money(design)}</b></div><div className="discount"><span>Quantity savings</span><b>−{money(discount)}</b></div></div><div className="cart-grand-total"><span>Estimated total</span><b>{money(total)}</b><small>Final pricing is confirmed after artwork review.</small></div><Button onClick={() => go("products", undefined, items[0].product.id)}>Continue to Checkout <Icon name="arrow" /></Button><button className="continue-shopping" onClick={() => go("products")}>Continue shopping</button></aside>}
    </section>
  </main>;
}

function About({ go }: { go: (p: Page) => void }) {
  return <main><section className="page-hero about-hero about-hero-image pb-[32px] pt-[32px]" style={{ height: "267px", minHeight: "267px", paddingLeft: 0, paddingRight: 0 }}><div className="shell about-hero-grid about-hero-copy-only"><div><span className="eyebrow">ABOUT OUR WORK</span><h1>We Make Ideas Worth Wearing.</h1><p>C-Tees help you turn identity into quality custom apparel.</p></div></div></section>
    <section className="section shell about-content-grid"><article><span className="eyebrow text-[rgb(20,_43,_73)]" style={{ color: "rgb(167, 90, 21)" }}>WHO WE ARE &amp; WHAT WE DO</span><p>We are a custom apparel design and printing company serving individuals, businesses and organisations. We specialise in personalised T-shirts, polo shirts, caps and other apparel for branding, events, uniforms and personal use.</p><span className="eyebrow" style={{ display: "block", marginTop: "28px", color: "var(--navy)" }}>OUR APPROACH</span><p>Customers can submit their own designs or request design assistance, select their preferred product specifications and customise their orders through a straightforward process built around clear product information, transparent pricing and convenience.</p></article><article><span className="eyebrow text-[var(--navy)]" style={{ color: "rgb(167, 90, 21)" }}>WHO WE SERVE</span><p>Our services cater to individuals, businesses, schools, churches, clubs, NGOs and event organisers. Whether you need a few personalised pieces or apparel for a larger group, we offer flexible ordering options to accommodate different needs.</p></article></section>
    <section className="shell final-cta"><div><span>LET’S MAKE SOMETHING</span><h2>Your next idea starts here.</h2><p>Explore our apparel and get an instant estimate.</p></div><Button onClick={() => go("products")}>Explore Products <Icon name="arrow" /></Button></section>
  </main>;
}

function Contact() {
  const [sent, setSent] = useState(false);
  return <main><section className="page-hero compact contact-hero-image" style={{ height: "267px", minHeight: "267px", paddingLeft: 0, paddingRight: 0 }}><div className="shell"><span className="eyebrow">GET IN TOUCH</span><h1>Let’s Talk About Your Idea.</h1><p>Questions about a product, print method or upcoming order? We are here to help.</p></div></section>
    <section className="section shell contact-grid"><div className="contact-details"><h2>We’d love to hear from you.</h2><p>Send a message and our team will respond within one business day.</p>{[["Phone", "+234 800 000 0000"], ["Email", "hello@c-tees.ng"], ["Studio", "Delta, Nigeria"], ["Hours", "Mon–Fri, 9:00–17:00"]].map(([a, b]) => <div key={a}><span>{a}</span><b>{b}</b></div>)}<a className="whatsapp" href="https://wa.me/2348000000000">Chat with us on WhatsApp <Icon name="arrow" /></a></div>
      <form className="contact-form" onSubmit={(e) => { e.preventDefault(); setSent(true); }}><h3>Send us a message</h3><div className="form-grid">{["Full Name", "Email Address", "Phone Number", "Subject"].map((x) => <label className="field" key={x}><span>{x}</span><input required placeholder={x === "Subject" ? "How can we help?" : ""} /></label>)}<label className="field full"><span>Message</span><textarea required placeholder="Tell us a little about what you need…" /></label></div>{sent ? <p className="sent"><Icon name="check" /> Thanks—your message has been received.</p> : <Button type="submit">Send Message <Icon name="arrow" /></Button>}</form></section>
  </main>;
}

type StoredOrder = { reference: string; customer: { name: string; email: string; phone: string; location: string }; items: OrderItem[]; total: number; date: string; status: string };
function Admin() {
  const [orders, setOrders] = useState<StoredOrder[]>(() => JSON.parse(localStorage.getItem("c-tees-orders") || "[]"));
  const [view, setView] = useState<StoredOrder | null>(null);
  const [tab, setTab] = useState<"orders" | "products">("orders");
  const updateStatus = (ref: string, status: string) => {
    const next = orders.map((o) => o.reference === ref ? { ...o, status } : o);
    setOrders(next); localStorage.setItem("c-tees-orders", JSON.stringify(next));
    setView(next.find((o) => o.reference === ref) || null);
  };
  const counts = ["New", "Under review", "Confirmed", "Completed"].map((x) => [x, orders.filter((o) => o.status === x).length]);
  return <main className="admin-page"><div className="shell admin-head"><div><span className="eyebrow">ADMIN PROTOTYPE</span><h1>Good morning.</h1><p>Here is what is happening with C-Tees orders.</p></div><div className="admin-avatar">AD</div></div>
    <div className="shell admin-tabs"><button className={tab === "orders" ? "active" : ""} onClick={() => setTab("orders")}>Order management</button><button className={tab === "products" ? "active" : ""} onClick={() => setTab("products")}>Product management</button></div>
    {tab === "orders" ? <div className="shell"><div className="stat-grid"><div><span>Total orders</span><b>{orders.length}</b><small>All time</small></div>{counts.map(([x, n]) => <div key={x}><span>{x}</span><b>{n}</b><small>Current</small></div>)}</div>
      <section className="admin-card"><div className="admin-card-title"><div><h2>Recent orders</h2><p>Review and manage incoming custom orders.</p></div><button>Export list</button></div>{orders.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Customer</th><th>Date</th><th>Products</th><th>Estimated total</th><th>Status</th><th /></tr></thead><tbody>{orders.map((o) => <tr key={o.reference}><td><b>{o.reference}</b></td><td>{o.customer.name}</td><td>{new Date(o.date).toLocaleDateString("en-NG")}</td><td>{o.items.length}</td><td><b>{money(o.total)}</b></td><td><span className={`status ${o.status.toLowerCase().replace(" ", "-")}`}>{o.status}</span></td><td><button className="view-btn" onClick={() => setView(o)}>View details</button></td></tr>)}</tbody></table></div> : <div className="empty-state"><b>No orders yet</b><p>Submitted prototype orders will appear here automatically.</p></div>}</section>
    </div> : <div className="shell"><section className="admin-card"><div className="admin-card-title"><div><h2>Products</h2><p>Manage catalogue availability and base pricing.</p></div><Button>Add product</Button></div><div className="admin-products">{products.map((p) => <div key={p.id}><img src={p.image} alt="" /><div><b>{p.name}</b><span>{p.category} · {p.colors.length} colours</span></div><strong>{money(p.price)}</strong><span className="status confirmed">Active</span><button className="view-btn">Edit</button></div>)}</div></section><section className="admin-card settings-grid">{["Print position charges", "Design assistance fee", "Quantity discounts", "Available colours & sizes"].map((x) => <button key={x}><b>{x}</b><span>Configure catalogue settings →</span></button>)}</section></div>}
    {view && <div className="modal-backdrop" onClick={() => setView(null)}><div className="order-modal" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setView(null)}><Icon name="close" /></button><span className="eyebrow">ORDER DETAILS</span><h2>{view.reference}</h2><div className="modal-customer"><div><span>Customer</span><b>{view.customer.name}</b><small>{view.customer.email}<br />{view.customer.phone}</small></div><div><span>Delivery</span><b>{view.customer.location}</b></div></div>{view.items.map((x) => <div className="modal-item" key={x.uid}><img src={x.product.image} alt="" /><div><h3>{x.product.name}</h3><p>{colourSummary(x)} · {totalQty(x)} pieces<br />{quantitySummary(x)}<br />{x.positions.join(", ")}</p>{x.files.length > 0 && <button>Download {x.files[0]}</button>}</div><b>{money(itemPricing(x).total)}</b></div>)}<div className="modal-total"><span>Estimated total</span><b>{money(view.total)}</b></div><label className="field"><span>Order status</span><select value={view.status} onChange={(e) => updateStatus(view.reference, e.target.value)}>{["New", "Under review", "Confirmed", "Completed"].map((x) => <option key={x}>{x}</option>)}</select></label></div></div>}
  </main>;
}

export default function App() {
  const routeToPage = () => {
    const route = window.location.pathname.slice(1) as Page;
    return ["products", "about", "contact", "cart", "admin"].includes(route) ? route : "home";
  };
  const [page, setPage] = useState<Page>(routeToPage);
  const [cart, setCart] = useState<OrderItem[]>(() => JSON.parse(localStorage.getItem("c-tees-cart") || "[]"));
  useEffect(() => {
    const pop = () => setPage(routeToPage());
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => localStorage.setItem("c-tees-cart", JSON.stringify(cart)), [cart]);
  const go = (next: Page, category?: string, editId?: string) => {
    const path = next === "home" ? "/" : `/${next}`;
    const query = next === "products" && editId ? `?edit=${encodeURIComponent(editId)}` : next === "products" && category ? `?category=${encodeURIComponent(category)}` : "";
    window.history.pushState({}, "", `${path}${query}`);
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const content = useMemo(() => page === "home" ? <Home go={go} /> : page === "products" ? <Products saved={cart} setSaved={setCart} /> : page === "about" ? <About go={go} /> : page === "contact" ? <Contact /> : page === "cart" ? <Cart items={cart} setItems={setCart} go={go} /> : <Admin />, [page, cart]);
  return <><Header page={page} go={go} cartCount={cart.length} />{content}<Footer go={go} /></>;
}
