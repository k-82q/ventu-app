# OBS-34 Availability and Timezone Design

## Intent

PostgreSQL is the single authority for provider availability used by Web and mobile. A booking is accepted only when its elapsed-time interval fits a weekly provider window and does not overlap another active booking. Clients consume resolved UTC slots and never infer booking rules from the browser or device timezone.

## Schema and invariants

- `provider_profiles.timezone` is a required IANA name, defaulting to `America/Santiago`. A trigger validates it against `pg_timezone_names`.
- `services.duration_minutes` is positive and defaults to 60.
- `bookings.duration_minutes` snapshots the service duration. `bookings.scheduled_end_at` is maintained server-side as `scheduled_at + duration`.
- Booking occupancy is `[scheduled_at, scheduled_end_at)`. Active statuses are `requested`, `accepted`, `in_progress`, and `completion_requested`.
- A partial GiST exclusion constraint on provider plus `tstzrange` rejects concurrent active overlaps. Terminal, rejected, and cancelled rows do not participate.
- Weekly availability accepts overnight rows (`end_time < start_time`) but rejects equal endpoints. An immutable generated `int4multirange` represents the row in Sunday-based weekly minutes, splitting Saturday-to-Sunday wraparound. A GiST exclusion constraint rejects concurrent overlaps while admitting adjacency.

## Timezone and DST

`resolve_provider_local_time(local timestamp, timezone)` validates the zone and finds UTC candidates whose round trip returns the same wall time. No candidate means a nonexistent local time and returns null. Multiple candidates mean a fall-back ambiguity; the earliest UTC candidate wins. Slot generation omits nonexistent local boundaries and later ambiguous occurrences.

Availability rows are local provider wall time. Occurrences resolve their local start and end boundaries independently. Booking inserts and schedule changes must resolve to the first valid occurrence and fit entirely inside one resolved occurrence.

## Slots contract

`get_provider_slots(p_provider_id uuid, p_service_id uuid, p_from timestamptz, p_to timestamptz)` is the shared server-side query. The range must be positive and at most 31 days, and the active service must belong to the provider.

It returns one row per service-duration increment that fits a valid occurrence:

| Field | Type | Meaning |
|---|---|---|
| `starts_at` | `timestamptz` | UTC slot start |
| `ends_at` | `timestamptz` | UTC slot end |
| `provider_timezone` | `text` | validated IANA zone |
| `local_date` | `date` | provider-local date |
| `local_weekday` | `smallint` | Sunday = 0 through Saturday = 6 |
| `local_start` | `time` | provider-local start |
| `local_end` | `time` | provider-local end |
| `duration_minutes` | `integer` | current service duration |
| `status` | `text` | `available` or `blocked` |
| `reason` | `text` | `available` or `booked`; no booking identity |

The function is a deliberately public catalog API (`anon`, `authenticated`) implemented as a hardened `SECURITY DEFINER` function because booking RLS must not reveal other customers. All other roles lose execute permission.

## Migration safety

Before either exclusion constraint is installed, the migration checks existing availability and active booking pairs and aborts with an `OBS34_PREFLIGHT_*` error when remediation is needed. It also rejects existing active bookings outside a valid provider occurrence. It never deletes or silently edits real bookings. Existing services and bookings receive the approved 60-minute default; booking duration is thereafter immutable as a snapshot.

## Client compatibility

The mobile booking flow obtains slots from the RPC, sends the returned `serviceId` and UTC `startsAt` to the existing `booking-create` command, and removes its device-time conversion. Booking labels format stored UTC using the provider timezone. Catalog “next slot” values come from the same RPC. Existing availability CRUD keeps `provider_id`, `weekday`, `start_time`, and `end_time`; overnight rows become newly valid.

## Testing

pgTAP covers overlap/adjacency, races via committed `dblink` sessions, Sunday wrap, timezone validation, Santiago DST gaps/ambiguities and round trips, defaults/snapshots, booking containment/overlap/release, slot privacy, grants, and compatibility with OBS-30 fixtures. TypeScript, lint, Deno, repository limits, `git diff --check`, and status/stat are final gates. Database tests remain explicitly unexecuted when local Supabase/Docker is unavailable.
