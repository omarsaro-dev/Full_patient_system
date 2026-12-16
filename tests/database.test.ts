import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, afterAll, describe, expect, it } from 'vitest';

let db: PGlite;
const admin = '00000000-0000-4000-8000-000000000001';
const outsider = '00000000-0000-4000-8000-000000000002';
const patient = '00000000-0000-4000-8000-000000000003';
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    create table public.patients(id uuid primary key, full_name text, phone text unique, birth_date date, address text, medical_history text, allergies text, notes text, created_at timestamptz);
    create table public.services(id uuid primary key, name text, price numeric, created_at timestamptz);
    create table public.appointments(id uuid primary key, patient_id uuid references public.patients(id), patient_phone text, appointment_date date, appointment_time time, service_id uuid references public.services(id), status text default 'confirmed', notes text, created_at timestamptz);
    create table public.visits(id uuid primary key, patient_id uuid references public.patients(id), visit_date date, diagnosis text, treatment text, notes text, created_at timestamptz);
    -- Simulate pre-existing broad policies: the migration must still restrict them.
    grant all on public.patients, public.services, public.appointments, public.visits to anon, authenticated;
    alter table public.patients enable row level security;
    create policy legacy_open on public.patients for all using (true) with check (true);
    insert into auth.users values ('${admin}'), ('${outsider}');
  `);
  const migration = readFileSync(new URL('../supabase/001_clinic_security.sql', import.meta.url), 'utf8');
  await db.exec(migration);
  await db.exec(migration); // Must also be safe to run a second time.
  await db.exec(readFileSync(new URL('../supabase/002_public_booking.sql', import.meta.url), 'utf8'));
  await db.exec(`create function public.book_public_appointment(p_full_name text,p_phone text,p_appointment_date date,p_appointment_time time,p_service_id uuid,p_notes text default '') returns jsonb language sql as $$ select '{}'::jsonb $$`);
  const ambiguityFix=readFileSync(new URL('../supabase/003_fix_booking_rpc_ambiguity.sql',import.meta.url),'utf8');
  await db.exec(ambiguityFix);
  await db.exec(ambiguityFix);
  const botMigration=readFileSync(new URL('../supabase/004_telegram_bot.sql',import.meta.url),'utf8');
  await db.exec('grant usage on schema public to service_role');
  await db.exec(botMigration);
  await db.exec(botMigration);
  await db.exec(`insert into public.clinic_admins(user_id) values ('${admin}'); insert into public.patients(id,full_name,phone) values ('${patient}','Test patient','+201012345678');`);
}, 30000);
afterAll(async () => { await db?.close(); });

async function asUser(userId: string, sql: string) {
  await db.exec('begin');
  try {
    await db.exec(`set local role authenticated; set local "request.jwt.claim.sub" = '${userId}'`);
    return await db.query(sql);
  } finally { await db.exec('rollback'); }
}

describe('database security and concurrent-write invariants', () => {
  it('preserves the older booking function while removing its public RPC name collision',async()=>{
    const result=await db.query<{current:boolean;legacy:boolean;ambiguous:boolean}>(`select to_regprocedure('public.book_public_appointment(text,text,uuid,date,time)') is not null as current,to_regprocedure('public.book_public_appointment_legacy_with_notes(text,text,date,time,uuid,text)') is not null as legacy,to_regprocedure('public.book_public_appointment(text,text,date,time,uuid,text)') is not null as ambiguous`);
    expect(result.rows[0]).toEqual({current:true,legacy:true,ambiguous:false});
  });
  it('public booking exposes only services and availability, and commits patient plus appointment atomically', async () => {
    await db.exec('begin');
    try {
      const serviceId = '00000000-0000-4000-8000-000000000099';
      await db.exec(`insert into public.services(id,name,price) values('${serviceId}','Public exam',250)`);
      const dateResult = await db.query<{ day:string }>(`select to_char(d,'YYYY-MM-DD') as day from generate_series((now() at time zone 'Africa/Cairo')::date+1,(now() at time zone 'Africa/Cairo')::date+7,'1 day') d where extract(dow from d)<>5 limit 1`);
      const day=dateResult.rows[0].day;
      await db.exec('set local role anon');
      const publicServices = await db.query('select * from public.get_public_services()');
      expect(publicServices.rows[0]).toEqual({id:serviceId,name:'Public exam',price:'250'});
      const booked = await db.query<{ result: {appointment_id:string;phone:string} }>(`select public.book_public_appointment('Public patient','+٢٠١٠٩٩٩٩٩٩٩٩','${serviceId}','${day}','10:00') as result`);
      expect(booked.rows[0].result.phone).toBe('+201099999999');
      const slots = await db.query<{slot_time:string;is_available:boolean}>(`select * from public.get_public_available_slots('${day}')`);
      expect(slots.rows.find(s=>s.slot_time==='10:00:00')?.is_available).toBe(false);
      await db.exec('savepoint duplicate_public');
      await expect(db.query(`select public.book_public_appointment('Another patient','+201088888888','${serviceId}','${day}','10:00')`)).rejects.toMatchObject({code:'23505'});
      await db.exec('rollback to savepoint duplicate_public; reset role');
      const patients=await db.query("select id from public.patients where phone='+201088888888'");
      expect(patients.rows).toHaveLength(0);
    } finally {await db.exec('rollback');}
  });
  it('denies anonymous table reads', async () => {
    await db.exec('begin; set local role anon');
    try { await expect(db.query('select * from public.patients')).rejects.toMatchObject({ code: '42501' }); }
    finally { await db.exec('rollback'); }
  });
  it('lets an approved doctor access patients', async () => {
    const result = await asUser(admin, 'select id from public.patients');
    expect(result.rows).toHaveLength(1);
  });
  it('blocks an unapproved authenticated user despite a legacy open policy', async () => {
    const result = await asUser(outsider, 'select id from public.patients');
    expect(result.rows).toHaveLength(0);
    await expect(asUser(outsider, "insert into public.patients(full_name,phone) values ('Blocked','+201099999999')")).rejects.toMatchObject({ code: '42501' });
  });
  it('prevents users from granting themselves clinic access', async () => {
    await expect(asUser(outsider, `insert into public.clinic_admins(user_id) values ('${outsider}')`)).rejects.toMatchObject({ code: '42501' });
  });
  it('blocks duplicate formatted phone numbers at the database boundary', async () => {
    await expect(asUser(admin, "insert into public.patients(full_name,phone) values ('Duplicate','+٢٠ ١٠١٢٣٤٥٦٧٨')")).rejects.toMatchObject({ code: '23505' });
  });
  it('rejects local phone numbers at the database boundary', async () => {
    await expect(asUser(admin, "insert into public.patients(full_name,phone) values ('Invalid','01012345678')")).rejects.toMatchObject({ code: '23514' });
  });
  it('allows approved CRUD, applies UUID defaults and normalizes Arabic numbers', async () => {
    const result = await asUser(admin, "insert into public.patients(full_name,phone) values ('New','+٢٠ (١٠) ٩٩٩٩-٩٩٩٩') returning id,phone,created_at");
    expect(result.rows).toEqual([expect.objectContaining({ id: expect.any(String), phone: '+201099999999', created_at: expect.any(Date) })]);
  });
  it('atomically prevents duplicate appointment slots, then permits rebooking after cancellation', async () => {
    await db.exec('begin');
    try {
      await db.exec(`insert into public.appointments(patient_id,appointment_date,appointment_time) values ('${patient}','2026-12-15','10:00')`);
      await db.exec('savepoint duplicate');
      await expect(db.query(`insert into public.appointments(patient_id,appointment_date,appointment_time) values ('${patient}','2026-12-15','10:00')`)).rejects.toMatchObject({ code: '23505' });
      await db.exec("rollback to savepoint duplicate; update public.appointments set status = 'cancelled'");
      await expect(db.query(`insert into public.appointments(patient_id,appointment_date,appointment_time) values ('${patient}','2026-12-15','10:00') returning id`)).resolves.toMatchObject({ rows: [expect.objectContaining({ id: expect.any(String) })] });
    } finally { await db.exec('rollback'); }
  });
  it('rejects negative prices and incomplete visit records', async () => {
    await expect(asUser(admin, "insert into public.services(name,price) values ('Negative',-1)")).rejects.toMatchObject({ code: '23514' });
    await expect(asUser(admin, `insert into public.visits(patient_id,visit_date,diagnosis,treatment) values ('${patient}','2026-12-15','Diagnosis','')`)).rejects.toMatchObject({ code: '23514' });
  });

  it('telegram bot: books with a local number, limits each chat, links once and reminds once', async () => {
    await db.exec('begin');
    try {
      const serviceId = '00000000-0000-4000-8000-000000000098';
      await db.exec(`insert into public.services(id,name,price) values('${serviceId}','Bot exam',250)`);
      const days = await db.query<{ tomorrow: string; day: string }>(`select to_char(c.d+1,'YYYY-MM-DD') tomorrow, (select to_char(g,'YYYY-MM-DD') from generate_series(c.d+1,c.d+7,'1 day') g where extract(dow from g)<>5 limit 1) as day from (select (now() at time zone 'Africa/Cairo')::date d) c`);
      const { tomorrow, day } = days.rows[0];
      await db.exec('update public.clinic_public_settings set working_days = array[0,1,2,3,4,5,6]');
      const book = async (chat: number, phone: string, date: string, time: string) =>
        (await db.query<{ r: Record<string, string> }>(`select public.bot_book_appointment(${chat},'Bot patient','${phone}','${serviceId}','${date}','${time}') r`)).rows[0].r;
      await db.exec('set local role service_role');
      const first = await book(111, '01055555555', tomorrow, '10:00');
      expect(first).toMatchObject({ ok: true, phone: '+201055555555' });
      // A supplied phone number must not disclose the existing patient's private name.
      const existingPatientBooking = await book(333, '+201012345678', tomorrow, '15:00');
      expect(existingPatientBooking.ok).toBe(true);
      const names = await db.query<{full_name:string}>("select full_name from public.get_due_reminders() where chat_id=333");
      expect(names.rows[0].full_name).toBe('Bot patient');
      await db.query(`select public.mark_reminder_sent('${existingPatientBooking.appointment_id}')`);
      expect(await book(222, '01066666666', tomorrow, '10:00')).toEqual({ ok: false, error: 'SLOT_UNAVAILABLE' });
      expect(await book(222, '123', tomorrow, '11:00')).toEqual({ ok: false, error: 'INVALID_PHONE' });
      expect(await book(111, '01055555555', tomorrow, '10:15')).toEqual({ ok: false, error: 'SLOT_UNAVAILABLE' });
      await book(111, '01055555555', tomorrow, '11:00');
      await book(111, '01055555555', tomorrow, '11:30');
      expect(await book(111, '01055555555', day, '12:00')).toEqual({ ok: false, error: 'TOO_MANY_BOOKINGS' });
      const due = await db.query<{ appointment_id: string; chat_id: number }>('select * from public.get_due_reminders()');
      expect(due.rows).toHaveLength(3);
      await db.query(`select public.mark_reminder_sent('${first.appointment_id}')`);
      expect((await db.query('select * from public.get_due_reminders()')).rows).toHaveLength(2);
      const hijack = await db.query<{ r: unknown }>(`select public.bot_link_appointment(999,'${first.appointment_id}') r`);
      expect(hijack.rows[0].r).toEqual({ ok: false });
      await db.exec('reset role');
      await db.exec(`update public.appointments set appointment_time='13:00' where id='${first.appointment_id}'`);
      expect((await db.query('select * from public.get_due_reminders()')).rows).toHaveLength(3);
      for (const role of ['anon', 'authenticated']) {
        for (const sql of ['select * from public.get_due_reminders()', 'select * from public.n8n_chat_histories', `select public.bot_link_appointment(1,'${first.appointment_id}')`]) {
          await db.exec(`savepoint denied; set local role ${role}`);
          await expect(db.query(sql)).rejects.toMatchObject({ code: '42501' });
          await db.exec('rollback to savepoint denied');
        }
      }
    } finally { await db.exec('rollback'); }
  });
});
