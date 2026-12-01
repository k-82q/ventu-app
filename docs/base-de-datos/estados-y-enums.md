# Estados y enums

| Enum | Valores |
|---|---|
| `booking_status` | `requested` → `accepted` → `in_progress` → `completion_requested` → `completed` → `rejected` → `cancelled` |
| `case_status` | `open` → `awaiting_user` → `awaiting_provider` → `under_review` → `resolved` → `closed` |
| `confirmation_status` | `not_requested` → `pending` → `confirmed` → `expired` → `blocked_by_case` |
| `credential_status` | `pending` → `verified` → `expired` → `revoked` |
| `ledger_account_kind` | `client` → `escrow_holding` → `provider_payable` → `platform_fee` → `refund` |
| `ledger_direction` | `debit` → `credit` |
| `manual_release_status` | `blocked_by_hold` → `manual_pending` → `manual_paid` → `cancelled` |
| `notification_kind` | `booking` → `payment` → `system` |
| `onboarding_status` | `started` → `docs_pending` → `complete` |
| `payment_ledger_status` | `not_started` → `pending` → `authorized_or_held` → `paid` → `release_pending` → `released` → `failed` → `refunded` → `disputed` |
| `payment_status` | `not_started` → `pending` → `authorized_or_held` → `paid` → `release_pending` → `released` → `failed` → `cancelled` → `refund_pending` → `refunded` → `partially_refunded` |
| `payout_status` | `pending` → `processing` → `paid` → `failed` |
| `provider_obligation_status` | `pending` → `held` → `transfer_pending` → `transferred` → `adjusted` → `manual_review` |
| `refund_operation_status` | `pending` → `processing` → `succeeded` → `failed` → `unknown` |
