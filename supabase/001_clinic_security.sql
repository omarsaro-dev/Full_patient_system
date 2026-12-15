-- Run once in the Supabase SQL Editor as the project owner.
-- Matches the four existing tables supplied for this project.
-- All changes are transactional: a conflicting existing record aborts everything.
begin;

-- Only explicitly approved staff may access clinical information.
create table if not exists public.clinic_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.clinic_admins enable row level security;
revoke all on public.clinic_admins from public, anon, authenticated;
grant select on public.clinic_admins to authenticated;
drop policy if exists basma_read_own_membership on public.clinic_admins;
create policy basma_read_own_membership on public.clinic_admins
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_clinic_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$ select exists (select 1 from public.clinic_admins where user_id = (select auth.uid())); $$;
revoke all on function public.is_clinic_admin() from public, anon;
grant execute on function public.is_clinic_admin() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['patients', 'appointments', 'services', 'visits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('alter table public.%I alter column id set default gen_random_uuid()', t);
    execute format('alter table public.%I alter column created_at set default now()', t);
    execute format('drop policy if exists basma_admin_access on public.%I', t);
    execute format('drop policy if exists basma_admin_guard on public.%I', t);
    execute format('create policy basma_admin_access on public.%I as permissive for all to authenticated using ((select public.is_clinic_admin())) with check ((select public.is_clinic_admin()))', t);
    -- Restrictive policy also blocks access through any older permissive policies.
    execute format('create policy basma_admin_guard on public.%I as restrictive for all to authenticated using ((select public.is_clinic_admin())) with check ((select public.is_clinic_admin()))', t);
  end loop;
end $$;

-- Normalize at the database boundary too, including inserts from other clients.
create or replace function public.basma_normalize_patient_phone()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.phone := regexp_replace(translate(trim(new.phone), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[[:space:]()\-]', '', 'g');
  if new.phone is null or new.phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Phone must be E.164, for example +201012345678' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists basma_patient_phone on public.patients;
create trigger basma_patient_phone before insert or update of phone on public.patients
  for each row execute function public.basma_normalize_patient_phone();

-- Never delete or merge legacy patient files.
-- Existing valid numbers are left unchanged. The expression index prevents
-- duplicate formatting variants of a number already in the database.
create unique index if not exists basma_patients_normalized_phone_unique on public.patients
  ((regexp_replace(translate(trim(phone), '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789'), '[[:space:]()\-]', '', 'g')));

-- Atomic protection against bookings submitted concurrently by different devices.
-- Cancelled appointments release their slot; completed appointments retain it.
create unique index if not exists basma_appointments_active_slot_unique
  on public.appointments (appointment_date, appointment_time)
  where coalesce(status, 'confirmed') <> 'cancelled';
alter table public.appointments alter column status set default 'confirmed';

-- NOT VALID preserves existing legacy records, while validating all new writes.
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'basma_price_nonnegative' and conrelid = 'public.services'::regclass) then
    alter table public.services add constraint basma_price_nonnegative check (price is not null and price >= 0 and price <> 'NaN'::numeric and price <> 'Infinity'::numeric) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'basma_appointment_required' and conrelid = 'public.appointments'::regclass) then
    alter table public.appointments add constraint basma_appointment_required check (patient_id is not null and appointment_date is not null and appointment_time is not null and status is not null and status in ('confirmed', 'completed', 'cancelled')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'basma_visit_required' and conrelid = 'public.visits'::regclass) then
    alter table public.visits add constraint basma_visit_required check (patient_id is not null and visit_date is not null and length(trim(diagnosis)) > 0 and length(trim(treatment)) > 0 and diagnosis is not null and treatment is not null) not valid;
  end if;
end $$;

create index if not exists basma_appointments_patient_idx on public.appointments(patient_id);
create index if not exists basma_visits_patient_date_idx on public.visits(patient_id, visit_date desc);
commit;

-- AFTER applying this file, create a staff user in Authentication > Users,
-- then replace the UUID below with that user's UUID and execute separately:
-- insert into public.clinic_admins (user_id) values ('YOUR-AUTH-USER-UUID') on conflict do nothing;
