
# Phase 0 verification log

## Baseline

- `git status -sb`, branch/history, staged and unstaged diffs, tracked files and cron configuration history were inspected. GitHub `main` returned `e61ec15`. The stabilization branch was created locally without a commit or push.
- `vercel.json` was added in `06ca4fa` and deleted in `e61ec15`. The latter commit only deletes the cron declaration and contains no reason for the removal.
- Baseline runtime was Node 25.2.1, npm 11.6.2 and the original committed npm lockfile. CI uses Node 22.
- Baseline `npm ci --no-audit --no-fund` exited 0 after retrying the installation with network access. The sandboxed attempt exited 1. Baseline typecheck and lint each exited 0. Unit tests exited 1 with 809 passed and two failures caused by the missing `vercel.json`.
- The original Next.js 14.2.15 build exited 0 with fixture configuration after its Google Fonts request was allowed. It emitted an inherited ESLint plugin conflict because the archived checkout was nested under the working repository. The independent baseline lint command had passed.
- `.env.local` was present and ignored. Its contents were left unread. The tracked environment inventory contained only `.env.example`. A filename-only scan for selected private key and token signatures found no matches outside ignored artifacts. This was a limited local check and the reported archive remains an incident item.

## Database checks

- A fresh default Supabase CLI start initially failed at migration 0003 with SQLSTATE 42704 because PostGIS had been installed outside `extensions`. A scratch project first provisioned PostGIS in `extensions` and then applied all migrations 0001–0023 with `supabase@2.76.8 migration up --local`, exit 0. Legacy migration files were preserved.
- `npm run test:integration` against loopback Auth and REST returned exit 0 with 34 passed and five explicitly skipped legacy cases. The 34 successes include 24 embedded database tests, seven live Phase 0 Auth and REST tests, and three live legacy grant checks.
- `npm run test:db:native -- --docker` returned exit 0. Two native PostgreSQL/PostGIS scenarios verified one accepted winner and one completed donation despite concurrent inactivity. An initial native run exposed a missing test-fixture location. The corrected seed populated the required field.
- Supabase’s TypeScript generator ran successfully against the migrated embedded schema. The existing browser and cookie-based clients use the generated types. The shared PostGIS fixture executes all migrations and compiles their SQL.

## Final local application checks

- `npm ci --no-audit --no-fund` exited 0 and installed 452 packages from the final lockfile.
- `npm run typecheck`, `npm run lint`, and `npm run db:types -- --check` each exited 0.
- `npm test -- --reporter=dot` exited 0 with 828 tests passed across 41 files. Unit discovery is scoped to the repository tests so ignored build fixtures do not get collected.
- The isolated Next.js 14.2.35 production build with test-only config exited 0 and completed all 34 page-generation entries. Inter is served from the lockfile dependency. The earlier sandbox build failed when resolving Google Fonts, and local bundling removed that build-time dependency.
- The built Next.js application smoke test exited 0 against disposable Supabase. The cron endpoint returned 503 with missing configuration, 401 for invalid authorization, and 200 for authorized GET and POST. The same check verified the login page and that anonymous onboarding redirects to login. An initial smoke attempt exposed an unauthenticated rendering error on the new onboarding route. The page now uses the existing redirect guard before querying applications, and the rebuilt route passed.
- The CI YAML parsed with application, database and native concurrency jobs. `git diff --check` exited 0. Windows Git emitted line-ending notices during diff inspection.
- Final `npm audit --omit=dev` exited 1. npm reported critical Next.js and high Zod and Next-transitive PostCSS findings. A targeted source-map-js update removed its high-severity finding. The registry’s suggested remaining remediations require major Next.js and Zod upgrades.
- Both disposable database stacks were stopped after testing. The isolated Next.js processes exited after the smoke checks.

## External status

No staging or production migration, scheduler edit, credential rotation, deployment,
GitHub push or pull request was performed. Hosted CI and the production cron
heartbeat require independent evidence for the approved candidate.


## Workstream G · Dependency Security Remediation

### Baseline and selected releases

The branch was `chore/phase-0-stabilization` at `e61ec15`. The worktree contained 78 existing changed paths and the index was empty. The baseline `npm audit --omit=dev --json` exited 1 with three affected packages and 31 underlying advisory identifiers. npm classified Next.js critical and Zod and Next.js’s transitive PostCSS high.

