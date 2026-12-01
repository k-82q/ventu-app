# Pruebas de base de datos y backend

## Suites pgTAP (`supabase/tests`)

| Por integrante | Suites |
|---|---|
| Carlos Rueda | 9 |
| Vicente Riquelme | 32 |
| Jordan Guevara | 2 |

| Suite | Fecha | Autor | Repo |
|---|---|---|---|
| `audit_events.sql` | 2026-09-25 | Vicente Riquelme | web |
| `availability-timezone.sql` | 2026-10-09 | Vicente Riquelme | app |
| `booking-cancel.sql` | 2026-10-29 | Vicente Riquelme | app |
| `booking-permissions.sql` | 2026-10-13 | Vicente Riquelme | app |
| `booking-transition.sql` | 2026-10-08 | Vicente Riquelme | app |
| `booking_atomicity.sql` | 2026-09-11 | Jordan Guevara | web |
| `confirm-service-completion.sql` | 2026-10-17 | Carlos Rueda | app |
| `confirmed-reviews.sql` | 2026-10-30 | Vicente Riquelme | app |
| `ledger-payments.sql` | 2026-10-12 | Carlos Rueda | app |
| `legal-documents-drafts.sql` | 2026-11-06 | Carlos Rueda | app |
| `legal_acceptances.sql` | 2026-10-07 | Jordan Guevara | web |
| `legal_documents.sql` | 2026-10-07 | Vicente Riquelme | web |
| `notification-outbox.sql` | 2026-10-09 | Vicente Riquelme | app |
| `obs19_activate_provider.sql` | 2026-09-26 | Vicente Riquelme | web |
| `obs27_catalog_indexes.sql` | 2026-09-26 | Vicente Riquelme | web |
| `obs37_prices_clp.sql` | 2026-09-26 | Vicente Riquelme | web |
| `obs43-concurrency.sql` | 2026-10-19 | Vicente Riquelme | app |
| `obs43-transactional-templates.sql` | 2026-10-19 | Vicente Riquelme | app |
| `obs63-support-case.sql` | 2026-10-20 | Vicente Riquelme | app |
| `obs64-support-case-resolution.sql` | 2026-10-28 | Vicente Riquelme | app |
| `obs69-otp-flow.sql` | 2026-10-26 | Vicente Riquelme | app |
| `obs74-admin-moderation.sql` | 2026-10-30 | Vicente Riquelme | app |
| `obs83-admin-read.sql` | 2026-10-28 | Vicente Riquelme | app |
| `payment-checkout.sql` | 2026-10-18 | Vicente Riquelme | app |
| `payment-events.sql` | 2026-10-10 | Vicente Riquelme | app |
| `payment-refund-authorized-balance.sql` | 2026-11-03 | Carlos Rueda | app |
| `payment-refunds.sql` | 2026-10-26 | Vicente Riquelme | app |
| `payment-release-concurrency.sql` | 2026-10-31 | Vicente Riquelme | app |
| `payment-release.sql` | 2026-10-31 | Vicente Riquelme | app |
| `profiles-column-grants.sql` | 2026-11-05 | Carlos Rueda | app |
| `provider-bank-accounts.sql` | 2026-10-12 | Carlos Rueda | app |
| `provider-profile-privacy.sql` | 2026-10-20 | Vicente Riquelme | app |
| `record-legal-acceptance-for-signup.sql` | 2026-10-18 | Carlos Rueda | app |
| `release-hold-concurrency.sql` | 2026-10-28 | Vicente Riquelme | app |
| `release-hold.sql` | 2026-10-28 | Vicente Riquelme | app |
| `rls_actor_access.sql` | 2026-09-10 | Vicente Riquelme | web |
| `rls_baseline.sql` | 2026-09-10 | Vicente Riquelme | web |
| `rls_obs21_storage_contacto.sql` | 2026-09-25 | Vicente Riquelme | web |
| `rls_security_review.sql` | 2026-09-10 | Vicente Riquelme | web |
| `rls_storage.sql` | 2026-09-10 | Vicente Riquelme | web |
| `rls_table_matrix.sql` | 2026-09-10 | Vicente Riquelme | web |
| `service-confirmations.sql` | 2026-10-12 | Carlos Rueda | app |
| `support-cases.sql` | 2026-10-12 | Carlos Rueda | app |

## Edge Functions

| Por integrante | Funciones |
|---|---|
| Carlos Rueda | 9 |
| Vicente Riquelme | 19 |
| Jordan Guevara | 1 |

| Función | Creada | Autor | Repo |
|---|---|---|---|
| `admin-case-evidence` | 2026-10-28 | Vicente Riquelme | app |
| `admin-case-read` | 2026-10-29 | Vicente Riquelme | app |
| `admin-payment-audit` | 2026-10-28 | Vicente Riquelme | app |
| `admin-payments` | 2026-10-28 | Vicente Riquelme | app |
| `admin-service-active` | 2026-10-30 | Vicente Riquelme | app |
| `admin-user-suspend` | 2026-10-30 | Vicente Riquelme | app |
| `auth-signup` | 2026-10-18 | Carlos Rueda | app |
| `booking-cancel` | 2026-10-29 | Vicente Riquelme | app |
| `booking-command` | 2026-09-29 | Jordan Guevara | web |
| `booking-create` | 2026-09-27 | Carlos Rueda | web |
| `booking-permissions` | 2026-10-13 | Vicente Riquelme | app |
| `booking-transition` | 2026-09-27 | Carlos Rueda | web |
| `cleanup-case-evidence` | 2026-10-21 | Vicente Riquelme | app |
| `command-template` | 2026-09-11 | Vicente Riquelme | web |
| `confirm-completion` | 2026-10-12 | Carlos Rueda | app |
| `evidence-signed-url` | 2026-09-25 | Vicente Riquelme | web |
| `get-confirmation-code` | 2026-10-27 | Vicente Riquelme | app |
| `manual-release` | 2026-10-28 | Vicente Riquelme | app |
| `outbox-worker` | 2026-10-09 | Vicente Riquelme | app |
| `payment-checkout` | 2026-10-12 | Carlos Rueda | app |
| `payment-reconcile` | 2026-10-19 | Carlos Rueda | app |
| `payment-refund` | 2026-10-26 | Vicente Riquelme | app |
| `payment-release` | 2026-10-31 | Vicente Riquelme | app |
| `payment-webhook` | 2026-10-12 | Carlos Rueda | app |
| `payout-adapter` | 2026-10-26 | Vicente Riquelme | app |
| `request-completion` | 2026-10-12 | Carlos Rueda | app |
| `support-case-command` | 2026-10-20 | Vicente Riquelme | app |
| `support-case-resolve` | 2026-10-28 | Vicente Riquelme | app |
| `webpay-return` | 2026-10-18 | Carlos Rueda | app |
