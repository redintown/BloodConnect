
# Phase 0 execution plan

Baseline is Git `e61ec15` on the dedicated `chore/phase-0-stabilization` branch. Phase 0 uses the existing web entry points, Supabase schema and services.

1. Inventory Git, deployment configuration, dependency lockfile, local credentials by filename, and baseline checks.
2. Apply additive onboarding, donation interval, expiry, recovery and cron migrations on a disposable database.
3. Update signup and approval, matching, requester and donor UI, and the cron entry point.
4. Run application checks, embedded SQL fixtures, native database concurrency tests and generated type drift checks.
5. Review staging and production steps with the owner using the deployment checklist.

## Workstream G · Dependency Security Remediation

1. Confirm the Phase 0 worktree and capture the production audit before changing the lockfile.
2. Select an actively maintained Next.js line and compatible React, Zod and lint versions. Verify each production advisory against the resolved graph.
3. Adapt App Router request APIs, the Supabase cookie bridge, React form and UI behavior, and ESLint. Keep Phase 0 SQL and workflow policies intact.
4. Run the reproducible install, application checks, database and Auth/REST regressions, native races, type generation, isolated build and smoke tests.
5. Record release gates and the proposed local commit structure. Use separate staging and production approvals and checkout configurations.

## Workstream H · Release candidate and hosted CI

1. Review the complete candidate against `e61ec15`, including old application calls against the migrated schema. Record the deployment window and rollback constraints.
2. Scan all locally reachable Git history and the exact candidate source with redacted Gitleaks. Keep ignored local credentials outside the scan copy and release archive.
3. Re-run the Node 22 suite against disposable services, review the CI YAML and stage the approved inventory. Record the local buildable checkpoint.
4. Confirm Vercel branch behavior with the owner before requesting a hosted CI push. Obtain separate approval for staging, any pull request, credential rotation and production changes.

## Workstream I · Deployment safeguard and hosted CI

1. Compare the clean checkpoint and all migration Git objects with the Phase 0-H application commit.
2. Add the exact stabilization-branch Vercel deployment rule and remove the native cadence that Hobby cannot run. Recheck cron route authentication, the repository configuration and all GitHub workflows.
3. Verify the linked Vercel project roots and external hooks before applying conditional push authorization. After clearance, push only the stabilization ref and verify its remote SHA.
4. Observe the GitHub Actions run for the pushed SHA and record job outcomes. Use read-only project discovery for staging and keep all deployment and migration approvals separate.

The following records explain the approved policies, actual command results, remaining delivery gates and rollback steps.

- [Decisions](DECISIONS.md)
- [Progress and engineering report](PROGRESS.md)
- [Verification](VERIFICATION.md)
- [Deployment checklist](DEPLOYMENT_CHECKLIST.md)