- `bloodconnect → next` moved from 14.2.35 to 16.5.0. `bloodconnect → next → postcss` moved from 8.4.31 to 8.5.23. The direct development PostCSS dependency remains 8.5.28. [Next.js 16.5.0 release](https://github.com/vercel/next.js/releases/tag/v16.5.0)
- `bloodconnect → zod` moved from 3.25.76 to 4.6.7.
- React and React DOM moved from 18.3.1 to 19.2.9. React declarations moved from 18.3.31 to 19.2.18, and React DOM declarations moved from 18.3.7 to 19.2.7.
- ESLint moved from 8.57.1 to 9.39.5, and `eslint-config-next` moved from 14.2.35 to 16.5.0. TypeScript 5.9.3, Supabase SSR 0.12.7 and Supabase JS 2.115.0 stayed in place. The selected ESLint line and peer-range limitation are recorded in [Decisions](DECISIONS.md).

### Advisory applicability and patch evidence

The ranges below are the npm audit entries that matched the installed baseline. Patch releases come from the linked GitHub Advisory Database pages. Some registry ranges lag the published fix. Next.js 16.5.0, its PostCSS 8.5.23 dependency and Zod 4.6.7 cover the listed fixes. Applicability is based on the repository configuration, with deployment-dependent exposure called out explicitly.

- **GHSA-9g9p-9gw9-jx7f · CVE-2025-59471.** npm baseline range `>=10.0.0 <15.5.10`. Advisory patch releases `15.5.10`, `16.1.5`. Self-hosted remote image optimization. The logo is an unoptimized local SVG and remote patterns are absent. [Advisory](https://github.com/advisories/GHSA-9g9p-9gw9-jx7f)
- **GHSA-h25m-26qc-wcjf.** npm baseline range `>=13.0.0 <15.0.8`. Advisory patch releases `15.0.8`, `15.1.12`, `15.2.9`. Applicable RSC request path. The site uses App Router and server components. [Advisory](https://github.com/advisories/GHSA-h25m-26qc-wcjf)
- **GHSA-ggv3-7p47-pfv8 · CVE-2026-29057.** npm baseline range `>=9.5.0 <15.5.13`. Advisory patch releases `16.1.7`, `15.5.13`. Rewrite-dependent. The repository has no rewrites. [Advisory](https://github.com/advisories/GHSA-ggv3-7p47-pfv8)
- **GHSA-3x4c-7xq6-9pq8 · CVE-2026-27980.** npm baseline range `>=10.0.0 <15.5.14`. Advisory patch releases `16.1.7`, `15.5.14`. Self-hosted image cache. The logo bypasses optimization and production hosting still requires confirmation. [Advisory](https://github.com/advisories/GHSA-3x4c-7xq6-9pq8)
- **GHSA-q4gf-8mx6-v5v3.** npm baseline range `>=13.0.0 <15.5.15`. Advisory patch releases `15.5.15`, `16.2.3`. Applicable server component request path. [Advisory](https://github.com/advisories/GHSA-q4gf-8mx6-v5v3)
- **GHSA-8h8q-6873-q5fj.** npm baseline range `>=13.0.0 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. Applicable server component request path. [Advisory](https://github.com/advisories/GHSA-8h8q-6873-q5fj)
- **GHSA-3g8h-86w9-wvmq · CVE-2026-44572.** npm baseline range `>=12.2.0 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. Redirect-cache behavior is conditional on the edge/cache setup. The proxy refreshes cookies and route handlers own authorization. [Advisory](https://github.com/advisories/GHSA-3g8h-86w9-wvmq)
- **GHSA-ffhc-5mcf-pf4q · CVE-2026-44581.** npm baseline range `>=13.4.0 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. CSP nonce dependent. No nonce wiring is present in application code. [Advisory](https://github.com/advisories/GHSA-ffhc-5mcf-pf4q)
- **GHSA-vfv6-92ff-j949 · CVE-2026-44582.** npm baseline range `>=13.4.6 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. Relevant RSC cache surface. Impact depends on the hosting cache behavior. [Advisory](https://github.com/advisories/GHSA-vfv6-92ff-j949)
- **GHSA-gx5p-jg67-6x7h · CVE-2026-44580.** npm baseline range `>=13.0.0 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. No beforeInteractive scripts with user-controlled input were found. [Advisory](https://github.com/advisories/GHSA-gx5p-jg67-6x7h)
- **GHSA-h64f-5h5j-jqjh · CVE-2026-44577.** npm baseline range `>=10.0.0 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. Default image endpoint surface remains relevant. The app's logo bypasses it. [Advisory](https://github.com/advisories/GHSA-h64f-5h5j-jqjh)
- **GHSA-c4j6-fc7j-m34r · CVE-2026-44578.** npm baseline range `>=13.4.13 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. No Next.js WebSocket upgrade handler is configured. [Advisory](https://github.com/advisories/GHSA-c4j6-fc7j-m34r)
- **GHSA-wfc6-r584-vfw7 · CVE-2026-44576.** npm baseline range `>=14.2.0 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. Relevant RSC response and cache surface. [Advisory](https://github.com/advisories/GHSA-wfc6-r584-vfw7)
- **GHSA-36qx-fr4f-26g5 · CVE-2026-44573.** npm baseline range `>=12.2.0 <15.5.16`. Advisory patch releases `15.5.16`, `16.2.5`. Pages Router and i18n prerequisite is absent. BloodConnect uses App Router. [Advisory](https://github.com/advisories/GHSA-36qx-fr4f-26g5)
- **GHSA-m99w-x7hq-7vfj · CVE-2026-64641.** npm baseline range `>=13.0.0 <15.5.21`. Advisory patch releases `15.5.21`, `16.2.11`. Applicable. Public and authenticated flows submit Server Actions. [Advisory](https://github.com/advisories/GHSA-m99w-x7hq-7vfj)
- **GHSA-89xv-2m56-2m9x · CVE-2026-64649.** npm baseline range `>=14.1.1 <15.5.21`. Advisory patch releases `15.5.21`, `16.2.11`. Custom-server deployment prerequisite is absent from the repository. [Advisory](https://github.com/advisories/GHSA-89xv-2m56-2m9x)
- **GHSA-68g3-v927-f742 · CVE-2026-64648.** npm baseline range `>=13.0.0 <15.5.21`. Advisory patch releases `15.5.21`, `16.2.11`. Relevant request/response cache boundary. No explicit cache for body-bearing handlers was found. [Advisory](https://github.com/advisories/GHSA-68g3-v927-f742)
- **GHSA-4633-3j49-mh5q · CVE-2026-64647.** npm baseline range `>=13.0.0 <15.5.21`. Advisory patch releases `15.5.21`, `16.2.11`. Relevant request/response cache boundary. No explicit cache for body-bearing handlers was found. [Advisory](https://github.com/advisories/GHSA-4633-3j49-mh5q)
- **GHSA-4c39-4ccg-62r3 · CVE-2026-64646.** npm baseline range `>=13.0.0 <15.5.21`. Advisory patch releases `15.5.21`, `16.2.11`. Edge Server Action runtime is absent from the application configuration. [Advisory](https://github.com/advisories/GHSA-4c39-4ccg-62r3)
- **GHSA-p9j2-gv94-2wf4 · CVE-2026-64645.** npm baseline range `>=12.0.0 <15.5.21`. Advisory patch releases `15.5.21`, `16.2.11`. No rewrite destination takes input from the request. [Advisory](https://github.com/advisories/GHSA-p9j2-gv94-2wf4)
- **GHSA-955p-x3mx-jcvp · CVE-2026-64643.** npm baseline range `>=13.0.0 <15.5.21`. Advisory patch releases `15.5.21`, `16.2.11`. Applicable internal Server Function surface. Database and action authorization remain required. [Advisory](https://github.com/advisories/GHSA-955p-x3mx-jcvp)
- **GHSA-p293-qw3h-jr36 · CVE-2026-75604.** npm baseline range `>=13.4.0 <15.5.24`. Advisory patch releases `15.5.24`, `16.3.3`. Windows self-hosting is relevant to local runs. The planned Vercel target has no configured Windows custom host. [Advisory](https://github.com/advisories/GHSA-p293-qw3h-jr36)
- **GHSA-2xp9-vwfh-vxw4.** npm baseline range `>=10.0.0 <15.5.24`. Advisory patch releases `15.5.24`, `16.3.3`. AVIF optimization exposure is conditional. The repository does not configure AVIF output. [Advisory](https://github.com/advisories/GHSA-2xp9-vwfh-vxw4)
- **GHSA-2464-fhr4-w9xw.** npm baseline range `>=10.0.0 <=15.5.27`. Advisory patch releases `15.5.28`, `16.4.1`. SVG optimization exposure is conditional. The local SVG logo is explicitly unoptimized and SVG optimization is not enabled. [Advisory](https://github.com/advisories/GHSA-2464-fhr4-w9xw)
- **GHSA-p3m5-59mp-jv5r · CVE-2026-94482.** npm baseline range `>=13.0.0 <=15.5.27`. Advisory patch releases `15.5.28`, `16.4.1`. Applicable Server Action surface. [Advisory](https://github.com/advisories/GHSA-p3m5-59mp-jv5r)
- **GHSA-pc58-hwjq-p385 · CVE-2026-119348.** npm baseline range `<15.5.28`. Advisory patch releases `16.4.5`, `15.5.29`. Self-hosted raw fetched-response forwarding prerequisite is absent from repository handlers. [Advisory](https://github.com/advisories/GHSA-pc58-hwjq-p385)
- **GHSA-qx2v-qp2m-jg93 · CVE-2026-41305.** npm baseline range `<8.5.10`. Advisory patch releases `8.5.10`. Build-time CSS is controlled by the repository. No user-CSS stringify path was found. [Advisory](https://github.com/advisories/GHSA-qx2v-qp2m-jg93)
- **GHSA-6g55-p6wh-862q · CVE-2026-45623.** npm baseline range `<8.5.11`. Advisory patch releases `8.5.12`. Build-time CSS is controlled by the repository. No user-CSS source-map ingestion path was found. [Advisory](https://github.com/advisories/GHSA-6g55-p6wh-862q)
- **GHSA-fxqj-rqcc-2cmp · CVE-2026-69153.** npm baseline range `<8.5.22`. Advisory patch releases `8.5.23`. Build-time CSS is controlled by the repository. No user-CSS source-map ingestion path was found. [Advisory](https://github.com/advisories/GHSA-fxqj-rqcc-2cmp)
- **GHSA-r28c-9q8g-f849 · CVE-2026-73646.** npm baseline range `<8.5.17`. Advisory patch releases `8.5.18`. Build-time CSS is controlled by the repository. No user-CSS source-map ingestion path was found. [Advisory](https://github.com/advisories/GHSA-r28c-9q8g-f849)
- **GHSA-mrhx-c7xc-m3w5 · CVE-2023-54404.** npm baseline range `<4.6.6`. Advisory patch releases `4.6.6`. Schemas process untrusted input. No constrained array, map or set was found in production schemas. Upgrade removes the affected library path. [Advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)


### Regression and release evidence

- `npm ci --no-audit --no-fund` under Node 22.23.5 and npm 11.6.2 exited 0 and installed 453 packages from the final lockfile.
- `npm run typecheck`, `npm run lint` and `npm run db:types -- --check` exited 0. The initial upgrade typecheck exposed the React 19 ref shape and a test using private Zod internals. The first lint run exposed synchronous state updates in three effects. The migration preserves focus handling, geolocation and the match queue without suppressing lint rules.
- `npm test -- --reporter=dot` exited 0 with 828 passed in 41 files, including nine cron unit tests. An initial test run exposed a positive rejection-reason fixture whose ID was invalid under Zod 4 UUID validation. The test now uses a valid UUID and still asserts both reason outcomes.
- `npm run test:db` exited 0 with 24 passes. The embedded tests covered both donor candidate queries, withdrawal and re-matching, contact revocation, inactivity, completion, expiry and escalation delivery.
- The local Supabase CLI 2.76.8 replayed migrations 0001–0023 successfully on a dedicated fixture with PostGIS in `extensions`. All seven Phase 0 migration files matched their pre-Workstream G hashes. The RLS, grants and existing RPC contracts remain in the same migrations.
- `npm run test:db:native -- --docker` exited 0 with two passing scenarios on native PostgreSQL 17/PostGIS. Independent sessions verified one accepted winner and one recorded donation during concurrent completion and inactivity.
- `npm run test:integration:all -- --reporter=dot` exited 0 under Node 22.23.5 with 39 passes and zero skips. This includes 24 embedded, seven Phase 0 live and eight legacy live cases. The five formerly skipped cases exercised the accepted-match unique index, the dual-accept race through REST, incompatible acceptance, an inventory adjustment below zero, and duplicate completion. The fixture runner can reproduce this coverage on a new disposable stack. The local Supabase test project was stopped after verification.
- The isolated Next.js 16.5.0 Turbopack production build exited 0. It compiled the proxy, the cron route and the dynamic request routes. The first build inferred the parent checkout as its root. The explicit Turbopack root removed that warning in the rebuilt fixture.
- `node scripts/smoke-built-app.mjs <isolated-build-directory>` exited 0. The built application returned 503 without a cron secret, 401 for invalid authorization and 200 for authenticated GET and POST. The same smoke verified anonymous onboarding protection, the authenticated login redirect, owner access through asynchronous dynamic route parameters, and denial of another requester’s contact details.
- Both `npm audit --omit=dev` and the post-install `npm audit --omit=dev --json` returned zero production vulnerability findings. The CI YAML contains three jobs on Node 22 and a high/critical production audit gate. Hosted CI awaits an approved candidate push.
- `git diff --check` exited 0. The index remains empty. The branch contains uncommitted Phase 0 A–G work and the baseline comparison identified no unrelated additions.

## Workstream H · Release candidate verification

- Preflight found `chore/phase-0-stabilization` at `e61ec1558fae22712da6465beda1c0fad45cee1c`, an empty index and 99 approved changed paths. `git ls-remote` returned the same SHA for `main` and no stabilization branch. GitHub repository metadata was available. Vercel project linkage, team plan, scheduler and staging projects were unavailable for direct inspection.
- Gitleaks 8.30.1 ran with 100% redaction in a network-disabled container with read-only input. The history scan covered 21 commits reachable from local refs and exited 0 with zero findings. The candidate-source copy and exact staged application tree each exited 0 with zero findings. The tracked inventory uses a sanitized `.env.example`. Ignored local environment files were excluded and left unread. The scan covers the local tree and reachable history and does not establish the safety of the previously shared archive, remote-only history or external systems.
- On Node 22.23.5, `npm ci --no-audit --no-fund` exited 0 and installed 453 packages. `npm run typecheck`, `npm run lint` and `npm run db:types -- --check` each exited 0. `npm test -- --reporter=dot` exited 0 with 828 passes in 41 files and zero skips. `npm audit --omit=dev --audit-level=high` exited 0 with zero findings.
- `npm run test:db -- --reporter=dot` exited 0 with 24 passes and zero skips. Supabase CLI 2.76.8 replayed 0001–0023 into a new local project with PostGIS in `extensions`. `npm run test:integration:all -- --reporter=dot` exited 0 with 39 passes in three files and zero skips, including the 24 embedded cases, seven live Auth/REST cases and eight legacy live cases.
- `npm run test:db:native -- --docker` exited 0 with two passing native PostgreSQL 17/PostGIS scenarios after the test container was ready on TCP. Earlier setup attempts omitted the container or reached its temporary init server via Unix socket. The hosted job now checks readiness on TCP so the temporary init server cannot satisfy the health probe.
- The workflow YAML parsed with `push` and `pull_request` triggers, `contents: read`, Node 22 in three jobs, lockfile installs, a production audit gate, application and build checks, embedded SQL and type drift, and PostgreSQL concurrency. Full Auth/REST is a separate local and staging gate. The workflow has no external deployment or migration steps and uses fixture values. The hosted result requires an approved branch push.
- The review checked the signup trigger and role grants, verified organization authorization, database-side eligibility, expiry, match-bound completion, contact authorization, cron lease and transactional escalation, async Supabase cookie refresh, Next.js proxy and Zod schemas. The exact staged application inventory contained 94 reviewed paths. `git diff --cached --check` passed. Migrations 0001–0016 are unchanged. The schema transition preserves legacy RPC signatures, and the [cutover plan](DEPLOYMENT_CHECKLIST.md#controlled-cutover) addresses legacy coordination writes and staging rehearsal.
- The isolated Node 22 production build and `node scripts/smoke-built-app.mjs <isolated-build-directory>` both exited 0. The built server returned 503 for a missing cron secret, 401 for invalid authorization and 200 for authorized GET and POST. The smoke also exercised the session cookie proxy, anonymous onboarding redirect, authenticated login redirect, dynamic request ownership and private-contact denial. The disposable Supabase and native PostgreSQL fixtures were stopped after verification.
- The verified application checkpoint is `4bedaf0cc2da4eb776805aa2716b2447b145972a`. No GitHub push, deployment, staging or production write, or credential rotation was executed.
