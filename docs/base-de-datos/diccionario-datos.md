# Diccionario de datos

Generado desde el esquema desplegado. `PK` llave primaria, `FK` llave foránea.

## Identidad y catálogo

### `profiles`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no |  | PK |
| `full_name` | text | no | ''::text |  |
| `phone` | text | sí |  |  |
| `rut` | text | sí |  |  |
| `is_provider` | boolean | no | false |  |
| `is_admin` | boolean | no | false |  |
| `default_comuna_id` | uuid | sí |  | FK → `comunas` |
| `avatar_url` | text | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `suspended_at` | timestamp with time zone | sí |  |  |
| `suspended_by` | uuid | sí |  | FK → `profiles` |
| `suspension_reason` | text | sí |  |  |

Únicos: `rut`  
RLS: activo, 8 políticas

### `provider_profiles`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `profile_id` | uuid | no |  | PK |
| `trade` | text | no | ''::text |  |
| `bio` | text | no | ''::text |  |
| `comuna_id` | uuid | sí |  | FK → `comunas` |
| `years_active` | integer | no | 0 |  |
| `avg_rating` | numeric(3,2) | sí |  |  |
| `rating_count` | integer | no | 0 |  |
| `completed_count` | integer | no | 0 |  |
| `punctuality_pct` | integer | sí |  |  |
| `onboarding_status` | onboarding_status | no | 'started'::onboarding_status |  |
| `payout_ready` | boolean | no | false |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `timezone` | text | no | 'America/Santiago'::text |  |

Checks: `provider_profiles_punctuality_pct_check`, `provider_profiles_timezone_not_blank`  
Índices: `idx_provider_profiles_comuna`  
RLS: activo, 6 políticas

### `provider_credentials`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `kind` | text | no |  |  |
| `class_label` | text | sí |  |  |
| `number` | text | sí |  |  |
| `issued_at` | date | sí |  |  |
| `expires_at` | date | sí |  |  |
| `verified_at` | timestamp with time zone | sí |  |  |
| `verified_by` | uuid | sí |  | FK → `profiles` |
| `status` | credential_status | no | 'pending'::credential_status |  |
| `created_at` | timestamp with time zone | no | now() |  |

RLS: activo, 3 políticas

### `provider_bank_accounts`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `provider_id` | uuid | no |  | PK |
| `bank_name` | text | no |  |  |
| `account_type` | text | no |  |  |
| `account_number` | text | no |  |  |
| `holder_name` | text | no |  |  |
| `holder_rut` | text | no |  |  |
| `updated_at` | timestamp with time zone | no | now() |  |

Checks: `provider_bank_accounts_account_type_check`  
RLS: activo, 6 políticas

### `addresses`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `profile_id` | uuid | no |  | FK → `profiles` |
| `comuna_id` | uuid | sí |  | FK → `comunas` |
| `line` | text | no |  |  |
| `detail` | text | no | ''::text |  |
| `label` | text | sí |  |  |
| `is_default` | boolean | no | false |  |
| `created_at` | timestamp with time zone | no | now() |  |

Índices: `idx_addresses_profile`  
RLS: activo, 7 políticas

### `comunas`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `name` | text | no |  |  |
| `region` | text | no |  |  |

RLS: activo, 2 políticas

### `categories`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `parent_id` | uuid | sí |  | FK → `categories` |
| `slug` | text | no |  |  |
| `name` | text | no |  |  |
| `icon` | text | sí |  |  |
| `is_active` | boolean | no | true |  |

Únicos: `slug`  
RLS: activo, 4 políticas

### `services`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `category_id` | uuid | no |  | FK → `categories` |
| `title` | text | no |  |  |
| `description` | text | no | ''::text |  |
| `warranty_months` | integer | no | 0 |  |
| `price_clp` | bigint | no |  |  |
| `is_active` | boolean | no | true |  |
| `image_url` | text | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `duration_minutes` | integer | no | 60 |  |

Checks: `services_duration_positive`, `services_price_clp_check`, `services_warranty_months_check`  
Índices: `idx_services_catalog`; `idx_services_provider`  
RLS: activo, 8 políticas

