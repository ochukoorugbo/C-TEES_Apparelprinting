# C-TEES

Storefront for custom-printed T-shirts, polos and caps. SvelteKit 3 + Svelte 5, with Supabase (database, file storage, admin login) used only from the server.

## Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Create the database.** In the Supabase dashboard open **SQL Editor**, run each file in `supabase/migrations/` in order: paste its contents and click **Run**. `20261210000000_init.sql` creates the tables, a private `artwork` storage bucket and the starting product catalogue; `20261210120000_product_images.sql` creates the public `product-images` bucket for product photos; `20261222120000_payments_tracking_categories.sql` adds payments, order tracking and admin-managed categories; `20261225120000_category_print_positions.sql` lets each category have its own print positions.
3. **Add your keys.** Copy `.env.example` to `.env` and fill in the values from **Project Settings → API Keys**. The secret key gives full access to your data: keep it out of git and out of any browser code.
4. **Create an admin account.** In **Authentication → Users**, click **Add user** and create a user with an email and password. Then run `supabase/add-admin.sql` in the SQL Editor, using that email:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

   To have the dashboard greet you by name, set your name the same way:

   ```sql
   update auth.users
   set raw_user_meta_data = raw_user_meta_data || '{"full_name": "Your Name"}'
   where email = 'you@example.com';
   ```

5. **Run it.**

   ```sh
   pnpm install
   pnpm dev
   ```

   The admin dashboard is at `/admin`.

## Contact form emails

