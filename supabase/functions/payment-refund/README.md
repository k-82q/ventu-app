# OBS-68 / OBS-61 refund execution

`booking-cancel` only creates a durable `payment_refunds` intent. It never
calls Webpay. An administrator must explicitly invoke `payment-refund` with
`action=process`, an existing `refundId`, a valid administrator JWT, and an
idempotency key.

The operation loads the intent, claims it atomically, checks the PSP state,
executes the existing OBS-61 PSP adapter once, and persists the result through
`apply_payment_refund`. A failed claim does not call the PSP. An uncertain
result remains recoverable and does not mark the booking financially complete.

There is currently no automatic queue or worker. Recovery remains an explicit
administrative operation; adding an automated worker requires a separate
operational specification.

Cancellation policy activation is fail-closed. It requires both:

- `WEBPAY_ENVIRONMENT=integration` or `test` (explicitly set); and
- `OBS68_CANCELLATION_POLICY_ENABLED=true` plus the versioned policy JSON. Any
  short-window rule also requires an explicit legal disclosure version.

Production ignores the policy configuration. Public activation still requires
the approved PO-03 text and legal disclosure to be published and deliberately
enabled by a future controlled change.
