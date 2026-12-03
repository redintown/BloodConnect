
# BloodConnect database integration tests

## Embedded PostgreSQL and native concurrency

- `npm run test:db` applies every migration to a disposable PGlite/PostGIS instance. It exercises the actual SQL, using a small Auth schema and API-role fixture.
- `npm run db:types` regenerates `src/types/database.ts` from the same verified schema using Supabase’s TypeScript generator. `npm run db:types -- --check` checks for drift.
- `npm run test:db:native` expects `psql` and a new empty PostgreSQL/PostGIS database called `bloodconnect_phase0_test` on `127.0.0.1`. Set the ordinary `PG*` connection variables for that disposable database. The test replays migrations before opening independent PostgreSQL sessions.
- The native suite can also run in a dedicated Docker container with `npm run test:db:native -- --docker`. Start the container with `docker run --detach --rm --name bloodconnect-phase0-native -e POSTGRES_PASSWORD=local-fixture postgis/postgis:17-3.5`, then stop that specific container after testing. The Docker runner creates the named fixture database inside the container.

## Local Supabase Auth and REST

Use Supabase CLI 2.76.8 and Docker. Prepare a scratch working directory with a
`supabase` subdirectory and a copy of this repository’s `supabase/config.toml`.
Choose a unique fixture project ID and unused local ports. Keep signup enabled
and email confirmation disabled for the fixture suite.

1. Start the scratch stack with `npx supabase@2.76.8 start --workdir <fixture>` before copying migrations.
2. Enable PostGIS in `extensions` through `docker exec <fixture-db-container> psql -U postgres -v ON_ERROR_STOP=1 -c 'CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;'`.
3. Copy `supabase/migrations` into the scratch stack and run `npx supabase@2.76.8 migration up --workdir <fixture> --local`. The earlier migration files expect PostGIS functions in `extensions`.
4. Supply the fixture URL and keys in process environment and run `npm run test:integration`. The HTTP suites accept loopback only. Use the disposable Auth service and keep fixture keys out of command output.

```sh
RUN_DB_INTEGRATION=1
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54421
NEXT_PUBLIC_SUPABASE_ANON_KEY=<local-fixture-public-key>
SUPABASE_SERVICE_ROLE_KEY=<local-fixture-service-key>
```

The Phase 0 HTTP tests create their own disposable Auth users. The older Phase
10B integration tests always run grant checks when enabled. To run all five
legacy cases in the same suite, use `npm run test:integration:all` with the
disposable environment above. The runner seeds separate requests and accounts,
passes the test IDs and fixture JWT in process memory, and leaves the data for
the fixture database to discard at shutdown.

For manually seeded scenarios, the legacy suite accepts these variables.

- Unique index scenario uses `BC_IT_UNIQUE_REQUEST_ID`, `BC_IT_UNIQUE_MATCH_A_ID`, and `BC_IT_UNIQUE_MATCH_B_ID`.
- Concurrent acceptance uses a separate matching request and `BC_IT_MATCH_A_ID`, `BC_IT_MATCH_B_ID`, `BC_IT_DONOR_USER_A`, and `BC_IT_DONOR_USER_B`.
- Incompatible acceptance uses `BC_IT_INCOMPAT_MATCH_ID` and `BC_IT_INCOMPAT_DONOR_USER`.
- Inventory uses `BC_IT_INVENTORY_OWNER_JWT` for a fixture hospital with an empty A+ inventory.
- Duplicate completion uses `BC_IT_COMPLETED_REQUEST_ID` and `BC_IT_COMPLETED_REQUESTER_ID` for a fixture with one completed donation.

## Built application smoke

Build from an isolated source copy on Node 22 with the disposable Supabase URL
and public key. Keep local environment files out of that copy. With the same
fixture variables in process environment, run `node scripts/smoke-built-app.mjs
<isolated-build-directory>`. It starts the built server on loopback, checks
cron authentication, signs in fixture users, checks the requester redirect and
protected request details, and stops the server.
