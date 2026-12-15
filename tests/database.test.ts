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
    create role anon; create role authenticated;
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
});
