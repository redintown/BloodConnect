# BloodConnect

Emergency blood donor coordination PWA. When someone urgently needs blood,
they can create a request and reach nearby, compatible, currently-available
donors as fast as possible — including at night.

The web app and Supabase backend are being stabilized before mobile work.
See [Phase 0 verification and release gates](./docs/phase-0/PROGRESS.md).

## Tech stack

* Next.js (App Router) + TypeScript (strict)
* Tailwind CSS
* Supabase (Postgres, Auth, RLS, Storage, Realtime)
* PostGIS for geospatial queries
* Zod for validation
* Vitest for tests

## Setup

```bash
npm ci
cp .env.example .env.local   # then fill in the Supabase values below
npm run dev
```

## Environment variables

See `.env.example`. Two kinds:

* **Public** (`NEXT\_PUBLIC\_\*`) — safe to ship to the browser.
* **Server-only** (e.g. `SUPABASE\_SERVICE\_ROLE\_KEY`) — never imported from
client components, never prefixed `NEXT\_PUBLIC\_`. The service-role key
bypasses Row Level Security, so it only lives in `lib/supabase/server.ts`'s
`createAdminClient()`, which throws if it's ever called in the browser.

## Supabase setup and database checks

Use Node 22. For credential-free database checks, run `npm run test:db` and
`npm run db:types -- --check`. After a migration, run `npm run db:types`
to regenerate the database definitions. See the [integration guide](./tests/integration/README.md)
for PostgreSQL concurrency checks and [the deployment checklist](./docs/phase-0/DEPLOYMENT_CHECKLIST.md)
for environment setup, PostGIS prerequisites and migration commands.

## Scheduled expiry and escalation

`vercel.json` schedules `GET /api/cron/escalate` every five minutes on a
compatible Vercel plan. The route requires `CRON_SECRET` and accepts
authenticated `POST` for an approved external scheduler. Confirm the deployed
plan and choose a single scheduler before production activation. A cron run
processes expiry, donor inactivity and eligible emergency escalation.

## Development commands

|Command|Purpose|
|-|-|
|`npm run dev`|Start the dev server|
|`npm run build`|Production build|
|`npm run typecheck`|`tsc --noEmit`|
|`npm run lint`|ESLint|
|`npm test`|Run Vitest once|
|`npm run test:watch`|Vitest watch mode|

## Architecture overview

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the full picture. Short
version: UI components never talk to Supabase or contain business logic —
they call functions in `src/services/\*`, which own their tables and are the
only place authorization, validation, and status transitions happen.

```
src/
  app/            routes, grouped by role: (public) (auth) (requester) (donor) (hospital) (blood-bank) (admin)
  components/     ui/ (badges, states) cards/ (list-item cards) forms/ (input widgets)
  services/       one file per domain (authService, donorService, matchingService, ...)
  schemas/        Zod validation, one file per domain
  types/          hand-written domain types (types/domain.ts) + generated DB types (types/database.ts)
  lib/            supabase clients, error hierarchy, constants, small utils
  hooks/          client-only React hooks (useAuth, useGeolocation)
  config/         site metadata, env var validation
supabase/
  migrations/     SQL schema, applied in order
tests/            a small set of representative unit tests
```

## How to add a feature

1. **Data**: add/alter a table in a new `supabase/migrations/000N\_\*.sql` file. Never edit a migration that's already been applied.
2. **Types**: regenerate `types/database.ts`; add/extend the matching interface in `types/domain.ts` if the shape the app should see differs from the raw table.
3. **Validation**: add a Zod schema in `schemas/`.
4. **Business logic**: implement it in the relevant `services/\*.ts` file — never inside a component or page.
5. **UI**: build the page/component, calling the service (via a Server Action or Route Handler for mutations).
6. **Tests**: add a focused unit test for any new business rule (compatibility, matching, authorization).

## Security notes

