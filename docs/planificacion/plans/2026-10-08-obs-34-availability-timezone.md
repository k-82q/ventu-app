# OBS-34 Availability and Timezone Implementation Plan


**Goal:** Make PostgreSQL the race-safe, timezone-aware availability authority shared by Web and mobile.

**Architecture:** One additive migration owns duration snapshots, weekly and booking exclusion constraints, DST resolution, booking validation, and the slots RPC. Existing mobile consumers switch from raw availability/device-time calculations to that RPC.

**Tech Stack:** PostgreSQL/Supabase, pgTAP/dblink, TypeScript 6, Expo SDK 57.

**Spec:** `docs/planificacion/specs/2026-10-08-obs-34-availability-timezone-design.md`

## Global Constraints

- Use migration `20261009020000_obs34_availability_timezone.sql`.
- Do not edit OBS-33 outbox/notification/device-token code.
- Do not delete or silently repair existing bookings.
- Active blocking statuses are exactly `requested`, `accepted`, `in_progress`, `completion_requested`.
- Do not add dependencies, commits, pushes, or merges.

## Review Focus

- Sunday-to-Monday wrap and overnight adjacency must not produce false overlaps.
- DST gaps must be omitted and repeated wall times must resolve to the first UTC occurrence.
- Concurrent writes must be protected by database constraints, not check-then-write code.
- Public slot reads must reveal only `available`/`booked`, never booking or customer identity.
- OBS-30 fixtures and future OBS-29 inserts must still pass through the new triggers.

---

### Task 1: Database authority and regression tests

**Files:**
- Create: `supabase/tests/availability-timezone.sql`
- Create: `supabase/migrations/20261009020000_obs34_availability_timezone.sql`
- Modify: `supabase/tests/booking-transition.sql`

**Interfaces:**
- Produces: `resolve_provider_local_time`, `provider_availability_occurrences`, `get_provider_slots`, duration/timezone columns, and exclusion constraints.
- Consumes: canonical services, availability, bookings, RLS, and OBS-30 transition behavior.

- [ ] Write pgTAP tests for every approved rule, including `dblink` races and grants, before the migration.
- [ ] Verify the new test cannot run against the old schema (missing OBS-34 columns/functions).
- [ ] Implement the migration minimally, including destructive-free preflight errors.
- [ ] Update OBS-30 fixtures with compatible weekly availability.
- [ ] Run DB tests if Supabase CLI and Docker are available; otherwise record them as prepared and unexecuted.

### Task 2: Mobile consumers use the slots authority

**Files:**
- Create: `src/api/availability-api.ts`
- Modify: `src/api/types.ts`
- Modify: `src/api/client.ts`
- Modify: `src/api/bookings-api.ts`
- Modify: `src/api/catalog-providers.ts`
- Modify: `src/app/(app)/booking/[providerId].tsx`

**Interfaces:**
- Consumes: `get_provider_slots` rows and existing `booking-create { serviceId, scheduledAt, addressId?, notes? }` command.
- Produces: `TimeSlot` with UTC/service identity and provider-local label; booking command no longer converts weekly wall time on-device.

- [ ] Add contract-focused TypeScript coverage where the existing harness permits it.
- [ ] Implement the RPC mapper and use it for booking and catalog next-slot reads.
- [ ] Pass returned `serviceId` and `startsAt` to `booking-create`.
- [ ] Format stored booking times using provider timezone.
- [ ] Run lint, typecheck, Deno tests, and file/function limits.

### Task 3: Contract documentation and final review

**Files:**
- Create: `docs/backend/obs-34-availability.md`
- Modify: `CHANGELOG.md`

**Interfaces:**
- Produces: exact Web/App RPC and migration-preflight remediation contract.

- [ ] Document schema, DST rule, RPC fields, errors, permissions, and remediation queries.
- [ ] Add the required changelog entry without touching shared build files.
- [ ] Run `revisión de código`, fix Must/Should findings with regression tests where executable, and rerun all available gates.
- [ ] Record `git diff --check`, `git status --short --branch`, and `git diff --stat`.

## Self-review

The three tasks cover every spec section. The only cross-task interface is the exact RPC row shape and the booking command payload; both are named above. No dependency or optional feature is introduced. Database execution is the only environment-dependent gate.