### `availability`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `weekday` | smallint | no |  |  |
| `start_time` | time without time zone | no |  |  |
| `end_time` | time without time zone | no |  |  |
| `week_span` | int8multirange | sí |  |  |

Checks: `availability_distinct_endpoints`, `availability_weekday_check`  
Índices: `idx_availability_provider`  
RLS: activo, 8 políticas

### `reviews`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `client_id` | uuid | no |  | FK → `profiles` |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `rating` | smallint | no |  |  |
| `comment` | text | no | ''::text |  |
| `created_at` | timestamp with time zone | no | now() |  |

Únicos: `booking_id`  
Checks: `reviews_rating_check`  
Índices: `idx_reviews_provider`  
RLS: activo, 4 políticas

## Reservas y conformidad

### `bookings`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `service_id` | uuid | no |  | FK → `services` |
| `client_id` | uuid | no |  | FK → `profiles` |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `address_id` | uuid | sí |  | FK → `addresses` |
| `scheduled_at` | timestamp with time zone | no |  |  |
| `status` | booking_status | no | 'requested'::booking_status |  |
| `payment_status` | payment_status | no | 'not_started'::payment_status |  |
| `confirmation_status` | confirmation_status | no | 'not_requested'::confirmation_status |  |
| `amount_clp` | bigint | no |  |  |
| `currency` | text | no | 'CLP'::text |  |
| `notes` | text | no | ''::text |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `updated_at` | timestamp with time zone | no | now() |  |
| `duration_minutes` | integer | no | 60 |  |
| `scheduled_end_at` | timestamp with time zone | no |  |  |
| `confirmation_expires_at` | timestamp with time zone | sí |  |  |

Checks: `bookings_amount_clp_check`, `bookings_currency_check`, `bookings_duration_positive`, `bookings_interval_positive`  
Índices: `idx_bookings_client`; `idx_bookings_provider`  
RLS: activo, 1 políticas

### `booking_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `type` | text | no |  |  |
| `actor_id` | uuid | sí |  | FK → `profiles` |
| `from_status` | text | sí |  |  |
| `to_status` | text | sí |  |  |
| `payload` | jsonb | no | '{}'::jsonb |  |
| `created_at` | timestamp with time zone | no | now() |  |

Índices: `idx_booking_events_booking`  
RLS: activo, 1 políticas

### `service_confirmations`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `code_hash` | text | no |  |  |
| `requested_by` | uuid | no |  | FK → `profiles` |
| `confirmed_by` | uuid | sí |  | FK → `profiles` |
| `confirmed_at` | timestamp with time zone | sí |  |  |
| `expires_at` | timestamp with time zone | no |  |  |
| `failed_attempts` | integer | no | 0 |  |
| `status` | text | no | 'pending'::text |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `updated_at` | timestamp with time zone | no | now() |  |
| `code_ciphertext` | text | sí |  |  |

Checks: `service_confirmations_code_hash_check`, `service_confirmations_failed_attempts_check`, `service_confirmations_resolution`, `service_confirmations_status_check`  
Índices: `idx_service_confirmations_booking`; `service_confirmations_one_active` (único)  
RLS: activo, 0 políticas

### `idempotency_keys`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `key` | text | no |  | PK |
| `profile_id` | uuid | sí |  | FK → `profiles` |
| `endpoint` | text | no |  |  |
| `request_hash` | text | sí |  |  |
| `response` | jsonb | sí |  |  |
| `status` | text | no | 'in_progress'::text |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `expires_at` | timestamp with time zone | sí |  |  |

RLS: activo, 0 políticas

## Pagos, custodia y ledger

