# OBS-61 Safe Refunds Implementation Plan


**Goal:** Add a durable, admin-only, idempotent Webpay refund command with conservative recovery and an explicitly disabled provider-payout adapter.

**Architecture:** Persist a refund intent and request hash in PostgreSQL, calculate refundable capacity under a payment row lock, call Webpay outside the transaction, then apply the response atomically. Unknown PSP outcomes are reconciled by `status` before any retry; provider payout remains internal/non-operational.

**Tech Stack:** Supabase PostgreSQL migrations/RPCs, Deno Edge Functions, existing Webpay REST client, Deno tests and pgTAP fixtures.

**Spec:** `docs/planificacion/specs/2026-10-26-obs-61-refunds-safe-design.md`

## Global Constraints

- Never execute real charges, refunds, payouts, deployments, commits or pushes.
- Never change WEB or OBS-69 behavior.
- CLP values are positive integers; no percentages or commercial deadlines are invented.
- PSP calls happen outside database transactions; unknown results are not retried automatically.
- Auth, amount, payment state, RLS and audit remain server-side.

## Review Focus

- Same idempotency key with a changed payload must be rejected, not reused.
- Concurrent refund requests must not exceed captured amount or bypass an unknown operation.
- Webpay timeout must remain recoverable without a second POST.
- A refund after payout/hold uncertainty must fail closed and leave payout non-operational.
- PSP responses must not expose token/raw payload to callers.

### Task 1: PSP adapter and pure refund policy

**Files:**
- Modify: `supabase/functions/_shared/webpay-client.ts`
- Create: `supabase/functions/payment-refund/policy.ts`
- Create: `supabase/functions/tests/payment-refund-policy.test.ts`

- [ ] Write failing tests for maximum refundable amount, partial/total validation, blocked unknown operation, and unsupported PSP partial response.
- [ ] Run the focused Deno test and confirm the expected failure.
- [ ] Add `refund(token, amount)` to the existing Webpay client and implement the documented endpoint; add pure policy functions with no database access.
- [ ] Run the focused tests and confirm they pass.

### Task 2: Durable schema and atomic RPCs

**Files:**
- Create: `supabase/migrations/20261026000100_obs61_payment_refunds.sql`
- Create: `supabase/tests/payment-refunds.sql`

- [ ] Add refund status enum/table, append-only guards, unique operation key, admin/service-role grants and safe columns.
- [ ] Add RPC to create/reuse an intent under payment lock and another RPC to apply `succeeded`, `failed` or `unknown` results atomically with audit/outbox.
- [ ] Write pgTAP coverage for authorization, empty reason, amount overflow, concurrent capacity and audit atomicity.
- [ ] Run only in an isolated Supabase test database; report unavailable tooling without claiming success.

### Task 3: Edge refund command and controlled recovery

**Files:**
- Create: `supabase/functions/payment-refund/index.ts`
- Create: `supabase/functions/tests/payment-refund.test.ts`

- [ ] Write failing handler tests for unauthorized actor, missing reason, duplicate request, total/partial refund, PSP failure, timeout/unknown, and status-based recovery.
- [ ] Implement JWT/admin validation, strict input parsing, RPC orchestration, PSP call outside transaction, and no automatic retry.
- [ ] Run focused tests and then existing payment tests.

### Task 4: Configurable non-operational payout boundary and documentation

**Files:**
- Create: `supabase/functions/payout-adapter/index.ts`
- Create: `supabase/functions/tests/payout-adapter.test.ts`
- Modify: `CHANGELOG.md`

- [ ] Write a failing test proving payout requests fail closed without an approved provider configuration.
- [ ] Implement only the internal boundary/response; do not call any external transfer API.
- [ ] Document CP decisions, exact limitations, examples and approval questions in the spec.
- [ ] Run typecheck, lint, focused Deno tests, and inspect the final diff.
