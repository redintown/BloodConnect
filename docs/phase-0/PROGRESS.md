
# BloodConnect Phase 0 engineering report

## Executive summary

The stabilization changes are on `chore/phase-0-stabilization`, starting from
`e61ec15`. At preflight the worktree and index were clean, and the GitHub
`main` head matched local `main`. Seven forward migrations now cover account
and organization onboarding, live donor interval checks, expiry, recovery,
contact controls and reliable escalation. PostgreSQL, Auth and PostgREST were
tested on disposable local fixtures.

**Release verdict — blocked.** Staging acceptance, a hosted CI run, an approved
credential incident response and independent production cron evidence remain
open. Workstream G cleared the production dependency audit. The existing
null-expiry population and unverified organization accounts
require owner review before production data changes.

## Workstreams

- **A · BLOCKED on external security gates.** Baseline and remote comparison are documented. Environment files are ignored and the example file is preserved. Credentials from the reported archive are tracked for owner-led rotation.
- **B · VERIFIED locally.** Added a bounded lease, cursor, structured logs and transactional escalation delivery. The built route processed authorized requests against disposable Supabase. Workstream I removed the earlier native five-minute declaration after the owner confirmed Hobby. Production scheduler selection and heartbeat evidence remain open.
- **C · VERIFIED locally.** Signup ignores role metadata. Authenticated donor enrollment and Pending organization applications are available. Existing verified organization access, administrator approval and direct-mutation denial were exercised on disposable fixtures.
- **D1 · VERIFIED locally.** Read-time 56-day interval is used by both matching RPCs and donor acceptance. Profile display uses the same UTC calendar-day threshold. Verification, availability, compatibility and emergency opt-in checks remain in force.
- **D2 · VERIFIED locally.** Night matching uses a configurable IANA zone, with Asia/Dhaka for missing or invalid values. Tests cover midnight, boundary hours and a daylight saving transition.
- **D3 · VERIFIED locally for new requests.** Explicit deadlines and approved 24-hour/4-hour fallbacks are enforced in PostgreSQL. Expiry and outreach invalidation commit together. Existing null expiry records await operational review.
- **E · VERIFIED locally.** Withdrawal, requester cancellation, replacement acceptance, review-only on-the-way inactivity, match-bound completion and private-contact revocation were exercised. Independent PostgreSQL sessions verified concurrent acceptance and completion versus inactivity.
- **F · IMPLEMENTED and locally exercised.** Database types regenerate from the migrated schema and are used by server, browser and middleware clients. GitHub Actions separates the application, embedded database and native concurrency checks. Hosted CI has yet to run for the candidate commit.
- **G · VERIFIED locally.** Next.js 16.5.0 Active LTS, React 19.2.9, Zod 4.6.7 and the resolved Next.js PostCSS 8.5.23 passed the production audit. Async Next.js request APIs, the Supabase cookie proxy, form validation and ESLint were migrated. The build, smoke checks and all five formerly skipped legacy cases passed. The candidate is ready for owner review and staging approval. [Verification](VERIFICATION.md#workstream-g--dependency-security-remediation)
- **H · VERIFIED locally, hosted CI BLOCKED.** Application candidate `4bedaf0cc2da4eb776805aa2716b2447b145972a` is committed on `chore/phase-0-stabilization`. The exact staged application tree and 21 reachable history commits had zero Gitleaks findings. The Node 22 verification and isolated build and smoke checks passed. Hosted CI awaits Vercel Git-link confirmation and explicit branch-push approval. Staging project identifiers and production cutover rehearsal remain open. [Release verification](VERIFICATION.md#workstream-h--release-candidate-verification)
- **I · VERIFIED locally, push and hosted CI BLOCKED.** Candidate commit `2274710e0a1cb98fee7732cdeb77ebf0a9070d19` blocks automatic Vercel Git deployments for the stabilization branch and removes the Hobby-incompatible cron declaration. The repository workflow passed the fixture-only review. Vercel root settings and server-side push hooks remain unverified. The stabilization branch was not pushed, so there is no candidate workflow run. Staging inventory and Free capacity are unconfirmed. [Workstream I verification](VERIFICATION.md#workstream-i--safe-push-and-hosted-ci)

## Migrations

1. `0017_phase0_account_onboarding.sql` sets the signup default, constrains donor enrollment, records applications and grants approved organization roles.
2. `0018_phase0_live_donor_eligibility.sql` shares the donation interval across regular matching, emergency matching and acceptance.
3. `0019_phase0_request_expiry.sql` derives deadlines and processes overdue requests.
4. `0020_phase0_donor_coordination.sql` implements coordination recovery and outreach closure under database locks.
5. `0021_phase0_cron_coordination.sql` adds an overlap lease and persisted progress cursor.
6. `0022_phase0_coordination_contact.sql` scopes contact and confirms completion against the original match.
7. `0023_phase0_escalation_delivery.sql` publishes escalations and notifications transactionally, serializes organization responses and reconciles legacy open events.

## Changes by area

- Signup, account onboarding, role grants, verification services and Supabase cookie handling.
- Request create/edit/cancel, donor withdrawal, requester review and completion, matching, notifications and the cron route.
- Generated database definitions, package lockfile, local Inter build asset dependency, fixture runner, integration tests and GitHub Actions.
- Repository instructions, local setup and deployment documentation.

## Next action

The owner conditionally approved the CI-only push. Confirm that every linked Vercel project honors the branch exclusion and that no push hook bypasses it, then push only `chore/phase-0-stabilization` and monitor the exact revision in GitHub Actions. Staging discovery, credential rotation and controlled cutover remain separate. The [deployment checklist](DEPLOYMENT_CHECKLIST.md#hosted-ci-push-gate) lists the exact dashboard checks and branch refspec.

## File inventory

The list below records the Phase 0 A–F worktree before Workstream G.

- `.env.example`
- `.eslintrc.json`
- `.github/workflows/phase0-ci.yml`
- `.gitignore`
- `AGENTS.md`
- `ARCHITECTURE.md`
- `docs/phase-0/DECISIONS.md`
- `docs/phase-0/DEPLOYMENT_CHECKLIST.md`
- `docs/phase-0/EXECUTION_PLAN.md`
- `docs/phase-0/PROGRESS.md`
- `docs/phase-0/VERIFICATION.md`
- `package.json`
- `package-lock.json`
- `README.md`
- `scripts/generate-database-types.mjs`
- `src/app/(auth)/actions.ts`
- `src/app/(donor)/actions.ts`
- `src/app/(requester)/account-onboarding/actions.ts`
- `src/app/(requester)/account-onboarding/OrganizationApplicationForm.tsx`
- `src/app/(requester)/account-onboarding/page.tsx`
- `src/app/(requester)/actions.ts`
- `src/app/(requester)/requests/[id]/page.tsx`
- `src/app/(requester)/requests/page.tsx`
- `src/app/api/cron/escalate/route.ts`
- `src/app/layout.tsx`
- `src/components/forms/BloodRequestForm.tsx`
- `src/components/forms/ConfirmDonationButton.tsx`
- `src/components/forms/ConfirmDonorRecoveryButton.tsx`
- `src/components/forms/DonorMatchActions.tsx`
- `src/components/forms/RegisterForm.tsx`
- `src/components/layout/RequesterShellHeader.tsx`
- `src/lib/constants/roles.ts`
- `src/lib/donors/eligibility.ts`
- `src/lib/matching/scoring.ts`
- `src/lib/requests/statusRules.ts`
- `src/lib/supabase/middleware.ts`
- `src/lib/supabase/server.ts`
- `src/middleware.ts`
- `src/services/authService.ts`
- `src/services/bloodBankService.ts`
- `src/services/bloodRequestService.ts`
- `src/services/donorService.ts`
- `src/services/escalationService.ts`
- `src/services/inventoryService.ts`
- `src/services/matchingService.ts`
- `src/services/matchResponseService.ts`
- `src/services/organizationApplicationService.ts`
- `src/services/verificationService.ts`
- `src/types/database.ts`
- `src/types/domain.ts`
- `supabase/.gitignore`
- `supabase/config.toml`
- `supabase/migrations/0017_phase0_account_onboarding.sql`
- `supabase/migrations/0018_phase0_live_donor_eligibility.sql`
- `supabase/migrations/0019_phase0_request_expiry.sql`
- `supabase/migrations/0020_phase0_donor_coordination.sql`
- `supabase/migrations/0021_phase0_cron_coordination.sql`
- `supabase/migrations/0022_phase0_coordination_contact.sql`
- `supabase/migrations/0023_phase0_escalation_delivery.sql`
- `tests/donorResponse.test.ts`
- `tests/escalation.test.ts`
- `tests/hardening.test.ts`
- `tests/integration/localSupabaseFixture.ts`
- `tests/integration/phase0.db.test.ts`
- `tests/integration/phase0.native.mjs`
- `tests/integration/phase0.supabase.test.ts`
- `tests/integration/phase0Bootstrap.sql`
- `tests/integration/phase0Fixture.ts`
- `tests/integration/phase10b.db.test.ts`
- `tests/integration/README.md`
- `tests/matching.test.ts`
- `tests/phase0Cron.test.ts`
- `tests/phase0Session.test.ts`
- `tests/phase10aSecurity.test.ts`
- `tests/phase10bSecurity.test.ts`
- `tests/phase11bFoundation.test.ts`
- `vercel.json`
- `vitest.config.ts`

## Local checkpoints

1. **Atomic application candidate** `4bedaf0cc2da4eb776805aa2716b2447b145972a`. The 94 reviewed paths include the overlapping A–G application, dependency, migration and CI changes and H's TCP health probe adjustment. The application tree was verified before committing.
2. **Release documentation** follows the application commit and records its SHA, the test evidence and approval gates. The two-commit branch is the proposed hosted CI push target.

## Workstream G file inventory

- `.eslintrc.json` (removed)
- `.github/workflows/phase0-ci.yml`
- `docs/phase-0/DECISIONS.md`
- `docs/phase-0/DEPLOYMENT_CHECKLIST.md`
- `docs/phase-0/EXECUTION_PLAN.md`
- `docs/phase-0/PROGRESS.md`
- `docs/phase-0/VERIFICATION.md`
- `eslint.config.mjs`
- `next.config.mjs`
- `package-lock.json`
- `package.json`
- `scripts/smoke-built-app.mjs`
- `src/app/(auth)/login/page.tsx`
- `src/app/(requester)/account-onboarding/OrganizationApplicationForm.tsx`
- `src/app/(requester)/requests/[id]/page.tsx`
- `src/components/forms/DonorMatchPopup.tsx`
- `src/components/forms/FindBloodSearchForm.tsx`
- `src/components/ui/Modal.tsx`
- `src/hooks/useGeolocation.ts`
- `src/lib/a11y/useFocusTrap.ts`
- `src/lib/supabase/server.ts`
- `src/middleware.ts` (removed)
- `src/proxy.ts`
- `src/schemas/auth.schema.ts`
- `src/schemas/bloodRequest.schema.ts`
- `src/schemas/donor.schema.ts`
- `src/schemas/inventory.schema.ts`
- `src/services/authService.ts`
- `src/services/bloodBankService.ts`
- `src/services/bloodRequestService.ts`
- `src/services/donorService.ts`
- `src/services/escalationService.ts`
- `src/services/hospitalService.ts`
- `src/services/inventoryService.ts`
- `src/services/matchResponseService.ts`
- `src/services/notificationService.ts`
- `src/services/organizationApplicationService.ts`
- `src/services/verificationService.ts`
- `tests/integration/README.md`
- `tests/integration/run-full-supabase.mjs`
- `tests/organizationProfile.test.ts`
- `tests/phase10aSecurity.test.ts`
- `tests/phase11cAuthUi.test.ts`
- `tests/phase11cPublicUi.test.ts`
- `tsconfig.json`