### `payments`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `psp` | text | no | 'webpay'::text |  |
| `status` | payment_ledger_status | no | 'not_started'::payment_ledger_status |  |
| `authorized_at` | timestamp with time zone | sí |  |  |
| `captured_at` | timestamp with time zone | sí |  |  |
| `released_at` | timestamp with time zone | sí |  |  |
| `refunded_at` | timestamp with time zone | sí |  |  |
| `raw` | jsonb | no | '{}'::jsonb |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `gross_amount` | bigint | no |  |  |
| `platform_fee` | bigint | no |  |  |
| `processor_fee` | bigint | no |  |  |
| `provider_net` | bigint | no |  |  |
| `psp_reference` | text | sí |  |  |
| `idempotency_key` | text | no |  |  |
| `disputed_at` | timestamp with time zone | sí |  |  |

Únicos: `booking_id, idempotency_key`; `psp_reference`  
Checks: `payments_amounts_reconcile`, `payments_gross_amount_check`, `payments_platform_fee_check`, `payments_processor_fee_check`, `payments_provider_net_check`  
Índices: `idx_payments_booking`  
RLS: activo, 1 políticas

### `payment_methods`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `profile_id` | uuid | no |  | FK → `profiles` |
| `brand` | text | no |  |  |
| `last4` | text | no |  |  |
| `exp_label` | text | sí |  |  |
| `holder` | text | no | ''::text |  |
| `psp_token` | text | no |  |  |
| `is_default` | boolean | no | false |  |
| `created_at` | timestamp with time zone | no | now() |  |

RLS: activo, 7 políticas

### `payment_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `payment_id` | uuid | sí |  | FK → `payments` |
| `external_event_id` | text | no |  |  |
| `payload_hash` | text | no |  |  |
| `received_at` | timestamp with time zone | no | now() |  |
| `processed_at` | timestamp with time zone | sí |  |  |
| `result` | text | sí |  |  |
| `psp_reference` | text | sí |  |  |
| `reported_status` | payment_ledger_status | sí |  |  |

Únicos: `external_event_id`  
Checks: `payment_events_external_event_id_check`, `payment_events_payload_hash_check`, `payment_events_result_timing`  
RLS: activo, 0 políticas

### `payment_refunds`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `payment_id` | uuid | no |  | FK → `payments` |
| `actor_id` | uuid | no |  | FK → `profiles` |
| `idempotency_key` | text | no |  |  |
| `request_hash` | text | no |  |  |
| `amount_clp` | bigint | no |  |  |
| `reason` | text | no |  |  |
| `status` | refund_operation_status | no | 'pending'::refund_operation_status |  |
| `psp_status_before` | text | sí |  |  |
| `psp_balance_before` | bigint | sí |  |  |
| `psp_balance_after` | bigint | sí |  |  |
| `psp_response` | jsonb | no | '{}'::jsonb |  |
| `last_error_code` | text | sí |  |  |
| `last_error_message` | text | sí |  |  |
| `last_alert_error_code` | text | sí |  |  |
| `last_alert_error_message` | text | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `updated_at` | timestamp with time zone | no | now() |  |
| `completed_at` | timestamp with time zone | sí |  |  |

Únicos: `idempotency_key`  
Checks: `payment_refunds_amount_clp_check`, `payment_refunds_psp_balance_after_check`, `payment_refunds_psp_balance_before_check`, `payment_refunds_reason_check`  
Índices: `payment_refunds_payment_status`  
RLS: activo, 0 políticas

### `payment_audit_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `payment_id` | uuid | no |  | FK → `payments` |
| `external_event_id` | text | no |  |  |
| `from_status` | payment_ledger_status | sí |  |  |
| `to_status` | payment_ledger_status | no |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

Índices: `idx_payment_audit_events_payment`  
RLS: activo, 0 políticas

### `payouts`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `amount_clp` | bigint | no |  |  |
| `status` | payout_status | no | 'pending'::payout_status |  |
| `period` | text | sí |  |  |
| `transferred_at` | timestamp with time zone | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

Checks: `payouts_amount_clp_check`  
Índices: `idx_payouts_provider`  
RLS: activo, 1 políticas

