# C-TEES

Storefront for custom-printed T-shirts, polos and caps. SvelteKit 3 + Svelte 5, with Supabase (database, file storage, admin login) used only from the server.

## Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Create the database.** In the Supabase dashboard open **SQL Editor**, run each file in `supabase/migrations/` in order: paste its contents and click **Run**. `20261210000000_init.sql` creates the tables, a private `artwork` storage bucket and the starting product catalogue; `20261210120000_product_images.sql` creates the public `product-images` bucket for product photos.
3. **Add your keys.** Copy `.env.example` to `.env` and fill in the values from **Project Settings → API Keys**. The secret key gives full access to your data: keep it out of git and out of any browser code.
4. **Create an admin account.** In **Authentication → Users**, click **Add user** and create a user with an email and password. Then run this in the SQL Editor, using that email:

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

Each visitor can send 5 messages per 10 minutes. Without `RESEND_API_KEY` and `CONTACT_TO_EMAIL` the site still runs, but the contact form tells visitors to use email or WhatsApp instead.

## Production (Netlify)

The site is deployed on Netlify with `@sveltejs/adapter-netlify`: pages are static files and the server code (products, orders, uploads, admin, contact form) runs as Netlify Functions. Build settings are in `netlify.toml` (`pnpm build`, publishing `build/`), so the dashboard's build settings don't matter.

Every push to `main` triggers a new Netlify deploy.

Customer artwork (up to 15 MB) is uploaded by the browser straight to Supabase Storage using a one-time signed URL, because Netlify Functions accept at most about 6 MB per request. Product photos are cropped to well under 1 MB before upload, so they go through the server.

The contact form's limit of 5 messages per visitor per 10 minutes is counted per function instance, so on Netlify it is approximate; the hidden spam-trap field still applies to every message.

## Deployment checklist

For setting up the production Supabase project and server. Nothing carries over from a development project (orders, uploaded artwork, admin accounts), so the production project starts with just the starting catalogue.

### Supabase project

- [ ] **Data API settings** (when creating the project): Data API **on**, "Grant API access to new tables automatically" **off**, "Enable RLS on new tables automatically" **on**.
- [ ] **Run every migration, in order.** Either paste each file into the **SQL Editor** and click **Run**, or use the Supabase CLI (see below). Running a file twice does no harm.
  - [ ] `supabase/migrations/20261210000000_init.sql`: tables, `artwork` bucket, starting products
  - [ ] `supabase/migrations/20261210120000_product_images.sql`: `product-images` bucket for product photos
- [ ] **Turn off public sign-ups:** **Authentication → Sign In / Providers →** untick **Allow new users to sign up**. The site has no sign-up page and only admins can sign in.
- [ ] **Create each admin:** **Authentication → Users → Add user** (email and password), then in the SQL Editor:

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

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Production project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Production publishable key |
| `SUPABASE_SECRET_KEY` | Production secret key (keep private) |
| `RESEND_API_KEY` | Resend API key |
| `CONTACT_TO_EMAIL` | Inbox that receives contact form messages |
| `CONTACT_FROM_EMAIL` | Leave empty until the domain is verified in Resend; setting it turns on the visitor confirmation email |

Set these in Netlify under **Site configuration → Environment variables**, with scopes covering both **Builds** and **Functions**: the build checks the Supabase variables are present, and the functions read them at run time. Redeploy after changing them (**Deploys → Trigger deploy**).

### Before launch

- [ ] Update the shop's phone, email, WhatsApp, studio and hours in `src/lib/site.ts` (still placeholders).
- [ ] Remove `static/robots.txt` and the `robots` meta tag in `src/app.html` when the site should appear in search engines.
- [ ] Verify the sending domain in Resend (**Domains → Add domain**) and set `CONTACT_FROM_EMAIL`.
- [ ] Sign in at `/admin`, add a product with a photo, place a test order with artwork, and send a test contact message.

## Managing products

Add and edit products in the admin dashboard under **Product management**: name, category, price, description, sizes, colours, print methods, photo, and whether it shows in the catalogue. Untick **Show in the catalogue** to hide a product instead of deleting it; past orders keep their own copy of the product as it was. Photos are uploaded to the `product-images` bucket. The starting products use images from `static/assets/` until you upload new ones.
