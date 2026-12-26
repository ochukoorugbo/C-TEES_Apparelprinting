# C-TEES

SvelteKit 3 + Svelte 5 + Tailwind CSS v4 storefront for custom-printed apparel.

## Development Server

Copy `.env.example` to `.env` and fill in the Supabase keys, then `pnpm install` and `pnpm dev`. Requires Node 22+ and pnpm 10. Setup steps are in `README.md`.

## Project Structure

- `src/app.html` - HTML shell (title, meta tags, pre-paint theme script)
- `src/app.css` - Global CSS and Tailwind CSS v4 import, loaded by `src/routes/+layout.svelte`
- `src/routes/` - One folder per page: `/`, `/products`, `/about`, `/contact`, `/track`, `/cart`, `/admin`
- `src/routes/+layout.ts` - `ssr = false`: pages render in the browser (cart and theme live in localStorage); server loads, actions and endpoints still run on the server
- `src/routes/api/uploads`, `src/routes/api/orders` - Artwork upload and order submission endpoints (`api/orders/pay` restarts payment)
- `src/routes/api/products` - The catalogue, fetched by the Products page after it opens so the page can show placeholders and a retry
- `src/routes/api/track` - Order lookup for Track Order (reference + email); `src/routes/payment/callback` and `src/routes/api/paystack/webhook` confirm Paystack payments (card and bank transfer)
- `src/routes/admin/` - Admin dashboard, sign-in (`login/`), profile (`profile/`, required once before the dashboard) and artwork downloads (`files/`)
- `src/hooks.server.ts` - Per-request Supabase client carrying the admin's auth cookies
- `src/env.ts` - Server-only environment variables (`$app/env/private`)
- `src/lib/server/` - Server-only code: Supabase client, products, categories, orders, payments (Paystack), admin checks, contact and order emails (Resend; order emails never fail an order)
- `src/lib/data.ts` - Shared types and pricing helpers, including the quantity discount tiers (used by both browser and server)
- `supabase/migrations/` - Database schema, storage bucket and starting catalogue
- `src/lib/cart.svelte.ts` - Shared cart state and unfinished drafts, persisted to localStorage. Items join the cart when the Design step is finished
- `src/lib/site.ts` - Shop contact details, hours and social links
- `src/lib/recent-orders.ts` - Orders placed in this browser (reference + email), for Track Order
- `src/lib/photo-colour.ts` - Picks a colour's dot from its photo (admin product form)
- `src/lib/nav.ts` - `go()` navigation helper and page detection
- `src/lib/toast.svelte.ts` - `notify()` shows a success message at the top of the page (the bottom on phones), with an Undo button if given one; `notifyLoading()` shows a spinner in the same place until then: use it for anything that saves, sends or uploads, and call `stopLoading()` if it fails (rendered by `Toast.svelte` in the root layout)
- `src/lib/orders-csv.ts` - Export orders from the admin as CSV
- `src/lib/components/` - Header, Footer, AdminHeader (replaces the shop header and footer under `/admin`), OrderCalendar (admin orders by delivery date) with OrderPanel, OrderDetails, ProductGrid and ProductForm (admin catalogue at `?tab=products`; `&edit=<id>` or `&add` opens the form as a page), CategoryManager (`?tab=products&categories`: add and delete categories and switch each one's print positions, saved on every tap), Dialog (large) and Modal (confirmations), Configurator (5-step order flow ending in payment), ProductGallery (swipeable photos on the Specifications and Design steps: the product's own, then each colour's), LiveMoney (an amount that counts to its new value) and smaller UI pieces
- `src/lib/assets/` - Images imported by components (hashed at build)
- `static/` - Files served as-is, e.g. `/assets/*.jpg`, `favicon.png`
- `netlify.toml` - Netlify build settings
- `vite.config.ts` - Vite config; SvelteKit options (adapter, paths) are passed to the `sveltekit(...)` plugin here. There is no `svelte.config.js` in SvelteKit 3.

## Conventions

- Import from `src/lib` with the `#lib/*` subpath import (declared in `package.json`), including the file extension for TS modules: `import { money } from '#lib/data.ts'`.
- Use Svelte 5 runes (`$state`, `$derived`, `$props`, `$effect`) and snippets, not legacy `export let` or stores.
- Supabase is only used on the server, with the secret key (bypasses RLS). Never import `#lib/server/*` or `$app/env/private` from browser code. Every admin load, action and endpoint must call `requireAdmin(event)` itself.
- The server re-prices orders from the database; never trust prices or product details sent by the browser.
- Deployed on Netlify (`@sveltejs/adapter-netlify`, settings in `netlify.toml`): server routes run as Netlify Functions, which accept at most ~6 MB per request. Large uploads (artwork) go from the browser straight to Supabase Storage with signed upload URLs; don't send big files through server routes. The Supabase variables must be set at build time and at run time.
- `pnpm check` runs svelte-check; `pnpm format` runs Prettier with the Svelte plugin.

## Styling

Tailwind CSS v4 through `@tailwindcss/vite`; no Tailwind or PostCSS config file. Most styling is plain CSS classes in `src/app.css`. Put global element styles inside `@layer base { ... }` so utility classes still win. Dark mode is `html[data-theme="dark"]`.

## Code quality

- Use double quotes for strings containing apostrophes, or escape them.
- Run `pnpm check` and `pnpm build` before handing work back.