### `payout_release_intents`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `payment_id` | uuid | no |  | FK → `payments` |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `amount_clp` | bigint | no |  |  |
| `status` | manual_release_status | no | 'manual_pending'::manual_release_status |  |
| `requested_by` | uuid | no |  | FK → `profiles` |
| `approved_by` | uuid | sí |  | FK → `profiles` |
| `transfer_reference` | text | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `paid_at` | timestamp with time zone | sí |  |  |

Únicos: `booking_id`  
Checks: `payout_release_intents_amount_clp_check`, `payout_release_intents_check`  
RLS: activo, 0 políticas

### `payout_release_audit_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `intent_id` | uuid | sí |  | FK → `payout_release_intents` |
| `actor_id` | uuid | no |  | FK → `profiles` |
| `event_type` | text | no |  |  |
| `payload` | jsonb | no | '{}'::jsonb |  |
| `idempotency_key` | text | no |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

Únicos: `idempotency_key`  
RLS: activo, 0 políticas

### `provider_obligations`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `payment_id` | uuid | no |  | FK → `payments` |
| `provider_id` | uuid | no |  | FK → `profiles` |
| `gross_amount_clp` | bigint | no |  |  |
| `platform_fee_clp` | bigint | sí |  |  |
| `processor_fee_clp` | bigint | sí |  |  |
| `provider_net_clp` | bigint | sí |  |  |
| `status` | provider_obligation_status | no | 'held'::provider_obligation_status |  |
| `payout_hold` | boolean | no | true |  |
| `transfer_reference` | text | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `updated_at` | timestamp with time zone | no | now() |  |

Únicos: `payment_id`  
Checks: `provider_obligations_check`, `provider_obligations_gross_amount_clp_check`, `provider_obligations_platform_fee_clp_check`, `provider_obligations_processor_fee_clp_check`, `provider_obligations_provider_net_clp_check`  
RLS: activo, 0 políticas

### `ledger_accounts`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `kind` | ledger_account_kind | no |  |  |
| `owner_id` | uuid | sí |  | FK → `profiles` |

Únicos: `kind, owner_id`  
RLS: activo, 1 políticas

### `ledger_entries`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `txn_group` | uuid | no |  |  |
| `booking_id` | uuid | sí |  | FK → `bookings` |
| `account_id` | uuid | no |  | FK → `ledger_accounts` |
| `direction` | ledger_direction | no |  |  |
| `amount_clp` | bigint | no |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

Checks: `ledger_entries_amount_clp_check`  
Índices: `idx_ledger_by_account`; `idx_ledger_by_booking`; `idx_ledger_by_group`  
RLS: activo, 1 políticas

### `webhook_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `source` | text | no |  |  |
| `event_id` | text | no |  |  |
| `payload` | jsonb | no | '{}'::jsonb |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `processed_at` | timestamp with time zone | sí |  |  |

Únicos: `source, event_id`  
RLS: activo, 0 políticas

### `reconciliation_reports`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `period_start` | timestamp with time zone | no |  |  |
| `period_end` | timestamp with time zone | no |  |  |
| `status` | text | no | 'running'::text |  |
| `checked_count` | integer | no | 0 |  |
| `match_count` | integer | no | 0 |  |
| `divergence_count` | integer | no | 0 |  |
| `error_code` | text | sí |  |  |
| `started_at` | timestamp with time zone | no | now() |  |
| `finished_at` | timestamp with time zone | sí |  |  |

Checks: `reconciliation_reports_check`, `reconciliation_reports_status_check`  
Índices: `idx_reconciliation_reports_period`  
RLS: activo, 1 políticas

### `reconciliation_items`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `report_id` | uuid | no |  | FK → `reconciliation_reports` |
| `payment_id` | uuid | no |  | FK → `payments` |
| `divergence_kind` | text | no |  |  |
| `local_status` | payment_ledger_status | no |  |  |
| `local_amount_clp` | bigint | no |  |  |
| `psp_status` | text | sí |  |  |
| `psp_amount_clp` | bigint | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

Checks: `reconciliation_items_divergence_kind_check`  
Índices: `idx_reconciliation_items_report`  
RLS: activo, 1 políticas

## Soporte, legal y notificaciones

