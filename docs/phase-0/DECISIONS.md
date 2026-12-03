
# Phase 0 decisions

## Approved on 3 December 2026

- Keep an explicit `required_by` as the expiry. Without one, use creation time plus 24 hours for a standard request or 4 hours for an emergency. Existing null expiry records require operational review before backfill. Pending request edits use the original creation time.
- Release an accepted match after 30 minutes of inactivity before travel is marked. If the donor is already marked as on the way, send one review alert per accepted match after 60 minutes. The requester can end the match after verifying with the donor or hospital that no donation happened and none is planned. Completion remains available during review.
- Allow voluntary withdrawal of an accepted donor immediately. A withdrawal once travel is marked opens a review. An elapsed request deadline leads to expiry after the active coordination is safely released.
- Preserve requester cancellation from Pending or Matching. Re-match from the reopened request using the existing Find matching donors action. Prior closed matches remain excluded. Eligible emergency escalation resumes on the next eligible cron pass.

## Implementation decisions

- Default all new accounts to Requester. An authenticated account can enroll as a donor. Hospital and blood bank applications create Pending profiles in the existing tables. An administrator’s verification grants the corresponding role within the same transaction. Existing roles are preserved.
- Evaluate the existing 56-day interval at read and acceptance time on the UTC calendar day. Null donation dates retain their existing treatment. The stored flag remains for database compatibility and current decisions use the live result. The interval represents application policy and requires the usual medical eligibility checks.
- Score the night window from 20:00 inclusive to 06:00 exclusive in `MATCHING_TIME_ZONE`. The default and invalid-zone fallback is `Asia/Dhaka` because requests and organizations have no authoritative stored IANA zone. The scoring weight is unchanged.
- Use in-app notifications and database transactions for recovery and escalation. Where prior outcomes may be ambiguous, the requester’s confirmation names the original match. Starting another match remains a requester action after recovery.
- Restore the historic five-minute Vercel configuration. Selecting the production scheduler depends on plan eligibility and owner confirmation of any existing scheduler.
- Use Node 22 in CI. The existing Supabase client lock required a compatible SSR release to use generated types. Next.js was patched within 14.x. The official support policy classifies 14.x as unsupported, so a supported-version migration remains a separate production security decision.

## Workstream G · Authorized dependency migration

- Select Next.js 16.5.0 from Active LTS. The 15.x maintenance window ends on 31 January 2027. Select React and React DOM 19.2.9 to support the App Router and React 19 form APIs, and Zod 4.6.7 to cover the collection-validation advisory. Next.js resolves its own patched PostCSS 8.5.23. [Next.js support policy](https://nextjs.org/support-policy) · [Next.js 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16) · [Zod 4 migration guide](https://zod.dev/v4/changelog)
- Retain TypeScript 5.9.3, Supabase SSR 0.12.7 and the resolved Supabase JS 2.115.0 client. Await Next.js cookies before constructing each request-scoped client. The proxy keeps the existing session refresh and matcher, and role enforcement stays in services, layouts and PostgreSQL.
- Keep CI on Node 22 LTS. The package requires Node 22.18 or later for the existing TypeScript-based type generation script. Verify locally with Node 22.23.5. Next.js itself requires Node 20.9 or later, and the Supabase JS release requires Node 22 or later. [Node release lines](https://nodejs.org/en/about/previous-releases) · [Next.js installation requirements](https://nextjs.org/docs/app/getting-started/installation)
- Use the Next.js 16 flat ESLint config with ESLint 9.39.5. The bundled import, JSX accessibility and React plugins declare peer support through ESLint 9. Their peer ranges block ESLint 10 in this stack. ESLint 9 is an unsupported development-tool exception to revisit when the plugins gain compatible peer ranges. Keep the Core Web Vitals rules and fix the reported React effect issues. [Next.js ESLint configuration](https://nextjs.org/docs/app/api-reference/config/eslint)
- Add a high/critical production audit gate to CI. Keep deployment, credential rotation and database writes subject to the existing approvals.

## Workstream H · Release decisions

- Keep the Phase 0 application, CI, dependencies and seven migrations in one buildable commit. Record that commit in a follow-up documentation checkpoint so the source SHA stays stable.
- Apply the database first during a controlled cutover. Pause the old cron and drain legacy coordination and onboarding writes during migration and app promotion. Resume one scheduler after the replacement is active and checked.
- Treat unverified Git auto-deployment as a push blocker. Confirm that the stabilization branch cannot deploy to production or create a preview tied to production Supabase. Hosted CI can follow the owner's branch-only push approval.

## Workstream I · Vercel Hobby and branch-only CI

- The owner confirmed Vercel Hobby and Supabase Free. Replace the native five-minute declaration with the sole rule `git.deploymentEnabled["chore/phase-0-stabilization"] = false`. Unspecified branches retain their default Git deployment behavior. The authenticated cron endpoint remains available for a separately approved scheduler. [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration) · [Hobby cron limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
- The branch-only push is conditionally authorized. It remains gated by connected-project roots and external hook confirmation because the repository rule applies to Vercel Git deployments from its effective configuration root. It cannot establish what other automation the remote repository invokes.