* Row Level Security is enabled on every table; the anon/browser client can only see what a policy explicitly allows.
* Server-side role checks (`authService.requireRole`) are the real authorization boundary — client-side role checks are UX only, never trusted.
* A donor's exact coordinates are never sent to another user. Public-facing reads go through `donor\_public\_view` / `DonorPublicSummary`, which omit location entirely; client-facing distance is a coarse band only (Phase 10A).
* The service-role key never reaches the browser bundle (`createAdminClient` throws if called client-side).
* Public `/find-blood` stays unauthenticated; `search_public_blood_availability` is not executable by anon/authenticated after migration 0014 (Server Action + service-role only).


## MVP roadmap

* \[x] Phase 0 — Foundation / skeleton
* \[x] Phase 1 — Authentication
* \[x] Phase 2 — Donor profile
* \[x] Phase 3 — Blood request (requester flow)
* \[x] Phase 4 — Blood compatibility + nearby matching
* \[x] Phase 5 — Contact + donor response
* \[x] Phase 6 — Notifications
* \[x] Phase 7 — Emergency escalation (hospitals / blood banks / admin)
* \[x] Phase 8 — Hospital + blood bank profiles + inventory *(8A–8D complete)*
* \[x] Phase 9 — Admin *(donor verification + broader admin tools)*
* \[x] Phase 10A — Security hardening *(app + migration 0014; apply 0014 to live DB)*
* \[x] Phase 10B — Database + production hardening *(app + migration 0015; apply 0015 to live DB)*
* \[x] Phase 10C — Final production readiness audit + minimal hardening *(migration 0016 for notification mark-read)*
* \[ ] Phase 11 — UI/UX enhancement + full redesign

### Phase notes

* **Phase 4** — normal donor matching.
* **Phase 6** — Emergency Response (donor opt-in / YES·NO); not escalation.
* **Phase 7** — escalate unresolved *emergency* requests to verified nearby hospitals/blood banks, then admin. Cron: `/api/cron/escalate` with `CRON_SECRET` (Vercel schedule every 5 minutes via `vercel.json`; also runs `expireOverdue` before escalation).
* **Phase 8** — hospital/blood-bank product.
  * **8A** — profile + ownership/RLS + admin org verification.
  * **8B** — owner inventory (`units_available` only), atomic adjust + audit.
  * **8C** — escalation inbox inventory hints; requester sees safe availability only; CAN_SUPPLY stays intent-only.
  * **8D** — public /find-blood availability search (exact blood group, VERIFIED orgs with stock > 0; no exact units/coordinates). Separate from donor matching.
* **Phase 9** — donor verification and broader admin tooling (not organization verification).
  * Donors: `UNVERIFIED` → submit → `PENDING`; admin verifies → `VERIFIED` or rejects → `REJECTED`.
  * Sensitive re-verification: when a `VERIFIED` donor changes `blood_group` or `location`, they reset to `PENDING`.
  * Matching integration: only `REJECTED` donors are excluded; `UNVERIFIED`/`PENDING` remain match candidates as in Phase 4/6.
  * Privacy: public donor reads never expose coordinates or verification/rejection metadata.
* **Phase 10A** — security hardening: role self-insert removed, org RPC role checks, coarse donor distance, public-search EXECUTE service_role-only, donation ownership via `donor_profiles.user_id`, org verification_notes lock, verify/reject rowcount, remove register-diag + rate-limit mapping.
* **Phase 10B** — DB/concurrency/ops: accept-time compatibility, match persist guards + 23505, one-ACCEPTED index, donor_public_view hygiene, expires_at index, Vercel cron, SITE_URL production enforcement, cron batch isolation, DB integration harness (`npm run test:integration`).
* **Phase 10C** — final audit + minimal fixes: register anti-enumeration, `mark_own_notification_read` DEFINER (0016), expireOverdue in cron, `server-only` on supabase server module, inbox contact over-fetch removed, org escalation distance coarsened.
