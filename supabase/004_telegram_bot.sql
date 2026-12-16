-- Apply AFTER 001, 002 and 003 in the Supabase SQL Editor. Safe to run again.
-- Adds what the Telegram bot and the reminder workflow need.
begin;

-- The chat is stored per appointment (not per patient): typing someone else's
-- phone number must never move that person's reminders to another chat.
alter table public.appointments add column if not exists telegram_chat_id bigint;
alter table public.appointments add column if not exists reminder_sent_at timestamptz;
alter table public.appointments add column if not exists booking_contact_name text;
create index if not exists basma_appointments_chat_idx on public.appointments(telegram_chat_id, appointment_date);

-- A rescheduled appointment needs a new reminder.
create or replace function public.basma_reset_reminder()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.appointment_date, new.appointment_time) is distinct from (old.appointment_date, old.appointment_time) then
    new.reminder_sent_at := null;
  end if;
  return new;
end $$;
drop trigger if exists basma_reset_reminder on public.appointments;
create trigger basma_reset_reminder before update of appointment_date, appointment_time on public.appointments
  for each row execute function public.basma_reset_reminder();

-- Booking from Telegram: same rules as the website, plus a per-chat limit.
-- Expected problems come back as {ok:false, error:CODE} so the bot can explain them.
create or replace function public.bot_book_appointment(
  p_chat_id bigint, p_full_name text, p_phone text, p_service_id uuid, p_appointment_date date, p_appointment_time time
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_phone text; v_result jsonb; v_message text;
begin
  if p_chat_id is null then raise exception 'MISSING_CHAT'; end if;
  perform pg_advisory_xact_lock(hashtextextended('chat:' || p_chat_id::text, 0));
  if (select count(*) from public.appointments a where a.telegram_chat_id = p_chat_id and a.status = 'confirmed'
      and a.appointment_date >= (now() at time zone 'Africa/Cairo')::date) >= 3 then
    return jsonb_build_object('ok', false, 'error', 'TOO_MANY_BOOKINGS');
  end if;
  v_phone := regexp_replace(translate(trim(coalesce(p_phone,'')),'٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹','01234567890123456789'),'[[:space:]()\-]','','g');
  -- Accept a local Egyptian mobile number (01xxxxxxxxx).
  if v_phone ~ '^01[0125][0-9]{8}$' then v_phone := '+2' || v_phone; end if;
  begin
    v_result := public.book_public_appointment(p_full_name, v_phone, p_service_id, p_appointment_date, p_appointment_time);
  exception
    when unique_violation then
      return jsonb_build_object('ok', false, 'error', 'SLOT_UNAVAILABLE');
    when invalid_parameter_value then
      get stacked diagnostics v_message = message_text;
      return jsonb_build_object('ok', false, 'error', v_message);
  end;
  update public.appointments set telegram_chat_id = p_chat_id, booking_contact_name = trim(p_full_name), notes = 'حجز من بوت تيليجرام'
    where id = (v_result->>'appointment_id')::uuid;
  return v_result || jsonb_build_object('ok', true);
end $$;

-- Website booking -> Telegram: t.me/<bot>?start=<appointment_id>.
-- The id is a random UUID shown only to the person who booked. It links once.
create or replace function public.bot_link_appointment(p_chat_id bigint, p_appointment_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_date date; v_time time;
begin
  update public.appointments set telegram_chat_id = p_chat_id
    where id = p_appointment_id and status = 'confirmed'
      and appointment_date >= (now() at time zone 'Africa/Cairo')::date
      and (telegram_chat_id is null or telegram_chat_id = p_chat_id)
    returning appointment_date, appointment_time into v_date, v_time;
  if not found then return jsonb_build_object('ok', false); end if;
  return jsonb_build_object('ok', true, 'appointment_date', v_date, 'appointment_time', to_char(v_time, 'HH12:MI') || case when v_time >= '12:00' then ' م' else ' ص' end);
end $$;

-- Tomorrow (Cairo), confirmed, linked to a chat, not reminded yet.
create or replace function public.get_due_reminders()
returns table(appointment_id uuid, chat_id bigint, full_name text, service_name text, appointment_date date, appointment_time text)
language sql stable security definer set search_path = '' as $$
  select a.id, a.telegram_chat_id, coalesce(nullif(a.booking_contact_name, ''), 'صاحب الحجز'), coalesce(s.name, 'زيارة العيادة'), a.appointment_date, to_char(a.appointment_time, 'HH12:MI') || case when a.appointment_time >= '12:00' then ' م' else ' ص' end
  from public.appointments a
  left join public.services s on s.id = a.service_id
  where a.appointment_date = (now() at time zone 'Africa/Cairo')::date + 1
    and a.status = 'confirmed' and a.telegram_chat_id is not null and a.reminder_sent_at is null
  order by a.appointment_time;
$$;

create or replace function public.mark_reminder_sent(p_appointment_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  update public.appointments set reminder_sent_at = now() where id = p_appointment_id;
  select jsonb_build_object('ok', true);
$$;

-- These are for n8n only (service_role). The website key cannot call them.
revoke all on function public.bot_book_appointment(bigint,text,text,uuid,date,time) from public, anon, authenticated;
revoke all on function public.bot_link_appointment(bigint,uuid) from public, anon, authenticated;
revoke all on function public.get_due_reminders() from public, anon, authenticated;
revoke all on function public.mark_reminder_sent(uuid) from public, anon, authenticated;
grant execute on function public.bot_book_appointment(bigint,text,text,uuid,date,time) to service_role;
grant execute on function public.bot_link_appointment(bigint,uuid) to service_role;
grant execute on function public.get_due_reminders() to service_role;
grant execute on function public.mark_reminder_sent(uuid) to service_role;
grant execute on function public.get_public_services() to service_role;
grant execute on function public.get_public_available_slots(date) to service_role;

-- Conversation memory for n8n's Postgres Chat Memory node. It holds names and
-- phone numbers, so it must not be readable through the Supabase API.
create table if not exists public.n8n_chat_histories (
  id serial primary key, session_id varchar(255) not null, message jsonb not null
);
alter table public.n8n_chat_histories enable row level security;
revoke all on public.n8n_chat_histories from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
