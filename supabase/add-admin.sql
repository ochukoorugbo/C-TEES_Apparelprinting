-- Give a Supabase user access to the admin dashboard.
--
-- Run this by hand in the SQL Editor, once per admin, AFTER the migrations
-- and after creating the user in Authentication → Users → Add user.
-- Replace the email with the user's email, keeping the single quotes.
--
-- It lives outside supabase/migrations/ on purpose: migrations run
-- automatically (supabase db push) on every project, and admins differ
-- per project.
--
-- Expect "1 rows affected". 0 rows means no user has that exact email.
-- Running it twice for the same user does no harm.

insert into public.admins (user_id)
select id from auth.users where email = 'admin@example.com'
on conflict do nothing;
