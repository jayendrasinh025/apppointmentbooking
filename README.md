# Nexbot Clinic Booking Platform — Aarogyam Skin & Laser Clinic

A full-stack, multi-clinic appointment booking platform and protected clinical operations dashboard built for **Nexbot Solutions**. Demonstrated through the fictional **Aarogyam Skin & Laser Clinic**, the schema and scheduling engine are designed for reuse across dermatology clinics, dental practices, salons, and other appointment-based businesses.

---

## 1. Project Overview

- **Public Clinic Website**: Home, About, Doctors (with weekly consulting schedules), Services (with consultation durations, clinical buffer times, and INR fees), Contact Inquiry form, and a guided 5-step / 7-stage Booking & Confirmation flow requiring no patient account.
- **Real-Time Availability & Atomic Double-Booking Protection**: Availability accounts for clinic timezone (`Asia/Kolkata`), doctor working hours, date-specific breaks, clinic holidays, service duration + buffer time, active flags, and occupied bookings.
- **Protected Staff & Admin Dashboard (`/admin`)**: Real authentication with role-based access control (`clinic_admin` vs `receptionist`), Overview KPIs, searchable/filterable/paginated Appointment Management, atomic Reschedule, Day/Week/Month Calendar, and CRUD for Doctors, Services, Weekly Hours, Breaks, and Clinic Holidays.
- **Dual Database Deliverable**:
  - **Live Workspace Backend (Firebase Firestore + Firebase Auth)**: Provisioned live inside Google AI Studio with atomic `runTransaction` + deterministic PII-free `slot_locks` documents, real-time `onSnapshot` sync, and hardened Eight-Pillar `firestore.rules`.
  - **Production Supabase PostgreSQL Pack (`/supabase/`)**: Complete SQL migrations (`btree_gist` exclusion constraints, Row Level Security policies, 7 transactional `SECURITY DEFINER` RPC functions, and fictional `seed.sql`) ready for external Supabase + Cloudflare deployment.

---

## 2. Technology Stack

- **Frontend & Server Framework**: Next.js 15 (App Router), React 19, TypeScript 5.9, Tailwind CSS v4, `lucide-react`, `motion`, `zod`
- **Live Workspace Backend**: Firebase Firestore (Enterprise Edition) + Firebase Authentication (Google Sign-In) + deployed `firestore.rules`
- **External Production SQL Pack**: Supabase PostgreSQL 15+, `btree_gist` exclusion constraints, Row Level Security (RLS), Supabase Realtime
- **Testing**: Node built-in test runner (`node:test`) executed via `tsx`, plus `@firebase/eslint-plugin-security-rules`

---

## 3. Project Structure

- `app/` — Next.js App Router pages (`/`, `/about`, `/doctors`, `/services`, `/book`, `/contact`, `/admin`)
- `components/layout/` — Public navigation (`SiteHeader`) and clinic footer (`SiteFooter`)
- `components/public/` — Editorial homepage (`HomeView`)
- `components/booking/` — Guided appointment booking wizard & confirmation screen (`BookingFlow`)
- `components/admin/` — Protected `AdminLoginGate`, `AdminDashboardShell`, `AppointmentsPanel` (+ atomic Reschedule), `CalendarPanel` (Day/Week/Month), `DoctorsServicesPanel`, `AvailabilityPanel`
- `components/providers/` — `ClinicProvider` (real-time subscriptions & auth state) and `ErrorBoundary`
- `lib/` — Strict types (`types.ts`), pure availability & RBAC engine (`availability.ts`), Zod schemas (`validation.ts`), Firestore client (`firebase.ts`), transactional service layer (`clinic-service.ts`), fictional demo data (`demo-data.ts`), and automated unit tests (`clinic.test.ts`)
- `firestore.rules` & `firebase-blueprint.json` — Hardened Firestore security rules and entity blueprint
- `supabase/migrations/` & `supabase/seed.sql` — Production Supabase PostgreSQL schema, RLS policies, RPC functions, and demo seed script

---

## 4. Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your values:
   ```bash
   cp .env.example .env.local
   ```
3. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.

---

## 5. Supabase Setup (External Deployment)

