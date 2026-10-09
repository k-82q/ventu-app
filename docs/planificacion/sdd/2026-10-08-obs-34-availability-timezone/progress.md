# SDD ledger — plan: docs/planificacion/plans/2026-10-08-obs-34-availability-timezone.md
Execution: Native; user explicitly prohibited commits.
Pre-flight: Task 1 produces the RPC row shape consumed by Task 2; names and types match the spec.
Pre-flight: Task 2 produces the exact contract documented by Task 3; names and types match the spec.
Ruling: Preserve current availability CRUD columns and add generated weekly ranges — avoids breaking existing writers — cost if wrong: a future writer may need the generated column added to its generated types.
Ruling: Slot cadence equals service duration — no separate granularity was approved — cost if wrong: product may later need a distinct cadence column.
Task 1: complete (migration/tests written; DB command attempted → Supabase CLI unavailable, Docker unavailable)
Task 2: complete (TypeScript/lint gates run; Deno suite 10/10)
Task 3: complete (backend contract/changelog written; no commit per user instruction)
Final review: self-review (fresh reviewer dispatch failed because the reviewer hit the account usage limit)
Corrective review: granted `availability_week_span` to `authenticated` and `service_role`; added authenticated RLS insert/update coverage through committed dblink sessions; moved successful availability fixtures off the pgTAP transaction; added active-booking timezone-change protection and service-duration snapshot coverage.
Final: Ruling: keep catalog next-slot RPC calls per provider for MVP — it preserves one server authority with the existing provider response and avoids a second batch contract; cost if wrong: category pages make N RPC reads and should gain a batch RPC at higher provider counts.
Final gates: `npm exec tsc -- --noEmit` PASS; `npm run lint` PASS with 11 pre-existing max-lines warnings; `scripts/check_limits.sh` PASS; Deno OBS-30 10/10 PASS; `git diff --check` PASS.
Database gate: `supabase test db` NOT RUNNABLE — Supabase CLI missing and Docker daemon unavailable; pgTAP/dblink tests remain prepared in `supabase/tests/availability-timezone.sql`.
Corrective gates: TypeScript PASS; lint PASS with the same 11 pre-existing warnings; limits PASS; `git diff --check` PASS; OBS-30 Deno suite 10/10 PASS. revisión final review found no remaining concrete defects in the changed contract; PostgreSQL remains the only unexecuted gate.
Final concurrency correction: changed booking validation to `FOR SHARE OF pp`; added committed dblink races for booking-first and timezone-first ordering, including validation against the post-wait timezone and cleanup.
Final fixture correction: moved the 90-minute snapshot booking to `2030-01-14 12:00:00+00` (09:00 America/Santiago), inside the continuous Monday 09:00–13:00 window, with an explicit conversion assertion.