### `support_cases`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `opened_by` | uuid | no |  | FK → `profiles` |
| `status` | case_status | no | 'open'::case_status |  |
| `subject` | text | no | ''::text |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `payout_hold` | boolean | no | false |  |
| `category` | text | no | 'quality'::text |  |
| `description` | text | no | ''::text |  |

Checks: `support_cases_category_check`  
Índices: `idx_support_cases_booking`  
RLS: activo, 4 políticas

### `case_messages`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `case_id` | uuid | no |  | FK → `support_cases` |
| `author_id` | uuid | no |  | FK → `profiles` |
| `body` | text | no |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

Índices: `idx_case_messages_case`  
RLS: activo, 4 políticas

### `case_attachments`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `case_id` | uuid | no |  | FK → `support_cases` |
| `message_id` | uuid | sí |  | FK → `case_messages` |
| `storage_path` | text | no |  |  |
| `mime` | text | sí |  |  |
| `size` | integer | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

RLS: activo, 4 políticas

### `case_evidence_staging`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `booking_id` | uuid | no |  | FK → `bookings` |
| `owner_id` | uuid | no |  | FK → `profiles` |
| `storage_path` | text | no |  |  |
| `mime` | text | no |  |  |
| `size` | integer | no |  |  |
| `status` | text | no | 'staging'::text |  |
| `expires_at` | timestamp with time zone | no |  |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `consumed_at` | timestamp with time zone | sí |  |  |
| `cleanup_requested_at` | timestamp with time zone | sí |  |  |

Únicos: `storage_path`  
Checks: `case_evidence_staging_size_check`, `case_evidence_staging_status_check`  
Índices: `case_evidence_staging_booking_idx`; `case_evidence_staging_owner_idx`  
RLS: activo, 0 políticas

### `support_case_resolutions`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `case_id` | uuid | no |  | FK → `support_cases` |
| `actor_id` | uuid | no |  | FK → `profiles` |
| `resolution_code` | text | no |  |  |
| `reason` | text | no |  |  |
| `expected_case_status` | case_status | no |  |  |
| `financial_operation_id` | uuid | sí |  | FK → `payment_refunds` |
| `financial_status` | refund_operation_status | sí |  |  |
| `idempotency_key` | text | no |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

Únicos: `idempotency_key`  
Checks: `support_case_resolutions_check`, `support_case_resolutions_reason_check`  
RLS: activo, 0 políticas

### `support_case_audit_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `case_id` | uuid | no |  | FK → `support_cases` |
| `resolution_id` | uuid | no |  | FK → `support_case_resolutions` |
| `actor_id` | uuid | no |  | FK → `profiles` |
| `event_type` | text | no |  |  |
| `payload` | jsonb | no | '{}'::jsonb |  |
| `created_at` | timestamp with time zone | no | now() |  |

RLS: activo, 0 políticas

