# Basma (بسمة): Dental Clinic Booking & Management

An Arabic (RTL) patient booking website, a staff dashboard and a Telegram AI booking assistant on one Supabase database.

![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![n8n](https://img.shields.io/badge/n8n-EA4B71?logo=n8n&logoColor=white)
![Gemini](https://img.shields.io/badge/Google_Gemini-8E75B2?logo=googlegemini&logoColor=white)

**Live demo:** https://fullpatientsystem.vercel.app/

> Portfolio project. Clinic details and reviews are sample content, and so are the services shown in demo mode.
> A booking made in the live (non-demo) flow is saved to the project database, so please do not enter real personal data.

## Features

**Patients (website)**
- Services and prices loaded from the database
- Three-step booking: service, time slot, details
- Arabic digits are normalized and phone numbers validated (E.164)
- Clearly labeled demo mode that never saves a booking
- Optional Telegram reminder link after a real booking

**Clinic staff (dashboard)**
- Email and password sign-in, limited to accounts listed in `clinic_admins`
- Daily overview and upcoming appointments
- Add, edit and delete patients, appointments, services and visit records
- Search and filters, patient medical history and allergies
- Refreshes on focus and every 30 seconds while visible

**Telegram bot (n8n)**
- Gemini AI Agent that replies in Egyptian Arabic
- Tools: list services, check available slots, book an appointment
- Asks for explicit confirmation before booking
- Conversation memory in Postgres (last 12 interactions)
- Up to 3 upcoming bookings per Telegram chat
- Daily 6 PM (Africa/Cairo) reminder for tomorrow's appointments
- Admin alerts for agent, booking-link, reminder and unhandled workflow errors

## Architecture

```mermaid
flowchart LR
  P[Patient website] -->|public RPCs| DB[(Supabase Postgres)]
  S[Staff dashboard] -->|Auth + RLS| DB
  T[Telegram] <--> N[n8n workflow]
  N <--> G[Gemini AI Agent]
  N -->|service_role RPCs| DB
  N <-->|chat memory| DB
  C[Daily 6 PM trigger] --> N
```

## Security
- **Row Level Security** on the clinical tables, with a restrictive policy that requires staff membership
- **`clinic_admins`**: creating an Auth user alone grants no access to clinic data
- **Limited public RPCs**: anonymous visitors can list services, check slot availability and book; they cannot read the tables
- **Bot RPCs** are executable by `service_role` only, and that key lives in n8n only
- **Unique indexes** on normalized phone numbers and active appointment slots prevent duplicates and double booking

## Tech stack
React 19, TypeScript, Vite 6, Tailwind CSS 4, Supabase (Auth, Postgres, RLS), n8n, Google Gemini, Telegram Bot API, Vitest, PGlite, Playwright, Vercel.

## Project structure
```text
src/          React app: PublicApp.tsx (patients), App.tsx (staff), components/, lib/
supabase/     SQL files: 001 to 004, plus add_doctor.sql
n8n/          Workflow export and Arabic setup guide
tests/        Database tests and Playwright specs
scripts/      Read-only connection check
docs/         Arabic project notes
```

## Getting started

Tested with Node.js 22.

```bash
git clone https://github.com/omarsaro-dev/Full_patient_system.git
cd Full_patient_system
npm ci
cp .env.example .env.local   # then fill in your values
npm run dev
```

### Database
> The SQL files expect the `patients`, `appointments`, `services` and `visits` tables to **already exist**. The repo does not include a script that creates them.

| Table | Columns used |
|---|---|
| services | id, name, price, created_at |
| patients | id, full_name, phone, birth_date, address, medical_history, allergies, notes, created_at |
| appointments | id, patient_id, patient_phone, appointment_date, appointment_time, service_id, status, notes, created_at |
| visits | id, patient_id, visit_date, diagnosis, treatment, notes, created_at |

Run in the Supabase SQL Editor, in this order:

1. `001_clinic_security.sql`: staff table, RLS, constraints, unique indexes
2. `002_public_booking.sql`: schedule settings and public booking RPCs
3. `003_fix_booking_rpc_ambiguity.sql`: renames a legacy RPC overload if present
4. `004_telegram_bot.sql`: bot and reminder functions, chat memory table

Then create a staff user in Supabase Auth, set its email in `supabase/add_doctor.sql`, run it, and disable public sign-ups.

### Environment variables
| Variable | Required | Description |
|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Public anon or publishable key. Never use `service_role` here |
| `VITE_APP_MODE` | No | `public`, `admin`, or empty for both (`/` and `/admin`) |
| `VITE_ENABLE_DEMO` | No | `true` shows the dashboard demo button (fake, in-memory data) |
| `VITE_TELEGRAM_BOT_USERNAME` | No | Bot username, enables the reminder link |

### Telegram bot
Import `n8n/basma-clinic.workflow.json`, replace `YOUR_PROJECT_REF` and `ADMIN_CHAT_ID`, attach Telegram, Supabase, Gemini and Postgres credentials, then activate. Full guide (Arabic): [n8n/SETUP-ar.md](n8n/SETUP-ar.md).

## Scripts and testing
| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Type check and production build |
| `npm run preview` | Preview the build |
| `npm test` | 31 unit and database tests (Vitest + PGlite) |
| `npm run test:e2e` | 10 Playwright tests (Microsoft Edge by default; override with `PLAYWRIGHT_CHANNEL`) |
| `node --env-file=.env.local scripts/check-connection.mjs` | Read-only check of anonymous access |

## Deployment
Configured for Vercel (`vercel.json`). Set the environment variables before building. The patient site and dashboard can be deployed as two projects from this repo using `VITE_APP_MODE`.

## Known limitations
- No base schema script for the four core tables
- Website booking has no rate limit or CAPTCHA
- Reminders reach only bookings made through the bot or linked to Telegram
- A booking made after 6 PM for the next day gets no reminder
- Cancelling or rescheduling is not available through the bot
- A failed bot tool call produces an apology but no dedicated admin alert
- Public website text about working hours is hard-coded and must match the database settings

## Author
**Omar Saro**, AI automation and full-stack developer, Egypt. [GitHub](https://github.com/omarsaro-dev)
