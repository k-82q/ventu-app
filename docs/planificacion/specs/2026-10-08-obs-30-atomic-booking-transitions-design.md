# OBS-30 — Atomic booking transitions by actor

## Purpose

Implement the canonical backend command that changes a booking status without trusting
client-supplied identity or state. A successful command must authorize the authenticated
participant, compare the observed status atomically, update the booking, and append exactly
one audit event in the same PostgreSQL transaction.

The public request contract is:

```ts
{
  bookingId: string;
  expectedStatus: BookingStatus;
  to: BookingStatus;
}
```

`actorId`, profile flags, provider IDs, and roles are never accepted from the request body.

## Existing model

- `profiles.id` is the same UUID as `auth.users.id`.
- `bookings.client_id` and `bookings.provider_id` reference `profiles.id`.
- Authenticated participants may read their bookings through RLS, but clients have no direct
  INSERT, UPDATE, or DELETE policy on `bookings` or `booking_events`.
- `public.validate_booking_transition()` is a `BEFORE UPDATE OF status` trigger that validates
  the state graph. It remains unchanged as defense in depth.
- `booking_events` is append-only from the client perspective. No existing trigger writes a
  booking event, so OBS-30 writes the event inside the canonical RPC.
- Mobile and WEB both invoke the `booking-transition` Edge Function. Their public payload is
  identical and the existing command layer supplies an `Idempotency-Key` header.

## Architecture

### Edge Function

`supabase/functions/booking-transition/index.ts` is a thin HTTP boundary. It:

1. handles CORS and accepts POST only;
2. validates `bookingId`, `expectedStatus`, and `to`;
3. verifies the bearer JWT with Supabase Auth and obtains the user UUID;
4. reads the existing `Idempotency-Key` header;
5. calls the service-role-only `public.transition_booking` RPC, passing the verified UUID as
   its internal `p_actor_id` argument;
6. maps stable database error codes to sanitized HTTP responses.

The service-role key never leaves the Edge Function. The payload parser rejects unknown
identity fields such as `actorId`, `userId`, `providerId`, or `roles` instead of ignoring them.

### PostgreSQL RPC

A new migration creates this internal operation:

```sql
public.transition_booking(
  p_booking_id uuid,
  p_actor_id uuid,
  p_expected_status public.booking_status,
  p_to public.booking_status,
  p_idempotency_key text
)
```

Execution is revoked from `public`, `anon`, and `authenticated`, and granted only to
`service_role`. The function is `SECURITY DEFINER` with a fixed empty `search_path` and fully
qualified object names.

The function validates, in order:

1. the booking exists;
2. `p_actor_id` is its client or provider;
3. `(p_expected_status, p_to)` belongs to the current state graph;
4. that participant has the actor role required for that transition.

It then performs the compare-and-set:

```sql
update public.bookings
set status = p_to
where id = p_booking_id
  and status = p_expected_status
returning ...;
```

Zero updated rows raises `BOOKING_STATE_CONFLICT`. The existing state-machine trigger still
runs on the winning UPDATE. After a successful UPDATE, the same function inserts one
`booking_events` row with `type = 'booking_status_changed'`, the verified actor, and the exact
from/to statuses. Any raised exception rolls back both writes.

Idempotency uses the existing `idempotency_keys` table. A transaction-scoped advisory lock on
the key serializes retries of the same command. Reusing a key with the same actor, endpoint,
and request returns the stored response; reusing it for different input raises a conflict.
Different keys do not serialize the booking: PostgreSQL's conditional UPDATE determines the
single winner.

## Actor matrix

| Actor | Expected status | Target status |
|---|---|---|
| Provider assigned to the booking | `requested` | `accepted` |
| Provider assigned to the booking | `requested` | `rejected` |
| Provider assigned to the booking | `accepted` | `in_progress` |
| Provider assigned to the booking | `in_progress` | `completion_requested` |
| Client who owns the booking | `completion_requested` | `completed` |
| Either booking participant | `requested` | `cancelled` |
| Either booking participant | `accepted` | `cancelled` |
| Either booking participant | `in_progress` | `cancelled` |
| Either booking participant | `completion_requested` | `cancelled` |

`completed`, `rejected`, and `cancelled` are terminal. An authenticated participant attempting
a graph-valid transition reserved for the other actor receives 403. A transition outside the
graph receives 409.

## HTTP semantics

All responses use the existing command envelope:

```ts
{ ok: true, data: BookingTransitionResult }
{ ok: false, error: { code: string, message: string } }
```

| Status | Meaning |
|---|---|
| 400 | Malformed JSON, missing/invalid fields, forbidden identity fields, or missing idempotency key |
| 401 | Missing or invalid authentication |
| 403 | Authenticated actor is not a participant or lacks the required actor role |
| 404 | Booking does not exist |
| 409 | Stale expected status, invalid/terminal transition, or idempotency-key mismatch |
| 500 | Unexpected failure, with no internal SQL message exposed |

The successful response contains the updated booking fields required by the existing clients.

## Client changes

- `src/lib/commands.ts` makes `expectedStatus: BookingStatus` mandatory for
  `booking-transition`.
- `confirmCompletion` receives the status displayed by the detail query and forwards it; it
  does not fetch a fresh status to manufacture the precondition.
- `respondJobRequest` receives the `requested` status already observed in each request row and
  forwards it. `JobRequest` gains that observed booking status if needed to keep the boundary
  explicit.
- Hooks and screens pass their query result's status into the mutation input.

No direct booking UPDATE is introduced in the application.

## Tests

### Edge Function tests

Deno unit tests exercise the real request parser and response mapping with injected Auth/RPC
boundaries. They cover valid forwarding, identity-field rejection, missing authentication,
forbidden actor mapping, invalid transition mapping, stale-status mapping, missing booking,
and unexpected-error sanitization.

### Database integration tests

`supabase/tests/booking-transition.sql` uses pgTAP fixtures for a client, provider, outsider,
and bookings in each relevant state. It proves:

- provider `requested -> accepted` and `requested -> rejected`;
- a participant using the wrong actor role is rejected;
- an invalid graph jump is rejected;
- stale expected status, missing booking, and terminal status are rejected;
- rejected/conflicting calls do not change the booking or add an event;
- a successful call adds exactly one event with the correct actor and statuses;
- RPC execution is unavailable to `anon` and `authenticated`;
- two independent database connections racing from the same expected status and using
  different idempotency keys produce one success, one conflict, one final status change, and
  one event.

The concurrency case uses asynchronous `dblink` connections, not two sequential calls.

The repository gains explicit Edge and DB test commands. Edge tests run with the installed
Deno runtime. Database tests require Supabase CLI plus a running local Docker engine; if those
remain unavailable, the tests stay committed but are reported as not executed.

## Documentation and compatibility

`CHANGELOG.md` records OBS-30, the public contract, actor matrix, CAS behavior, and audit event.
`GUIA_DESARROLLO.md` is updated only to reflect the new backend command and its verification command.

The public contract is exactly the WEB contract:

```ts
{ bookingId, expectedStatus, to }
```

The Edge Function derives the actor from the JWT and keeps `p_actor_id` internal. The RPC
signature also accepts the idempotency key already supplied by both command clients. No WEB
payload change is required.

## Out of scope

OBS-30 does not generate or validate OTPs, change payment or confirmation status, write ledger
entries, release funds, issue refunds, open disputes, send notifications, or add general
permission-discovery APIs. Those effects remain in their dedicated commands.
