# OBS-30 Atomic Booking Transitions Implementation Plan


**Goal:** Add the canonical JWT-authenticated `booking-transition` command with actor authorization, PostgreSQL compare-and-set concurrency, exactly one booking event, and the required mobile contract.

**Architecture:** A thin Deno Edge Function validates the public `{ bookingId, expectedStatus, to }` payload and derives the actor from the bearer JWT. It invokes a service-role-only PostgreSQL RPC whose single transaction checks the actor, performs `UPDATE ... WHERE status = expected_status`, writes one `booking_events` row, and stores an idempotent response using the existing `idempotency_keys` columns. Mobile callers pass the status they actually observed.

**Tech Stack:** Supabase PostgreSQL migrations/RLS/triggers, Deno Edge Functions, `@supabase/supabase-js`, Expo TypeScript, pgTAP and `dblink` for database integration tests.

**Spec:** `docs/planificacion/specs/2026-10-08-obs-30-atomic-booking-transitions-design.md`

## Global Constraints

- Public payload remains exactly `{ bookingId: string; expectedStatus: BookingStatus; to: BookingStatus }`.
- Actor identity is derived only from the verified JWT; no client payload actor fields are trusted.
- `transition_booking` is executable only by `service_role`.
- `validate_booking_transition()` remains installed and active.
- A successful transition writes exactly one `booking_events` row in the same transaction.
- A stale/conflicting transition changes neither `bookings` nor `booking_events`.
- No OTP, payment, ledger, refund, dispute, or notification behavior is added.
- No new product dependency is added; files must respect the repository's 250-line and 60-line limits where applicable.
- Every final code change includes a `CHANGELOG.md` entry and passes `make verify` where the environment permits.

## Review Focus

- A client-supplied `actorId` or role must be rejected and never reach the RPC as authority — Edge Function request test.
- A booking that changes between observation and command must yield 409 with no event — SQL stale-state test.
- Two distinct idempotency keys racing on one expected status must produce one update and one event — committed-fixture `dblink` race test.
- A same-key retry must return the stored response only when its actor, endpoint, and request hash match the existing schema — SQL idempotency tests.
- The mobile provider request must forward the queried `requested` status instead of fabricating it after another read — client type/query test and typecheck.

### Task 1: Add failing Edge Function contract tests

**Files:**
- Create: `supabase/functions/booking-transition/index.ts`
- Create: `supabase/functions/tests/booking-transition.test.ts`

