# Historial de migraciones

69 migraciones versionadas, en orden. Autor = quien creó el archivo por primera vez (en cualquiera de los dos repositorios).

| Por integrante | Migraciones |
|---|---|
| Carlos Rueda | 27 |
| Vicente Riquelme | 39 |
| Jordan Guevara | 3 |

| Migración | Fecha | Autor | Repo | Commit |
|---|---|---|---|---|
| `20260816000100_baseline` | 2026-09-09 | Vicente Riquelme | web | feat(OBS-13): recuperar y versionar el esquema de base de datos |
| `20260816000800_legal_acceptances` | 2026-10-07 | Jordan Guevara | web | feat(OBS-48): add immutable legal acceptances |
| `20260909000100_fk_indexes` | 2026-09-09 | Vicente Riquelme | web | feat(OBS-13): recuperar y versionar el esquema de base de datos |
| `20260910000100_rls_por_actor` | 2026-09-10 | Vicente Riquelme | web | feat(OBS-15): definir y activar RLS por actor |
| `20260910224035_harden_legacy_security_definer_functions` | 2026-09-10 | Vicente Riquelme | web | feat(OBS-15): definir y activar RLS por actor |
| `20260910230000_obs16_atomic_booking_slots` | 2026-09-11 | Jordan Guevara | web | feat(OBS-16): add atomic booking slots |
| `20260911000100_obs20_audit_events` | 2026-09-25 | Vicente Riquelme | web | Implementar auditoría inmutable de eventos (OBS-20) |
| `20260925000100_obs21_storage_contacto` | 2026-09-25 | Vicente Riquelme | web | Implementar seguridad de almacenamiento y contacto (OBS-21) |
| `20260926000100_enums` | 2026-09-27 | Carlos Rueda | app | feat: complete OBS-23 auth + SecureStore (tasks 2-6) and DB migrations |
| `20260926000100_obs27_catalog_indexes` | 2026-09-26 | Vicente Riquelme | web | OBS-27: Optimizar índices del catálogo y sus relaciones |
| `20260926000200_obs37_prices_clp` | 2026-09-26 | Vicente Riquelme | web | OBS-37: Normalizar precios del catálogo a CLP entero |
| `20260926000200_schema` | 2026-09-27 | Carlos Rueda | app | feat: complete OBS-23 auth + SecureStore (tasks 2-6) and DB migrations |
| `20260926000300_obs19_activate_provider` | 2026-09-26 | Vicente Riquelme | web | OBS-19: Reforzar activación atómica y segura de proveedores |
| `20260926000300_rls` | 2026-09-27 | Carlos Rueda | app | feat: complete OBS-23 auth + SecureStore (tasks 2-6) and DB migrations |
| `20260926000400_functions_triggers` | 2026-09-27 | Carlos Rueda | app | feat: complete OBS-23 auth + SecureStore (tasks 2-6) and DB migrations |
| `20260926000500_seed` | 2026-09-27 | Carlos Rueda | app | feat: complete OBS-23 auth + SecureStore (tasks 2-6) and DB migrations |
| `20260926000600_legal_acceptances_profile_fk` | 2026-10-19 | Vicente Riquelme | app | test(obs-77): ensure financial idempotency and duplicate webhook safet |
| `20260927000100_anon_catalog_and_profiles_fix` | 2026-09-27 | Carlos Rueda | app | feat: complete OBS-23 auth + SecureStore (tasks 2-6) and DB migrations |
| `20260927000200_rls_profiles_fix` | 2026-09-27 | Carlos Rueda | app | feat: migrate all reads from mocks to Supabase + fix RLS profiles |
| `20260929170000_obs29_idempotent_booking_command` | 2026-09-29 | Jordan Guevara | web | feat(OBS-29): crear reserva idempotente transaccional |
| `20260929200000_obs29_idempotent_booking_create` | 2026-10-19 | Carlos Rueda | app | chore: sync 5 migrations from Capstone that are already applied remote |
| `20261007000900_legal_documents_versioning` | 2026-10-07 | Vicente Riquelme | web | feat: version legal documents for secure acceptance |
| `20261007001000_legal_documents_publication_history` | 2026-10-07 | Vicente Riquelme | web | fix: support legal publication history |
| `20261007001100_legal_documents_draft_authority` | 2026-10-07 | Vicente Riquelme | web | fix: force legal drafts on creation |
| `20261008100000_obs30_atomic_booking_transition` | 2026-10-08 | Vicente Riquelme | app | feat: enforce actor-scoped atomic booking transitions |
| `20261009000100_provider_bank_accounts` | 2026-10-10 | Carlos Rueda | app | feat: add API modules for maestro self-service, addresses, comuna and  |
| `20261009000200_fix_profiles_update_own_recursion` | 2026-10-10 | Carlos Rueda | app | fix: break infinite recursion in profiles_update_own RLS policy |
| `20261009010000_obs33_notification_outbox` | 2026-10-09 | Vicente Riquelme | app | feat(OBS-33): implement transactional notification outbox |
| `20261009020000_obs34_availability_timezone` | 2026-10-09 | Vicente Riquelme | app | feat(OBS-34): enforce timezone-aware booking availability |
| `20261010100000_obs51_payment_events` | 2026-10-10 | Vicente Riquelme | app | feat: add idempotent payment events |
| `20261012000100_obs50_ledger_payments` | 2026-10-12 | Carlos Rueda | app | feat: add reconciled payments ledger schema (OBS-50) |
| `20261012100000_obs52_support_case_states` | 2026-10-12 | Carlos Rueda | app | feat: support case state machine, payout hold, and service confirmatio |
| `20261012100100_obs53_service_confirmations` | 2026-10-12 | Carlos Rueda | app | feat: support case state machine, payout hold, and service confirmatio |
| `20261012100200_obs62_request_service_confirmation` | 2026-10-12 | Carlos Rueda | app | fix: reconcile service_confirmations schema, complete OBS-62/67 OTP ba |
| `20261012100300_obs67_confirm_service_completion` | 2026-10-12 | Carlos Rueda | app | fix: reconcile service_confirmations schema, complete OBS-62/67 OTP ba |
| `20261012100400_obs58_59_60_payment_webhook` | 2026-10-12 | Carlos Rueda | app | feat(OBS-58/59/60): payment-webhook signature, dedup, convergence |
| `20261012110000_obs55_payment_checkout` | 2026-10-12 | Carlos Rueda | app | feat(OBS-55): payment-checkout, single-merchant checkout |
| `20261013000100_obs97_booking_permissions` | 2026-10-13 | Vicente Riquelme | app | feat(OBS-97): expose booking permissions by batch |
| `20261017000100_fix_obs67_confirm_completion_failed_attempts` | 2026-10-17 | Carlos Rueda | app | fix(OBS-67): confirm_service_completion no pierde failed_attempts |
| `20261017000200_fix_obs51_resolve_quarantined_payment_id` | 2026-10-17 | Carlos Rueda | app | fix(OBS-51): permite resolver payment_id en un evento en cuarentena |
| `20261018223326_obs55_webpay_checkout_claim` | 2026-10-18 | Vicente Riquelme | app | fix(OBS-55): integrate Webpay with durable checkout claims |
| `20261018235000_obs55_integrity_validation` | 2026-10-18 | Vicente Riquelme | app | fix(OBS-55): validate Webpay persistence and results |
| `20261019000100_obs96_record_legal_acceptance_for_signup` | 2026-10-18 | Carlos Rueda | app | feat(OBS-96): alta con consentimiento legal versionado server-side |
| `20261019000200_obs43_transactional_templates` | 2026-10-19 | Vicente Riquelme | app | feat(obs-43): implement transactional notification templates and secur |
| `20261019010000_obs76_payment_reconciliation` | 2026-10-19 | Carlos Rueda | app | feat(OBS-76): conciliar pagos locales contra Webpay |
| `20261019020000_fix_obs76_payment_ledger_status_type` | 2026-10-19 | Carlos Rueda | app | fix(OBS-76): payment-reconcile leía columnas de payments que ya no exi |
| `20261019020000_obs77_payment_event_idempotency` | 2026-10-19 | Vicente Riquelme | app | test(obs-77): ensure financial idempotency and duplicate webhook safet |
| `20261020000100_obs63_support_case_command` | 2026-10-20 | Vicente Riquelme | app | feat(obs-63): add atomic support case command |
| `20261020040219_obs79_provider_profile_privacy` | 2026-10-20 | Vicente Riquelme | app | fix(security): protect provider financial onboarding data |
| `20261021000100_obs63_corrections` | 2026-10-21 | Vicente Riquelme | app | fix(obs-63): close command integration gaps |
| `20261021000200_obs63_access_and_cleanup` | 2026-10-21 | Vicente Riquelme | app | fix(obs-63): authorize support evidence reads |
| `20261021000300_obs63_staging_idempotency` | 2026-10-21 | Vicente Riquelme | app | fix(obs-63): reject stale staging retries |
| `20261024000100_obs65_list_support_cases` | 2026-10-24 | Vicente Riquelme | app | feat(OBS-65): complete mobile support evidence and case tracking |
| `20261026000100_obs69_otp_flow` | 2026-10-26 | Vicente Riquelme | app | feat(OBS-69): implementar confirmacion OTP segura en movil |
| `20261027000100_obs69_secure_confirmation_code` | 2026-10-27 | Vicente Riquelme | app | feat(obs-69): secure OTP confirmation and completion flow |
| `20261027005654_obs61_payment_refunds` | 2026-10-26 | Vicente Riquelme | app | wip(OBS-61): implementar reembolsos seguros y politicas financieras |
| `20261028000100_obs64_support_case_resolution` | 2026-10-28 | Vicente Riquelme | app | feat(obs-64): implement auditable support case resolution |
| `20261028000200_obs75_manual_release` | 2026-10-28 | Vicente Riquelme | app | feat(backend): implement safe manual payout hold and release (OBS-75) |
| `20261028000300_obs75_lock_order` | 2026-10-28 | Vicente Riquelme | app | feat(backend): implement safe manual payout hold and release (OBS-75) |
| `20261029000100_obs68_booking_cancellation` | 2026-10-29 | Vicente Riquelme | app | feat(backend): add safe booking cancellation and refund intents (OBS-6 |
| `20261029000200_obs68_refund_integration` | 2026-10-29 | Vicente Riquelme | app | feat(backend): add safe booking cancellation and refund intents (OBS-6 |
| `20261030000300_obs86_server_side_reviews` | 2026-10-30 | Vicente Riquelme | app | feat(backend): validate confirmed reviews server-side (OBS-86) |
| `20261030000400_obs74_admin_moderation` | 2026-10-30 | Vicente Riquelme | app | feat(backend): implement admin suspension and moderation (OBS-74) |
| `20261031000100_obs84_release_preparation` | 2026-10-31 | Vicente Riquelme | app | feat(backend): prepare idempotent payment release (OBS-84) |
| `20261103000100_checkout_abort` | 2026-11-03 | Carlos Rueda | app | fix: fail aborted Webpay checkouts instead of returning 500 |
| `20261103000300_refund_authorized_balance` | 2026-11-03 | Carlos Rueda | app | fix: recover Webpay refunds left unknown on AUTHORIZED payments |
| `20261103000400_profiles_column_grants` | 2026-11-05 | Carlos Rueda | app | fix: restrict authenticated UPDATE on profiles to editable columns |
| `20261106000100_payment_failed_lock` | 2026-11-06 | Carlos Rueda | app | fix: keep failed Webpay payments from reopening on a late INITIALIZED |
| `20261106000200_legal_documents_drafts_private` | 2026-11-06 | Carlos Rueda | app | fix: hide legal document drafts from anon and non-admin users |
