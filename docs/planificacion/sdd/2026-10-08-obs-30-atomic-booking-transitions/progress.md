# SDD ledger — plan: docs/planificacion/plans/2026-10-08-obs-30-atomic-booking-transitions.md

Setup: Native execution selected; the helper scripts could not run because `/bin/bash` is unavailable on this Windows host. The ledger is maintained manually with the same task and verification contract.

Pre-flight shared interfaces:
- Task 1 → Task 3: Edge Function forwards `{ bookingId, expectedStatus, to, actorId, idempotencyKey }` to the RPC; migration must expose the exact five-argument signature and stable error codes.
- Task 2 → Task 3: pgTAP calls the five-argument RPC and asserts service-role-only grants, CAS, event, idempotency, and concurrency behavior; migration must satisfy those assertions.
- Task 3 → Task 4: RPC/Edge returns the updated booking result while mobile only relies on `id` for cache invalidation; no client-side actor or status read is introduced.
- Task 4 → Task 5: final verification and changelog cover all changed callers and test commands.

Ruling: use manual ledger/task execution because the prescribed shell scripts require `/bin/bash`, which is absent; the repository's PowerShell and Deno tooling remain available.

Task 1: RED `deno test --node-modules-dir=manual --allow-env --allow-net supabase/functions/tests/booking-transition.test.ts` first failed because the handler module was absent; after implementation, the same command passed 8/8.

Task 2: `supabase test db` could not run because the Supabase CLI is not installed. The pgTAP suite is committed with fixtures created and committed through a separate dblink setup session before the two race connections.

Task 3: Ruling: exclude `supabase/` from the Expo `tsconfig` and typecheck Edge/Deno files with Deno — the existing TypeScript project has no Deno globals/import resolution, so including Edge Functions made the app typecheck fail for toolchain reasons rather than product types; cost if wrong: CI must run the separate Deno test/typecheck command.

Task 3: migration and pgTAP/dblink suite implemented. DB execution remains unavailable because `supabase` is not installed and Docker is not running; Deno Edge tests pass 8/8 and Expo typecheck passes.

Task 4: `npm run lint` completed with 11 pre-existing max-lines warnings and 0 errors; `npx tsc --noEmit` passed. All mobile transition callers now pass observed `expectedStatus`.

Task 5: `make verify` could not run because `make`/bash are unavailable. Equivalent `npm run lint`, `npx tsc --noEmit`, Deno Edge tests, PowerShell limits check, and `git diff --check` were run directly.

Final: fix identity-field bypass — added a failing snake_case payload test, rejected `actor_id`/`p_actor_id`/related variants, then Deno suite passed 9/9.

Final review: self-review (no subagent tool) — reviewed the complete origin/master...HEAD flow and fixed the only confirmed diff-check finding. No Critical or Important findings remain. DB runtime remains unverified because Supabase CLI/Docker are unavailable.

Corrective review: reproduced the Supabase/PostgREST plain-object error shape, then updated the shared extractor; all five known RPC codes now map to their controlled HTTP status and unknown errors remain sanitized. Deno Edge tests pass 10/10.

Corrective review: moved every fixture-writing transition in the pgTAP suite to autocommit dblink sessions. The pgTAP transaction now only reads fixture tables (apart from the intentionally denied grant check), so the external cleanup does not wait on row locks held by that transaction; the two-connection race remains unchanged. This DB behavior is implemented but could not be executed locally because Supabase CLI, Docker, and psql are unavailable.
