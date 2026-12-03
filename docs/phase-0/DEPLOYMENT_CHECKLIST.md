
# Phase 0 deployment checklist

## Release gates

- Obtain approval for staging or production writes, credential rotation, any GitHub push or pull request, and the Vercel deployment. Record the target project references and Vercel team/project ownership.
- Confirm GitHub Actions succeeds for the exact candidate commit. Validate test signup with email confirmation enabled, requester and donor session refresh, organization approval and existing organization access in staging.
- In Supabase, verify backups and recovery access. Check Database → Extensions for PostGIS in the `extensions` schema and review migration history through 0016 before deploying 0017–0023. Run the database inspection on staging first.
- In a read-only review, count existing active requests with null expiry, existing accepted/on-the-way matches, and unverified owners holding organization roles. Review aging cases with operators before applying any remediation. Preserve existing users and requests unless remediation is separately approved.
- Require a clean production dependency audit on the candidate. The approved Phase 0-G upgrades cover Next.js, Zod and the PostCSS path bundled by Next.js. Recheck advisories before release. [Next.js support policy](https://nextjs.org/support-policy)
- Verify production scheduling in Vercel. The owner confirmed Hobby and the candidate contains no native cron declaration. Open Cron Jobs and Runtime Logs to inventory existing schedules. Choose one scheduler under separate approval and verify its real heartbeat. A five-minute native schedule requires a compatible plan. [Vercel Cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
- Ensure the production Vercel environment has the project URL, public Supabase key, server secret key, public site URL, cron secret and optional matching timezone. Confirm target ownership and URL through the dashboard.

## Local release checks

Use the exact candidate checkout on Node 22 LTS. The disposable build uses test-only Supabase credentials and configuration.

```sh
npm ci --no-audit --no-fund
npm run typecheck
npm run lint
npm test
npm run test:db
npm run test:db:native -- --docker
npm run test:integration:all
npm run db:types -- --check
npm audit --omit=dev --audit-level=high
git diff --check
npm run build
```

The native and live integration commands require the disposable stacks described in the [integration guide](../../tests/integration/README.md). Run the build and `node scripts/smoke-built-app.mjs <isolated-build-directory>` with the same fixture URL and public key.

## Hosted CI push gate

The owner conditionally authorized a CI-only push. Clear the remaining external checks before using that authorization.

- In Vercel, use the team switcher and project list. Open **Settings → Git** on each project connected to `redintown/BloodConnect`. Record the project name, Git repository and production branch, and confirm `chore/phase-0-stabilization` is excluded from deployment. In **Settings → Build and Deployment**, confirm the Root Directory resolves to the repository root containing the reviewed `vercel.json`. If a project uses another root or configuration, obtain an owner-applied exclusion for this exact ref on that project before the push. [Vercel project settings](https://vercel.com/docs/project-configuration/project-settings) · [Branch deployment controls](https://vercel.com/docs/project-configuration/git-configuration)
- In Vercel **Settings → Git → Deploy Hooks** and **Integrations**, and GitHub **Settings → Webhooks** and **GitHub Apps**, confirm no custom push consumer can deploy or migrate a hosted database from this ref. Check organization-level integrations if they can receive its push events. Share hook or app names and branch filters only. Never share a hook URL or credential. [Vercel Git settings](https://vercel.com/docs/project-configuration/git-settings)
- After confirmation, push only the named branch. Match its remote SHA to the hosted Actions run. Opening a PR requires separate approval.

```sh
git push --set-upstream origin refs/heads/chore/phase-0-stabilization:refs/heads/chore/phase-0-stabilization
```

## Staging isolation requirements

- Discovery depends on authenticated access. In the Vercel project list, check all relevant teams for a distinct staging project or isolated environment. In [Supabase Projects](https://supabase.com/dashboard/projects), review all Free organizations where the owner has Owner or Administrator access. Record project names, references and active status. Verify whether fewer than two Free projects are active across those organizations. Paused projects do not consume the allowance. Stop before creating resources. [Supabase Free project limits](https://supabase.com/docs/guides/platform/billing-on-supabase)
- Confirm a dedicated Supabase project and a separate Vercel project or a deployment environment with independently verified isolation. Record project identifiers and scopes only. Keep the preview URL and all keys separate from production. Verify from the server and built client that each Supabase URL belongs to staging. Keep production exports, project keys and fixtures from real users outside staging.
- For a fresh Supabase project, verify PostGIS is installed in `extensions` before replaying migration 0003. Apply every pending migration in order. An existing staging database should have a reconciled migration history and a backup before applying the remaining migrations.
- Use synthetic accounts for all five roles. Enable email confirmation and configure staging-only Site URL and redirect allowlists. Use a mail sandbox or recipient-allowlisted transport and controlled inboxes. Keep SMS, WhatsApp and push credentials unset. Run donor withdrawal, stale completion rejection, escalation and contact checks with in-app notifications addressed only to fixture users.
- Verify that requester and donor roles cannot self-assign privileged roles or use protected RPCs. Verify hospital and blood-bank approval by a seeded staging administrator, role-gated access, RLS denials, matching and terminal contact revocation. Exercise authenticated cron manually against staging-only data while automated scheduling is disabled or confirmed isolated.
- Record the database recovery point and the previous staging deployment. Rehearse pausing the test scheduler, rolling the app forward or back to a compatible deployment, and recovering the fixture database if needed.

## Staging deployment commands · approval required

Use a staging checkout and a staging Vercel project. Confirm that its preview environment variables point to the approved staging Supabase project. Record the staged commit and the authorized project identifiers before any write. Use Supabase CLI 2.76.8 and the owner’s reviewed Vercel CLI.

```sh
npx supabase@2.76.8 link --project-ref <approved-staging-supabase-ref>
npx supabase@2.76.8 migration list --linked
npx supabase@2.76.8 db push --dry-run
npx supabase@2.76.8 db push
vercel link --project <approved-staging-vercel-project> --scope <approved-staging-vercel-scope>
vercel deploy
```

After staging deployment, verify the role onboarding and email confirmation flows, protected request details, donor withdrawal and completion, organization escalation, RLS, and cron authorization with fixture accounts. Use the hosted CI result and an owner-reviewed staging sign-off to approve the production candidate.

## Production deployment commands · separate approval required

Use a fresh, separately linked production checkout at the approved SHA. Confirm the backups, resolved security gates, credentials, approved scheduler, and production Supabase and Vercel identifiers. The production build must use production-scoped values because public configuration is compiled into the client bundle.

### Controlled cutover

- The migrations preserve legacy table and RPC signatures. Old registration stops assigning donor and organization roles after 0017. New role onboarding and completion require the new RPCs. The 0019 index takes a normal write-conflicting lock while it builds. Rehearse the migration with staging-size synthetic data before sizing the production window.
- The legacy worker writes events and notifications separately and does not participate in the new lease. The legacy completion call uses a request ID without binding the match. A legacy deployment can also reissue matching to a donor whose old match has closed. Before migration, pause and drain existing cron, legacy manual escalation, and onboarding and coordination writes. Ensure old deployment URLs or stale clients cannot keep performing those writes after traffic moves. Read-only availability in that window depends on the approved routing setup.
- Review accepted and on-the-way requests before starting the candidate worker. Its first pass can act on historical timestamps. Have operators reconcile active donations or alert the affected coordination teams under the approved procedures. Require open legacy escalation counts and scheduler pause evidence before cutover.
- Apply migrations first, check the PostgREST RPC surface, promote the candidate, and verify controlled application flows. Restore one scheduler only when the new deployment owns writes. If this sequence cannot be enforced in the actual topology, stop the production cutover and keep the existing scheduler/app pairing until a maintenance plan is approved.

```sh
npx supabase@2.76.8 link --project-ref <approved-production-supabase-ref>
npx supabase@2.76.8 migration list --linked
npx supabase@2.76.8 db push --dry-run
npx supabase@2.76.8 db push
vercel link --project <approved-production-vercel-project> --scope <approved-production-vercel-scope>
vercel deploy --prod
```

## Credential incident

The owner reported a populated `.env.local` in a prior export. Treat sensitive populated entries as potentially exposed. Inspect the archive inventory in a trusted environment and restrict or remove shared copies where possible. Coordinate the following actions with the owner.

1. Inventory populated entries by category, their environments, consumers and last use. Include Supabase backend API keys, DB connection passwords and poolers, JWT signing material, cron, Vercel/GitHub/Supabase access tokens, SMTP/email/SMS/WhatsApp credentials, maps restrictions, private VAPID keys and any private key in the archive. Review the public anon key and project URL for legacy dependencies and exposure context.
2. For a newer Supabase `sb_secret_` key, create a replacement under API Keys, test it in staging, update server-only consumers, redeploy or restart them, verify admin/RPC and cron behavior, then delete the exposed key and verify it is rejected. For a legacy `service_role` JWT, migrate server consumers to secret keys and browser clients using legacy `anon` to publishable keys. Validate both flows, verify legacy usage has drained, disable legacy API keys, and revoke the legacy JWT signing secret following Supabase's compromised-key procedure. Review existing user sessions and direct JWT consumers before revocation. [Supabase API-key rotation](https://supabase.com/docs/guides/security/rotate-leaked-api-keys) · [Signing keys](https://supabase.com/docs/guides/auth/signing-keys)
3. Coordinate replacement of the cron secret in the deployed service and the selected scheduler as one approved change. Validate the new secret, reject the old one, and observe the next scheduled success. Reissue provider tokens, DB passwords, and access tokens with least privilege. Update each consumer, validate service and revoke superseded values. If signing material was exposed, plan verifier and session changes before the approved revoke.
4. Review Supabase Auth/API, Vercel Runtime Logs and affected provider audit logs for unexpected activity. Record key labels or fingerprints, consumers, verification times and revocation evidence in the incident record. Keep the actual values in the approved secret manager.

For a review archive, use `git archive --format=zip --output bloodconnect-review.zip <reviewed-commit>` after checking the committed file list. Review the archive member names before sharing it from an approved channel. Preserve `.env.example` as blank placeholders.

## Post-deploy verification

- Verify an unauthenticated request to `/api/cron/escalate` returns 401. For the authenticated check, use a secret manager or scheduler credentials with request-header logging disabled.
- Observe two real scheduled production invocations at the expected cadence. Require HTTP 200 with `outcome=success` and record UTC timestamps plus the execution IDs. An overlap skip is expected occasionally and does not count as a successful processing heartbeat.
- Configure a missing-success heartbeat alert, initially after three missed five-minute intervals, and alerts for partial failures, repeated overlaps and an increasing deferred backlog. Treat operational alert thresholds as monitoring settings.
- Verify request creation, donor response, accepted-contact visibility, completion, cancellation, recovery and org approval on controlled staging fixtures. Use owner-approved operational checks in production without creating clinical coordination traffic.

## Rollback

- Pause the active scheduler if a deployed change is unsafe. Prefer a forward fix. If switching back, keep legacy onboarding, matching recovery, completion and escalation writes paused until the data and application combination is reviewed. Keep legacy workers disabled on the migrated schema. Preserve the hardened signup trigger.
- Keep applied migrations and records intact. Use a reviewed compensating migration for future behavior changes. Coordinate backup restoration with the database owner only if data repair requires it.
- Before any rollback that affects coordination, reconcile active requests, donor contact, completed donations and notifications. Ensure operators have a single source of truth for assignments before resuming automation.
