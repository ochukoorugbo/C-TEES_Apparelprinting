-- Product photos uploaded from the admin dashboard.
-- Public so the catalogue can show them directly; only the server (secret key) can upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images', 'product-images', true, 5242880,        -- 5 MB
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;
