-- C-TEES schema. Run once in the Supabase SQL editor (or with `supabase db push`).
--
-- The website only talks to Supabase from its server, using the secret key, which bypasses
-- row level security. RLS is still enabled with no policies, so the public publishable key
-- (and anyone holding it) can read or change nothing.

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create table public.products (
  id          text primary key,
  name        text not null,
  category    text not null check (category in ('T-shirts', 'Polo Shirts', 'Hats & Caps')),
  description text not null default '',
  price       integer not null check (price >= 0),          -- naira per piece
  image       text not null,
  colors      jsonb not null default '[]',                  -- [{ "name": "Navy", "hex": "#142B49" }]
  sizes       text[] not null default '{}',
  methods     text[] not null default '{}',
  active      boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id           uuid primary key default gen_random_uuid(),
  reference    text not null unique,
  status       text not null default 'New' check (status in ('New', 'Under review', 'Confirmed', 'Completed')),
  name         text not null,
  phone        text not null,
  email        text not null,
  organisation text not null default '',
  location     text not null,
  instructions text not null default '',
  apparel      integer not null,                            -- price breakdown, in naira
  printing     integer not null,
  design       integer not null,
  discount     integer not null,
  total        integer not null,
  created_at   timestamptz not null default now()
);
create index orders_created_at_idx on public.orders (created_at desc);

create table public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  position     integer not null,                            -- display order within the order
  product_id   text references public.products (id) on delete set null,
  product      jsonb not null,                              -- product as it was when ordered
  variants     jsonb not null,                              -- [{ "color": "Navy", "sizes": { "M": 3 } }]
  positions    text[] not null,
  design_type  text not null check (design_type in ('upload', 'assist')),
  design_notes text not null default '',
  quantity     integer not null,
  total        integer not null
);
create index order_items_order_id_idx on public.order_items (order_id);

create table public.order_files (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items (id) on delete cascade,
  path          text not null,                              -- object path in the "artwork" bucket
  name          text not null                               -- original file name
);
create index order_files_order_item_id_idx on public.order_files (order_item_id);

-- ---------------------------------------------------------------------------
-- Admins: Supabase Auth users allowed into /admin
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.products    enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
alter table public.order_files enable row level security;
alter table public.admins      enable row level security;

-- Only the server's secret key (service_role) may use these tables through the Data API.
-- Explicit, so this works whether or not "Grant API access to new tables automatically"
-- is enabled in the project, and the public roles stay locked out either way.
revoke all on public.products, public.orders, public.order_items, public.order_files, public.admins from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.products, public.orders, public.order_items, public.order_files, public.admins to service_role;

-- ---------------------------------------------------------------------------
-- Artwork storage: private bucket, files only reachable through the server
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'artwork', 'artwork', false, 15728640,                    -- 15 MB
  array['image/png', 'image/jpeg', 'image/svg+xml', 'application/pdf']
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Starting catalogue
-- ---------------------------------------------------------------------------
insert into public.products (id, name, category, description, price, image, colors, sizes, methods, sort_order) values
  ('classic-tee', 'Classic Round-Neck T-shirt', 'T-shirts', 'Soft, everyday cotton with a clean unisex fit.', 8000, '/assets/tshirt.jpg',
   '[{"name":"Navy","hex":"#142B49"},{"name":"White","hex":"#F7F7F4"},{"name":"Black","hex":"#20252B"},{"name":"Orange","hex":"#D76C2C"}]',
   '{S,M,L,XL,2XL,3XL}', '{"Direct-to-Film (DTF)","Screen Printing"}', 1),
  ('oversized-tee', 'Premium Oversized T-shirt', 'T-shirts', 'Heavyweight cotton and a relaxed, modern silhouette.', 10500, '/assets/apparel-hero.png',
   '[{"name":"Navy","hex":"#142B49"},{"name":"Cream","hex":"#E8DDC8"},{"name":"Black","hex":"#20252B"}]',
   '{S,M,L,XL,2XL}', '{"Direct-to-Film (DTF)","Screen Printing"}', 2),
  ('classic-polo', 'Classic Polo Shirt', 'Polo Shirts', 'Breathable pique fabric for teams and everyday workwear.', 12000, '/assets/polo.jpg',
   '[{"name":"White","hex":"#F7F7F4"},{"name":"Navy","hex":"#142B49"},{"name":"Forest","hex":"#304B3B"}]',
   '{S,M,L,XL,2XL,3XL}', '{"Embroidery","Direct-to-Film (DTF)"}', 3),
  ('corporate-polo', 'Corporate Polo Shirt', 'Polo Shirts', 'Premium structured polo designed for branded teams.', 14500, '/assets/apparel-hero.png',
   '[{"name":"Cream","hex":"#E8DDC8"},{"name":"Navy","hex":"#142B49"},{"name":"Slate","hex":"#66737D"}]',
   '{S,M,L,XL,2XL,3XL}', '{"Embroidery","Direct-to-Film (DTF)"}', 4),
  ('baseball-cap', 'Classic Baseball Cap', 'Hats & Caps', 'Adjustable six-panel cap with a structured crown.', 6500, '/assets/cap.jpg',
   '[{"name":"Orange","hex":"#D76C2C"},{"name":"Navy","hex":"#142B49"},{"name":"Black","hex":"#20252B"},{"name":"Stone","hex":"#B7A88E"}]',
   '{Adjustable}', '{"Embroidery","Direct-to-Film (DTF)"}', 5),
  ('trucker-cap', 'Mesh Trucker Cap', 'Hats & Caps', 'A breathable casual cap for events and merchandise.', 7000, '/assets/apparel-hero.png',
   '[{"name":"Navy","hex":"#142B49"},{"name":"Orange","hex":"#D76C2C"},{"name":"White","hex":"#F7F7F4"}]',
   '{Adjustable}', '{"Embroidery","Direct-to-Film (DTF)"}', 6)
on conflict (id) do nothing;