**Interfaces:**
- `createBookingTransitionHandler(deps?)` returns `(request: Request) => Promise<Response>` for test injection.
- The production handler verifies `Authorization`, obtains `actorId` from Auth, and calls `transitionBooking(input)` with `{ bookingId, expectedStatus, to, actorId, idempotencyKey }`.
- The response envelope is `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.

- [ ] **Step 1: Write the failing Deno tests** for valid forwarding, payload identity-field rejection (400), missing/invalid JWT (401), `BOOKING_NOT_FOUND` (404), `BOOKING_FORBIDDEN` (403), `INVALID_TRANSITION` and `BOOKING_STATE_CONFLICT` (409), and unknown RPC errors (500). Assert the injected RPC receives the JWT-derived actor and never a body actor.
- [ ] **Step 2: Run the focused tests to verify they fail for the missing handler.**

  Run: `deno test --allow-env --allow-net supabase/functions/tests/booking-transition.test.ts`

  Expected: FAIL because the handler and its exported test seams do not exist yet.

- [ ] **Step 3: Implement the minimal handler** in `supabase/functions/booking-transition/index.ts`: strict JSON validation for the three public fields, reject identity fields, verify the bearer token with Supabase Auth, require `Idempotency-Key`, call the RPC through a service-role client, map only stable error codes, and return sanitized envelopes. Support `OPTIONS` and reject non-POST methods without exposing SQL text.
- [ ] **Step 4: Run the focused tests and confirm all HTTP cases pass.**

  Run: `deno test --allow-env --allow-net supabase/functions/tests/booking-transition.test.ts`

- [ ] **Step 5: Commit the Edge boundary and tests.**

  Commit: `feat: add booking transition edge command`

### Task 2: Add failing database transition tests with committed fixtures

**Files:**
- Create: `supabase/tests/booking-transition.sql`
- Modify: `supabase/config.toml` only if required by the test runner

**Interfaces:**
- Tests call `public.transition_booking(uuid, uuid, booking_status, booking_status, text)` as service-role-equivalent SQL.
- Fixture setup and teardown run through a dedicated `dblink` connection and commit before any assertion or race connection starts.

- [ ] **Step 1: Write pgTAP tests** for provider `requested -> accepted`, provider `requested -> rejected`, wrong actor role, invalid graph jump, stale expected status, missing booking, terminal booking, conflict immutability, successful exactly-one event, and service-role-only execution.
- [ ] **Step 2: Add the concurrency test** so the setup connection inserts a committed booking and participants, then two separately named `dblink` connections call the RPC with the same `expected_status` and different idempotency keys at the same time. Assert exactly one successful result, one `BOOKING_STATE_CONFLICT`, final status equal to the winner's target, and exactly one event. The test must not place fixtures in the surrounding pgTAP transaction.
- [ ] **Step 3: Add idempotency tests against the actual schema** (`key` primary key; `profile_id`, `endpoint`, `request_hash`, `response`, `status`, `created_at`, `expires_at`): same-key/same-request returns the stored successful response without a second event; same key with changed actor/input returns conflict; stored response status and booking/event state are asserted together.
- [ ] **Step 4: Run the DB test before the migration.**

  Run: `supabase test db`

  Expected: FAIL because `transition_booking` is not yet defined. If Supabase CLI or Docker is unavailable, record that exact limitation and continue the test-first implementation; do not claim the DB suite passed.

### Task 3: Implement the atomic RPC migration

**Files:**
- Create: `supabase/migrations/20261008100000_obs30_atomic_booking_transition.sql`

**Interfaces:**
- Create `public.transition_booking(p_booking_id uuid, p_actor_id uuid, p_expected_status public.booking_status, p_to public.booking_status, p_idempotency_key text)` returning the updated booking fields needed by the command response.
- Revoke execution from `PUBLIC`, `anon`, and `authenticated`; grant only to `service_role`.

- [ ] **Step 1: Implement idempotency lookup using only existing columns.** Serialize the key with a transaction-scoped advisory lock; compare `profile_id`, `endpoint`, and `request_hash`; return the stored response only for an exact retry; reject mismatches without touching a booking.
- [ ] **Step 2: Implement participant and actor-matrix checks** using `client_id` and `provider_id`, with stable exceptions `BOOKING_NOT_FOUND`, `BOOKING_FORBIDDEN`, and `INVALID_TRANSITION`. Keep cancellation available to either participant for `requested`, `accepted`, `in_progress`, and `completion_requested` only.
- [ ] **Step 3: Implement the CAS update** with `WHERE id = p_booking_id AND status = p_expected_status RETURNING ...`. Raise `BOOKING_STATE_CONFLICT` when no row is returned. Do not perform a separate status read to decide whether the update wins.
- [ ] **Step 4: Insert exactly one `booking_events` row** after the successful UPDATE and before storing the final response. Use the old expected status, target status, verified actor, and a non-secret payload. Leave `validate_booking_transition()` as the trigger defense.
- [ ] **Step 5: Store the final response in `idempotency_keys`** with the existing `request_hash`, `response`, `status = 'completed'`, `profile_id`, `endpoint = 'booking-transition'`, and timestamps. Because all statements are in one function transaction, an event failure rolls back the booking and idempotency row together.
- [ ] **Step 6: Run the DB suite and confirm the full pgTAP/concurrency assertions pass.**

  Run: `supabase test db`

- [ ] **Step 7: Commit the migration and database tests.**

  Commit: `feat: enforce actor-scoped atomic booking transitions`

### Task 4: Update the mobile command contract and observed-status callers

**Files:**
- Modify: `src/lib/commands.ts`
- Modify: `src/api/client.ts`
- Modify: `src/api/types.ts`
- Modify: `src/api/bookings-api.ts`
- Modify: `src/features/booking/queries.ts`
- Modify: `src/features/maestro/queries.ts`
- Modify: `src/app/(app)/reserva/[id].tsx`
- Modify: `src/app/(app)/(maestro)/solicitudes.tsx`

**Interfaces:**
- `Commands["booking-transition"]` requires `expectedStatus: BookingStatus`.
- `ConfirmCompletionInput` is `{ bookingId: string; expectedStatus: BookingStatus }`.
- `respondJobRequest` input is `{ requestId: string; expectedStatus: BookingStatus; action: "accept" | "reject" }`.
- `JobRequest` exposes the queried `status: BookingStatus`; the query selects and maps it rather than manufacturing it after a second read.

- [ ] **Step 1: Update types and signatures** so all TypeScript callers fail until they pass `expectedStatus`.
- [ ] **Step 2: Update `confirmCompletion`** to send the status displayed by the booking detail query and update the screen mutation call to pass `b.status`.
- [ ] **Step 3: Update job-request query and UI** to select/map `status`, then pass `s.status` to accept/reject mutations. The existing `.eq("status", "requested")` remains a read filter, not a fabricated post-read precondition.
- [ ] **Step 4: Run typecheck to verify the contract has no missing callers.**

  Run: `npm run lint && npx tsc --noEmit`

- [ ] **Step 5: Commit the mobile contract changes.**

  Commit: `feat: send observed booking status with transitions`

### Task 5: Document, verify, and review the branch

**Files:**
- Modify: `CHANGELOG.md`
- Modify: `GUIA_DESARROLLO.md` only if the command/verification architecture needs a concise repository rule update

- [ ] **Step 1: Add a concrete OBS-30 changelog entry** naming the public contract, actor matrix, service-role RPC, CAS behavior, exactly-one event rule, and 409 conflict behavior.
- [ ] **Step 2: Run the full available verification.**

  Run: `make verify`

  Expected: lint, strict typecheck, and limits pass. Run `deno test --allow-env --allow-net supabase/functions/tests/booking-transition.test.ts` separately. Run `supabase test db` separately when CLI/Docker are available and report it honestly otherwise.

- [ ] **Step 3: Run `git diff --check` and inspect `git status --short --branch`.**
- [ ] **Step 4: Execute `revisión de código` against the complete uncommitted diff and fix every Must fix finding before reporting.**
- [ ] **Step 5: Perform a final requirement checklist** covering files, migration, Edge Function, contract, actor matrix, CAS, HTTP 409 mapping, concurrency winner, booking events, tests, environment limits, WEB compatibility, diff check, and status. Do not merge or push.

