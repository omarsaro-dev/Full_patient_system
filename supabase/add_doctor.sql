-- 1) Supabase > Authentication > Users > Add user (tick "Auto Confirm User").
-- 2) Replace the email below and run this in the SQL Editor.
insert into public.clinic_admins (user_id)
select id from auth.users where lower(email) = lower('doctor@example.com')
on conflict do nothing;

-- Must return one row. If it returns nothing, the email does not match.
select u.email from public.clinic_admins a join auth.users u on u.id = a.user_id;
