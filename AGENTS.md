
# BloodConnect repository instructions

- Preserve the existing Next.js App Router and service architecture. Check Git status before changes and keep unrelated work intact.
- Keep authorization in server services and PostgreSQL. Bind mutations to the authenticated actor, preserve RLS, and keep service credentials server-only.
- Add forward-only Supabase migrations. Keep previously applied migrations intact. Run schema changes on disposable fixtures and regenerate database types with `npm run db:types`.
- Document changes and observed results in `docs/phase-0`. Run typecheck, lint, unit tests, database fixtures and a build as applicable.
- Keep eligibility, expiry and donor inactivity policies owner-approved. Coordinate replacement only after the existing active donor has withdrawn, timed out before travel, or been confirmed unavailable after travel.
- Obtain explicit approval for production database and Vercel changes, credential rotation, pushes, pull requests and deployments. Use sanitized examples and keep real credentials out of exports, test fixtures and logs.
