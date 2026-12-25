-- Print positions chosen per category in the admin dashboard, instead of one fixed list for every product.
-- Run after the earlier migrations, in the Supabase SQL editor (or with `supabase db push`).
-- Every category starts with Front only; add the rest under Products > Manage categories.
alter table public.categories
  add column if not exists print_positions text[] not null
  default '{Front}'
  check (cardinality(print_positions) between 1 and 12);
