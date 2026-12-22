-- Payments, order tracking and admin-managed product categories.
-- Run after the earlier migrations, in the Supabase SQL editor (or with `supabase db push`).

-- ---------------------------------------------------------------------------
-- Categories: managed from the admin dashboard instead of being fixed in code
-- ---------------------------------------------------------------------------
create table public.categories (
  name       text primary key check (char_length(name) between 2 and 40),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.categories (name, sort_order) values
  ('T-shirts', 1),
  ('Polo Shirts', 2),
  ('Hats & Caps', 3)
on conflict (name) do nothing;

-- Any category already used by a product (there should be none beyond the three above).
insert into public.categories (name, sort_order)
select distinct category, 100 from public.products
on conflict (name) do nothing;

alter table public.products drop constraint if exists products_category_check;
-- A category in use can't be deleted; renaming one would carry over to its products.
alter table public.products
  add constraint products_category_fkey foreign key (category)
  references public.categories (name) on update cascade on delete restrict;

alter table public.categories enable row level security;
revoke all on public.categories from anon, authenticated;
grant select, insert, update, delete on public.categories to service_role;

-- ---------------------------------------------------------------------------
-- Order statuses: the stages customers see on the Track Order page
-- ---------------------------------------------------------------------------
alter table public.orders drop constraint if exists orders_status_check;
update public.orders set status = case status
  when 'New' then 'Order Received'
  when 'Under review' then 'Under Review'
  when 'Confirmed' then 'In Production'
end
where status in ('New', 'Under review', 'Confirmed');
alter table public.orders alter column status set default 'Order Received';
alter table public.orders add constraint orders_status_check check (status in (
  'Order Received', 'Under Review', 'Awaiting Customer Approval', 'In Production',
  'Ready for Delivery', 'Dispatched', 'Completed', 'Cancelled'
));

-- ---------------------------------------------------------------------------
-- Payment and delivery
-- ---------------------------------------------------------------------------
alter table public.orders
  add column payment_method     text check (payment_method in ('card', 'transfer')),   -- null on orders from before payments
  add column payment_status     text not null default 'Not paid' check (payment_status in ('Not paid', 'Paid')),
  add column paid_at            timestamptz,
  add column paystack_reference text unique,                                           -- latest Paystack transaction started for the order
  add column estimated_delivery date;

-- ---------------------------------------------------------------------------
-- Status history: one row per stage reached, so customers see when each happened
-- ---------------------------------------------------------------------------
create table public.order_events (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  status     text not null,
  created_at timestamptz not null default now()
);
create index order_events_order_id_idx on public.order_events (order_id, created_at);

-- Existing orders: received when they were placed; their current stage dated now (the real date is unknown).
insert into public.order_events (order_id, status, created_at)
select id, 'Order Received', created_at from public.orders;
insert into public.order_events (order_id, status)
select id, status from public.orders where status <> 'Order Received';

alter table public.order_events enable row level security;
revoke all on public.order_events from anon, authenticated;
grant select, insert, update, delete on public.order_events to service_role;