1. Create a free or paid project at [supabase.com](https://supabase.com).
2. In your Supabase Dashboard, open **Project Settings -> API** and copy:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **Publishable / anon key** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
3. Never copy the `service_role` secret key into frontend code or `NEXT_PUBLIC_*` variables.

---

## 6. Database Migrations (Supabase)

Run the SQL files in order inside the **Supabase SQL Editor** (or via `supabase db push` with the Supabase CLI):

1. `supabase/migrations/001_initial_schema.sql` — Creates all 9 tables, `btree_gist` exclusion constraint (`appointments_no_overlapping_active_slots`), indexes, and Realtime publication.
2. `supabase/migrations/002_rls_policies.sql` — Enables Row Level Security and creates explicit policies + self-escalation trigger on `profiles`.
3. `supabase/migrations/003_booking_functions.sql` — Creates `get_available_slots`, `create_appointment`, `confirm_appointment`, `cancel_appointment`, `reschedule_appointment`, `update_doctor_availability`, and `update_doctor_services`.

---

## 7. Environment Variables

| Variable | Visibility | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_APP_URL` | **Public** | Canonical website URL |
| `NEXT_PUBLIC_SUPABASE_URL` | **Public** | Supabase project endpoint (safe in browser) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Public** | Supabase anon/publishable key (RLS enforces security) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Private (Server Only)** | Never expose in browser or commit to Git |
| `GEMINI_API_KEY` | **Private (Server Only)** | Injected automatically by AI Studio |

---

## 8. Authentication Setup

- **Live AI Studio Preview (Firebase Auth)**: Configured automatically via `firebase-applet-config.json` using Google Sign-In (`signInWithPopup`).
- **Supabase Deployment**: Enable Email/Password or Google OAuth under **Supabase Dashboard -> Authentication -> Providers**, and disable public sign-ups if only staff authenticate.

---

## 9. Admin Account Setup

- **Live Workspace Preview**: Open `/admin` and sign in with the bootstrapped owner Google account. On first login, the app automatically initializes the `aarogyam-skin-laser` demo clinic, 3 fictional doctors, 5 services, schedules, breaks, holiday, sample bookings, and your `clinic_admin` profile.
- **Supabase Deployment**:
  1. Create the admin user in **Supabase Dashboard -> Authentication -> Users -> Add user** (never hardcode passwords in `seed.sql`).
  2. Copy the new user's UUID and run in the SQL Editor:
     ```sql
     INSERT INTO public.profiles (id, clinic_id, full_name, role, is_active)
     VALUES ('<AUTH_USER_UUID>', '11111111-1111-4111-8111-111111111111', 'Clinic Administrator', 'clinic_admin', TRUE);
     ```

---

## 10. Demo Data Setup

- **Firestore (Live Preview)**: Automatically seeded on the clinic admin's first sign-in at `/admin` (or via the **Seed Demo Clinic Data** button in the admin header).
- **Supabase**: Run `supabase/seed.sql` in the Supabase SQL Editor after completing migrations `001`–`003`.

---

## 11. Testing Instructions

Run the automated booking, double-booking concurrency, RBAC, and validation unit tests:

```bash
npx --yes tsx --test lib/clinic.test.ts
```

Lint both TypeScript code and Firestore Security Rules:

```bash
npm run lint
npx eslint firestore.rules
```

Verify the production Next.js build:

```bash
npm run build
```

---

## 12. Deployment Instructions (GitHub & Cloudflare)

### Push to GitHub
```bash
git init
git add .
git commit -m "Initial Nexbot Clinic Booking Platform"
git branch -M main
git remote add origin https://github.com/<your-org>/nexbot-clinic-booking.git
git push -u origin main
```
Verify `.env.local` is ignored by `.gitignore` and never committed.

### Deploy to Cloudflare Workers (Next.js 15 App Router)
1. Install the OpenNext Cloudflare adapter (`@opennextjs/cloudflare`) and `wrangler` in your deployment branch:
   ```bash
   npm install -D @opennextjs/cloudflare wrangler
   ```
2. Configure `wrangler.jsonc` pointing to `.open-next/worker.js` and set public environment variables in **Cloudflare Dashboard -> Workers & Pages -> Settings -> Variables and Secrets**.
3. Connect your GitHub repository in Cloudflare and set the build command to `npx @opennextjs/cloudflare build` and deploy command to `npx wrangler deploy`.

---

## 13. Security Notes

- Patient appointments, phone numbers, emails, private notes, and staff profiles are **never readable by anonymous users**—enforced in both `firestore.rules` and `supabase/migrations/002_rls_policies.sql`.
- Public real-time availability reads strictly from PII-free `slot_locks` (Firestore) or `get_available_slots` RPC (Supabase).
- Double bookings and overlapping reschedules are blocked at the database layer via atomic `slot_locks` transactions (Firestore) and PostgreSQL `EXCLUDE USING gist` + `pg_advisory_xact_lock` (Supabase).
- Please review and audit `firestore.rules` and `002_rls_policies.sql` before deploying to production clinics with real patient records.

---

## 14. Known Limitations

- **Cloud SQL Quota Pivot**: In this AI Studio project, Cloud SQL Developer Edition reached the per-project instance quota, so the live running preview uses provisioned **Firebase Firestore + Firebase Auth** while the full Supabase PostgreSQL schema, RLS policies, and RPC functions are shipped in `/supabase/` for external deployment.
- **First-Run Seeding**: Because catalog writes are strictly restricted to authenticated `clinic_admin` accounts, the clinic admin must sign in once at `/admin` to seed initial clinic documents into Firestore before anonymous patients submit live bookings.
- **Automated Integration Tests vs Live Google OAuth**: All 14 booking, overlap, concurrency, RBAC, and validation tests run automatically via `node:test`; end-to-end tests requiring interactive Google OAuth popup sign-in should be verified manually after signing in at `/admin`.
