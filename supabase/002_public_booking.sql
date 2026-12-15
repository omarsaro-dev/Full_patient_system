-- Apply AFTER 001_clinic_security.sql in Supabase SQL Editor.
-- Portfolio example: the schedule and contact details below are demonstration data.
begin;
create table if not exists public.clinic_public_settings (
  id boolean primary key default true check(id),
  opening_time time not null default '10:00',
  closing_time time not null default '20:00',
  working_days integer[] not null default array[0,1,2,3,4,6],
  slot_minutes integer not null default 30 check(slot_minutes between 15 and 120),
  booking_enabled boolean not null default true,
  check (closing_time > opening_time)
);
insert into public.clinic_public_settings(id) values(true) on conflict do nothing;
alter table public.clinic_public_settings enable row level security;
revoke all on public.clinic_public_settings from public,anon,authenticated;
grant select,update on public.clinic_public_settings to authenticated;
drop policy if exists basma_schedule_admin on public.clinic_public_settings;
create policy basma_schedule_admin on public.clinic_public_settings to authenticated
using ((select public.is_clinic_admin())) with check ((select public.is_clinic_admin()));

create or replace function public.get_public_services()
returns table(id uuid,name text,price numeric)
language sql stable security definer set search_path = ''
as $$ select s.id,s.name,s.price from public.services s where s.price >= 0 order by s.name; $$;

create or replace function public.get_public_available_slots(p_date date)
returns table(slot_time time,is_available boolean)
language sql stable security definer set search_path = '' as $$
  select t::time,
    t > (now() at time zone 'Africa/Cairo') and not exists (
      select 1 from public.appointments a where a.appointment_date=p_date
      and a.appointment_time=t::time and coalesce(a.status,'confirmed') <> 'cancelled'
    )
  from public.clinic_public_settings c,
  lateral generate_series(p_date+c.opening_time,p_date+c.closing_time-make_interval(mins=>c.slot_minutes),make_interval(mins=>c.slot_minutes)) t
  where c.id and c.booking_enabled and extract(dow from p_date)::integer=any(c.working_days)
    and p_date between (now() at time zone 'Africa/Cairo')::date and (now() at time zone 'Africa/Cairo')::date+60
  order by t;
$$;

create or replace function public.book_public_appointment(
  p_full_name text,p_phone text,p_service_id uuid,p_appointment_date date,p_appointment_time time
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_phone text; v_patient_id uuid; v_appointment_id uuid; v_service public.services%rowtype;
begin
  v_phone := regexp_replace(translate(trim(p_phone),'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[[:space:]()\-]','','g');
  if v_phone is null or v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'INVALID_PHONE' using errcode='22023';
  end if;
  if p_full_name is null or length(trim(p_full_name)) < 3 or length(trim(p_full_name)) > 160 then
    raise exception 'INVALID_NAME' using errcode='22023';
  end if;
  select * into v_service from public.services where id=p_service_id;
  if not found then raise exception 'SERVICE_NOT_FOUND' using errcode='22023'; end if;
  if not exists(select 1 from public.get_public_available_slots(p_appointment_date) s where s.slot_time=p_appointment_time and s.is_available) then
    raise exception 'SLOT_UNAVAILABLE' using errcode='23505';
  end if;
  -- Serialize patient creation without changing an existing patient's private file.
  perform pg_advisory_xact_lock(hashtextextended(v_phone,0));
  select p.id into v_patient_id from public.patients p
    where regexp_replace(translate(trim(p.phone),'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[[:space:]()\-]','','g')=v_phone limit 1;
  if v_patient_id is null then
    insert into public.patients(full_name,phone) values(trim(p_full_name),v_phone) returning id into v_patient_id;
  end if;
  insert into public.appointments(patient_id,patient_phone,service_id,appointment_date,appointment_time,status,notes)
    values(v_patient_id,v_phone,p_service_id,p_appointment_date,p_appointment_time,'confirmed','حجز من موقع المرضى')
    returning id into v_appointment_id;
  return jsonb_build_object('appointment_id',v_appointment_id,'full_name',trim(p_full_name),'phone',v_phone,
    'service_name',v_service.name,'price',v_service.price,'appointment_date',p_appointment_date,'appointment_time',p_appointment_time,'status','confirmed');
end;
$$;

revoke all on function public.get_public_services() from public;
revoke all on function public.get_public_available_slots(date) from public;
revoke all on function public.book_public_appointment(text,text,uuid,date,time) from public;
grant execute on function public.get_public_services() to anon,authenticated;
grant execute on function public.get_public_available_slots(date) to anon,authenticated;
grant execute on function public.book_public_appointment(text,text,uuid,date,time) to anon,authenticated;
-- Direct clinical table access remains protected by the existing RLS policies.
notify pgrst,'reload schema';
commit;
