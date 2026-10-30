# OBS-74 backend moderation

The App repository is authoritative for suspension and service moderation.

## Commands

- `admin-user-suspend`: authenticated JWT plus `Idempotency-Key`; the database verifies the actor is an active administrator and rejects administrative targets. It suspends or manually reactivates client/provider profiles.
- `admin-service-active`: authenticated JWT plus `Idempotency-Key`; the database verifies the actor, service, mandatory reason, and UUID references to private `case_attachments`. External URLs are not accepted.

Both commands write append-only `admin_moderation_audit_events`. Replays return the stored response only when the request fingerprint matches.

## Enforcement

Suspended users keep read and support access, but restrictive RLS policies block direct business writes. Edge commands also check `profiles.suspended_at` before booking, transitions, OTP completion, cancellation, and checkout. OBS-86 review validation rejects reviews from suspended clients as well. Service deactivation only affects new bookings; it does not mutate existing bookings or financial records.

Administrative recovery remains a separate moderation command. No automatic appeals, cancellations, refunds, payout changes, or financial PSP calls are performed by OBS-74.