### `legal_documents`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `slug` | text | no |  | PK |
| `title` | text | no |  |  |
| `content` | text | no | ''::text |  |
| `updated_at` | timestamp with time zone | no | now() |  |
| `version` | text | no |  | PK |
| `document_hash` | text | no | encode(extensions.digest('\x'::bytea, 's |  |
| `status` | text | no | 'draft'::text |  |
| `publication_order` | bigint | sí |  |  |
| `published_at` | timestamp with time zone | sí |  |  |

Checks: `legal_documents_publication_metadata_check`, `legal_documents_status_check`  
Índices: `legal_documents_published_slug_order_idx`  
RLS: activo, 5 políticas

### `legal_acceptances`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `user_id` | uuid | no |  | FK → `profiles` |
| `document_slug` | text | no |  |  |
| `version` | text | no |  |  |
| `document_hash` | text | no |  |  |
| `context` | text | no |  |  |
| `accepted_at` | timestamp with time zone | no | now() |  |

Checks: `legal_acceptances_document_hash_check`  
Índices: `legal_acceptances_user_version_accepted_at_idx`  
RLS: activo, 1 políticas

### `notifications`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `profile_id` | uuid | no |  | FK → `profiles` |
| `kind` | notification_kind | no |  |  |
| `title` | text | no |  |  |
| `body` | text | no | ''::text |  |
| `deeplink` | text | sí |  |  |
| `read_at` | timestamp with time zone | sí |  |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `outbox_event_id` | uuid | sí |  | FK → `outbox_events` |

Índices: `idx_notifications_unread`; `notifications_outbox_event_key` (único)  
RLS: activo, 2 políticas

### `notification_prefs`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `profile_id` | uuid | no |  | PK |
| `key` | text | no |  | PK |
| `enabled` | boolean | no | true |  |

RLS: activo, 3 políticas

### `device_push_tokens`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `profile_id` | uuid | no |  | FK → `profiles` |
| `expo_token` | text | no |  |  |
| `platform` | text | sí |  |  |
| `last_seen_at` | timestamp with time zone | no | now() |  |
| `created_at` | timestamp with time zone | no | now() |  |

Únicos: `expo_token`  
Índices: `idx_push_tokens_profile`  
RLS: activo, 4 políticas

### `outbox_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `type` | text | no |  |  |
| `payload` | jsonb | no | '{}'::jsonb |  |
| `status` | text | no | 'pending'::text |  |
| `attempts` | integer | no | 0 |  |
| `created_at` | timestamp with time zone | no | now() |  |
| `processed_at` | timestamp with time zone | sí |  |  |
| `source_event_id` | uuid | sí |  | FK → `booking_events` |
| `recipient_id` | uuid | sí |  | FK → `profiles` |
| `channel` | text | sí |  |  |
| `template_key` | text | sí |  |  |
| `available_at` | timestamp with time zone | no | now() |  |
| `dedupe_key` | text | sí |  |  |
| `claimed_by` | uuid | sí |  |  |
| `lease_token` | uuid | sí |  |  |
| `lease_expires_at` | timestamp with time zone | sí |  |  |
| `last_error_code` | text | sí |  |  |
| `last_error_at` | timestamp with time zone | sí |  |  |
| `provider_message_id` | text | sí |  |  |
| `provider_response` | jsonb | sí |  |  |
| `receipt_attempts` | integer | no | 0 |  |
| `receipt_expires_at` | timestamp with time zone | sí |  |  |
| `processing_receipt` | boolean | no | false |  |
| `updated_at` | timestamp with time zone | no | now() |  |
| `source_payment_refund_id` | uuid | sí |  | FK → `payment_refunds` |

Checks: `outbox_events_attempts_check`, `outbox_events_channel_check`, `outbox_events_lease_check`, `outbox_events_processing_receipt_check`, `outbox_events_receipt_attempts_check`, `outbox_events_status_check`  
Índices: `idx_outbox_claimable`; `idx_outbox_recipient`; `outbox_dedupe_key` (único); `outbox_event_recipient_channel_key` (único); `outbox_event_refund_recipient_channel_key` (único)  
RLS: activo, 0 políticas

### `admin_moderation_audit_events`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `id` | uuid | no | gen_random_uuid() | PK |
| `actor_id` | uuid | no |  | FK → `profiles` |
| `target_profile_id` | uuid | sí |  | FK → `profiles` |
| `service_id` | uuid | sí |  | FK → `services` |
| `event_type` | text | no |  |  |
| `reason` | text | no |  |  |
| `evidence_ids` | jsonb | no | '[]'::jsonb |  |
| `created_at` | timestamp with time zone | no | now() |  |

Checks: `admin_moderation_audit_events_event_type_check`, `admin_moderation_audit_events_reason_check`  
RLS: activo, 0 políticas

### `admin_moderation_idempotency`

| Columna | Tipo | Nulo | Default | Llave |
|---|---|---|---|---|
| `actor_id` | uuid | no |  | PK |
| `command` | text | no |  | PK |
| `idempotency_key` | text | no |  | PK |
| `request_fingerprint` | text | no |  |  |
| `response` | jsonb | no |  |  |
| `created_at` | timestamp with time zone | no | now() |  |

RLS: activo, 0 políticas