Messages from the Contact page are emailed with [Resend](https://resend.com). Add to `.env`:

- `RESEND_API_KEY`: from **resend.com → API Keys**.
- `CONTACT_TO_EMAIL`: the inbox that receives messages, e.g. `hello@c-tees.ng`.
- `CONTACT_FROM_EMAIL` (optional for now): the sender, e.g. `C-TEES <hello@c-tees.ng>`. Its domain must be verified in Resend (**Domains → Add domain**).

Each message sends two emails, both styled like the site (templates in `src/lib/server/email.ts`):

1. **To you**, with the visitor's details and message. Replying goes straight to the visitor.
2. **To the visitor**, confirming we got their message, with a copy of it. This one is only sent once `CONTACT_FROM_EMAIL` is set: until then messages to you come from Resend's test sender (`onboarding@resend.dev`), which can only deliver to the email address you signed up to Resend with.

The same settings send order emails: a new order goes to `CONTACT_TO_EMAIL`, and once `CONTACT_FROM_EMAIL` is set the customer gets a confirmation, a receipt when Paystack confirms their payment, and an email each time their order status changes (the Completed one includes the order details). Marking an order paid by hand in the admin doesn't send a receipt. A failed order email is logged and never blocks the order.

Each visitor can send 5 messages per 10 minutes. Without `RESEND_API_KEY` and `CONTACT_TO_EMAIL` the site still runs, but the contact form tells visitors to use email or WhatsApp instead.

## Production (Netlify)

The site is deployed on Netlify with `@sveltejs/adapter-netlify`: pages are static files and the server code (products, orders, uploads, admin, contact form) runs as Netlify Functions. Build settings are in `netlify.toml` (`pnpm build`, publishing `build/`), so the dashboard's build settings don't matter.

Every push to `main` triggers a new Netlify deploy. To rebuild without changing any code, for example after editing environment variables, use **Deploys → Trigger deploy** in Netlify.

Customer artwork (up to 15 MB) is uploaded by the browser straight to Supabase Storage using a one-time signed URL, because Netlify Functions accept at most about 6 MB per request. Product photos are cropped to well under 1 MB before upload, so they go through the server.

The contact form's limit of 5 messages per visitor per 10 minutes is counted per function instance, so on Netlify it is approximate; the hidden spam-trap field still applies to every message.

## Deployment checklist

For setting up the production Supabase project and server. Nothing carries over from a development project (orders, uploaded artwork, admin accounts), so the production project starts with just the starting catalogue.

### Supabase project

- [ ] **Data API settings** (when creating the project): Data API **on**, "Grant API access to new tables automatically" **off**, "Enable RLS on new tables automatically" **on**.
- [ ] **Run every migration, in order.** Either paste each file into the **SQL Editor** and click **Run**, or use the Supabase CLI (see below). Running a file twice does no harm.
  - [ ] `supabase/migrations/20261210000000_init.sql`: tables, `artwork` bucket, starting products
  - [ ] `supabase/migrations/20261210120000_product_images.sql`: `product-images` bucket for product photos
  - [ ] `supabase/migrations/20261222120000_payments_tracking_categories.sql`: categories table, payment and delivery columns, order status history (renames existing statuses: New → Order Received, Under review → Under Review, Confirmed → In Production). Unlike the others, run this one only once.
  - [ ] `supabase/migrations/20261225120000_category_print_positions.sql`: print positions for each category. Until it's run, every category offers the five standard positions; afterwards each starts with Front only, so add the rest under Products > Manage categories
- [ ] **Turn off public sign-ups:** **Authentication → Sign In / Providers →** untick **Allow new users to sign up**. The site has no sign-up page and only admins can sign in.
- [ ] **Create each admin:** **Authentication → Users → Add user** (email and password), then run `supabase/add-admin.sql` in the SQL Editor with their email:

  ```sql
  insert into public.admins (user_id)
  select id from auth.users where email = 'admin@example.com';
  ```

  Each admin is asked for their name and phone number the first time they sign in.

- [ ] **Copy the keys** from **Project Settings → API Keys** for the server variables below.

**Future migrations:** every new file in `supabase/migrations/` must also be run on production. With the CLI this is one command, which only runs files that haven't been applied yet:

```sh
supabase login
supabase link --project-ref <project-ref>
supabase db push
```

If some migrations were already run by hand in the SQL Editor, mark them as applied first so `db push` skips them, e.g. `supabase migration repair --status applied 20261210000000`.

### Netlify environment variables

| Variable                   | Value                                                                                                                               |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`             | Production project URL                                                                                                              |
| `SUPABASE_PUBLISHABLE_KEY` | Production publishable key                                                                                                          |
| `SUPABASE_SECRET_KEY`      | Production secret key (keep private)                                                                                                |
| `RESEND_API_KEY`           | Resend API key                                                                                                                      |
| `CONTACT_TO_EMAIL`         | Inbox that receives contact form messages                                                                                           |
| `CONTACT_FROM_EMAIL`       | Leave empty until the domain is verified in Resend; setting it turns on the visitor confirmation email                              |
| `PAYSTACK_SECRET_KEY`      | Paystack secret key (`sk_live_…`; `sk_test_…` while testing). Takes card and bank transfer payments; empty turns off online payment |

Set these in Netlify under **Site configuration → Environment variables**, with scopes covering both **Builds** and **Functions**: the build checks the Supabase variables are present, and the functions read them at run time. Redeploy after changing them (**Deploys → Trigger deploy**).

### Before launch

- [ ] Update the shop's phone, email, WhatsApp, studio and hours in `src/lib/site.ts` (still placeholders), and add the Instagram and Facebook links there (hidden until filled in).
- [ ] Remove `static/robots.txt` and the `robots` meta tag in `src/app.html` when the site should appear in search engines.
- [ ] Verify the sending domain in Resend (**Domains → Add domain**) and set `CONTACT_FROM_EMAIL`.
- [ ] Sign in at `/admin`, add a product with a photo, place a test order with artwork (once by card and once by bank transfer, with a Paystack test key), check it on **Track Order**, and send a test contact message.

### Paystack: going live

- [ ] Complete Paystack's business verification so the account can take live payments.
- [ ] Set the payout (settlement) bank account in Paystack and check the account name and number.
- [ ] Check that both **card** and **bank transfer** are enabled for live payments, and review the fees for each.
- [ ] Run the payments migration (`20261222120000_payments_tracking_categories.sql`) on the production database.
- [ ] Set `PAYSTACK_SECRET_KEY` in Netlify to the live key (`sk_live_…`) and redeploy. Never put it in `.env.example` or commit it.
- [ ] In **Settings → API Keys & Webhooks**, set the **live** webhook URL to `https://<your-site>/api/paystack/webhook`. Without it, a payment isn't recorded if the customer closes the tab before returning or their transfer arrives later.
- [ ] Place one small real order by card and one by bank transfer. Check that each shows **Paid** on **Track Order** and in `/admin`.
- [ ] Pay once by bank transfer and close the Paystack page before it confirms. The order should still turn **Paid**, which proves the webhook works.
- [ ] Refund the test payments in Paystack and cancel the test orders in `/admin`.

## Payments and order tracking

Checkout ends with a **Payment** step offering card and bank transfer, both through Paystack. If `PAYSTACK_SECRET_KEY` isn't set, orders go through without payment and the shop arranges it itself.

- **Card and bank transfer:** the customer is sent to Paystack's checkout (for a transfer, it shows the account number to pay into) and back to `/payment/callback`, which confirms the payment with Paystack and marks the order **Paid** when the full total was paid. The Paystack webhook does the same if the customer never comes back or the transfer arrives later. Unpaid orders can be paid later from **Track Order**.
- **Paid another way:** for payments made outside Paystack, mark the order **Paid** in the admin order details.

**Track Order** (`/track`) lists orders placed in that browser and looks up any other order by reference and email. Each status change made in the admin is dated and shown on the customer's timeline. Delivery is estimated when the order is placed: within 2 days for up to 10 pieces, at least 5 days for more. Change an order's delivery date on the calendar in the admin; the customer sees the new date on Track Order but isn't emailed about it.

## Managing products

Add and edit products in the admin dashboard under **Products**: name, category, price, description, sizes, colours, print methods, photo, and whether it shows in the catalogue. Untick **Show in the catalogue** to hide a product instead of deleting it; past orders keep their own copy of the product as it was. Every new colour needs its own photo, shown for that colour in the cart, order summary and orders; older colours without one use the main photo. Photos are uploaded to the `product-images` bucket. Add or delete categories in the **Categories** card on the same tab; a category can only be deleted once no product uses it, and the catalogue only shows filters for categories that have products. The starting products use images from `static/assets/` until you upload new ones.
