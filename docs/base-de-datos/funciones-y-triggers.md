# Funciones y triggers

## Funciones / RPC

| Función | Parámetros | Retorna | Seguridad |
|---|---|---|---|
| `ack_outbox_failure` | p_event_id, p_lease_token, p_error_code, p_permanent, p_invalid_token_ids, p_retry_token_ids, p_error_token_ids | boolean | definer |
| `ack_outbox_success` | p_event_id, p_lease_token, p_provider_message_id, p_provider_response, p_await_receipt, p_title, p_body, p_deeplink, p_kind, p_invalid_token_ids | boolean | definer |
| `admin_service_active` | p_actor_id, p_service_id, p_is_active, p_reason, p_evidence_ids, p_idempotency_key | jsonb | definer |
| `admin_user_suspend` | p_actor_id, p_target_id, p_suspended, p_reason, p_idempotency_key | jsonb | definer |
| `apply_payment_refund` | p_refund_id, p_status, p_psp_response, p_error_code, p_error_message, p_psp_balance_after | TABLE(refund_id uuid, payment_id uuid, s | definer |
| `attach_payment_psp_order` | p_payment_id, p_order | TABLE(payment_id uuid) | definer |
| `availability_week_span` | p_weekday, p_start_time, p_end_time | int8multirange | invoker |
| `block_booking_confirmation_on_payout_hold` | — | trigger | definer |
| `booking_allowed_transitions` | p_actor_id, p_client_id, p_provider_id, p_status | booking_status[] | invoker |
| `booking_cancellation_ledger_guard` | — | trigger | definer |
| `booking_cancellation_refund_guard` | — | trigger | definer |
| `claim_outbox_events` | p_worker_id, p_limit, p_lease_seconds | TABLE(id uuid, type text, recipient_id u | definer |
| `claim_payment_refund` | p_refund_id, p_actor_id, p_psp_status_before, p_psp_balance_before | TABLE(claimed boolean, refund_id uuid, s | definer |
| `cleanup_case_evidence_staging` | — | TABLE(path text) | definer |
| `clear_payout_hold` | p_case_id, p_actor_id, p_idempotency_key | TABLE(status text) | definer |
| `confirm_service_completion` | p_booking_id, p_actor_id, p_confirmation_id, p_matched, p_idempotency_key | TABLE(status text, error_code text) | definer |
| `create_booking_cancellation` | p_booking_id, p_actor_id, p_reason, p_idempotency_key, p_policy | TABLE(booking_id uuid, status booking_st | definer |
| `create_booking_idempotent` | p_client_id, p_idempotency_key, p_service_id, p_scheduled_at, p_address_id, p_notes | TABLE(id uuid, replayed boolean) | definer |
| `create_manual_release_intent` | p_booking_id, p_actor_id, p_idempotency_key | TABLE(intent_id uuid, status manual_rele | definer |
| `create_payment_checkout` | p_booking_id, p_actor_id, p_idempotency_key | TABLE(payment_id uuid, booking_id uuid,  | definer |
| `create_payment_refund` | p_payment_id, p_actor_id, p_idempotency_key, p_amount_clp, p_reason | TABLE(refund_id uuid, payment_id uuid, a | definer |
| `create_support_case` | p_booking_id, p_actor_id, p_category, p_description, p_staging_ids, p_idempotency_key | TABLE(case_id uuid, status case_status,  | definer |
| `create_support_case_signed_url` | p_case_id, p_attachment_id, p_actor_id | TABLE(path text) | definer |
| `enqueue_booking_notifications` | — | trigger | definer |
| `enqueue_payment_refund_alert` | p_refund_id | boolean | definer |
| `finalize_case_evidence_cleanup` | p_paths | TABLE(path text) | definer |
| `get_booking_permissions` | p_booking_ids, p_actor_id | TABLE(booking_id uuid, status booking_st | definer |
| `get_case_evidence_staging` | p_booking_id, p_actor_id, p_staging_ids | TABLE(staging_id uuid, path text, mime t | definer |
| `get_my_provider_onboarding` | — | TABLE(onboarding_status onboarding_statu | definer |
| `get_payment_checkout` | p_payment_id, p_actor_id, p_token | TABLE(payment_id uuid, booking_id uuid,  | definer |
| `get_payment_refund` | p_refund_id, p_actor_id | TABLE(refund_id uuid, payment_id uuid, a | definer |
| `get_provider_slots` | p_provider_id, p_service_id, p_from, p_to | TABLE(starts_at timestamp with time zone | definer |
| `guard_legacy_outbox_event` | — | trigger | definer |
| `handle_new_user` | — | trigger | definer |
| `is_admin` | p_user_id | boolean | definer |
| `is_booking_participant` | p_booking_id, p_user_id | boolean | definer |
| `is_suspended` | p_profile_id | boolean | definer |
| `ledger_append_only` | — | trigger | definer |
| `ledger_check_balance` | — | trigger | definer |
| `list_support_cases` | p_actor_id, p_limit, p_offset | TABLE(case_id uuid, booking_id uuid, cat | definer |
| `lock_booking_aggregate` | p_booking_id | void | definer |
| `lock_support_case_booking` | — | trigger | definer |
| `mark_manual_release_paid` | p_intent_id, p_actor_id, p_transfer_reference, p_idempotency_key | TABLE(status manual_release_status) | definer |
| `outbox_metrics` | — | TABLE(pending bigint, retrying bigint, t | definer |
| `own_role_flags` | p_user_id | TABLE(is_admin boolean, is_provider bool | definer |
| `payment_audit_events_guard` | — | trigger | invoker |
| `payment_events_guard` | — | trigger | invoker |
| `payout_release_audit_append_only` | — | trigger | definer |
| `prepare_payment_release` | p_booking_id, p_payment_id, p_provider_id, p_amount_clp, p_actor_id, p_idempotency_key | TABLE(intent_id uuid, status manual_rele | definer |
| `prevent_legal_acceptance_mutation` | — | trigger | definer |
| `prevent_support_case_close_with_pending_financial` | — | trigger | definer |
| `provider_availability_occurrences` | p_provider_id, p_from, p_to | TABLE(availability_id uuid, starts_at ti | definer |
| `read_support_case` | p_case_id, p_actor_id | TABLE(case_id uuid, booking_id uuid, cat | definer |
| `reconcile_booking_cancellation_refund` | — | trigger | definer |
| `record_legal_acceptance` | p_document_slug, p_version, p_context | uuid | definer |
| `record_legal_acceptance_for_signup` | p_user_id, p_document_slug, p_version, p_context | uuid | definer |
| `record_payment_checkout_result` | p_payment_id, p_actor_id, p_token, p_result | payment_ledger_status | definer |
| `record_payment_checkout_result` | p_payment_id, p_actor_id, p_token, p_result, p_action | payment_ledger_status | definer |
| `redact_expired_confirmation_notifications` | p_confirmation_id | integer | definer |
| `refund_operation_guard` | — | trigger | definer |
| `refund_operation_no_delete` | — | trigger | definer |
| `reject_moderation_audit_mutation` | — | trigger | definer |
| `request_case_evidence_staging` | p_booking_id, p_actor_id, p_mime, p_size, p_idempotency_key | TABLE(staging_id uuid, path text, expire | definer |
| `request_service_confirmation` | p_booking_id, p_actor_id, p_code, p_code_hash, p_ttl_minutes, p_idempotency_key | TABLE(id uuid, expires_at timestamp with | definer |
| `request_service_confirmation_secure` | p_booking_id, p_actor_id, p_code_hash, p_code_ciphertext, p_ttl_minutes, p_idempotency_key | TABLE(id uuid, expires_at timestamp with | definer |
| `resolve_provider_local_time` | p_local, p_timezone | timestamp with time zone | invoker |
| `resolve_support_case` | p_case_id, p_actor_id, p_resolution_code, p_reason, p_expected_case_status, p_amount_clp, p_idempotency_key | TABLE(case_id uuid, status case_status,  | definer |
| `retry_payment_refund_alert` | p_refund_id, p_actor_id | boolean | definer |
| `service_confirmations_guard` | — | trigger | invoker |
| `set_updated_at` | — | trigger | definer |
| `support_case_audit_events_append_only` | — | trigger | definer |
| `sync_booking_payment_status` | — | trigger | definer |
| `sync_legal_document_hash` | — | trigger | definer |
| `transition_booking` | p_booking_id, p_actor_id, p_expected_status, p_to, p_idempotency_key | TABLE(id uuid, status booking_status, pa | definer |
| `update_completed_count` | — | trigger | definer |
| `update_provider_rating` | — | trigger | definer |
| `validate_booking_schedule` | — | trigger | definer |
| `validate_booking_transition` | — | trigger | definer |
| `validate_confirmed_review` | — | trigger | definer |
| `validate_provider_timezone` | — | trigger | definer |
| `validate_support_case_transition` | — | trigger | definer |

## Triggers

| Trigger | Momento | Tabla | Función |
|---|---|---|---|
| `admin_moderation_audit_append_only` | BEFORE DELETE OR UPDATE | `admin_moderation_audit_events` | `reject_moderation_audit_mutation` |
| `booking_events_enqueue_notifications` | AFTER INSERT | `booking_events` | `enqueue_booking_notifications` |
| `bookings_cancellation_ledger_guard` | BEFORE UPDATE OF "status" | `bookings` | `booking_cancellation_ledger_guard` |
| `bookings_completed_count` | AFTER UPDATE OF "status" | `bookings` | `update_completed_count` |
| `bookings_confirmation_hold_guard` | BEFORE UPDATE OF "confirmation_status" | `bookings` | `block_booking_confirmation_on_payout_hold` |
| `bookings_set_updated_at` | BEFORE UPDATE | `bookings` | `set_updated_at` |
| `bookings_validate_schedule` | BEFORE INSERT OR UPDATE OF "service_id", "provider_id", "scheduled_at", "duration_minutes", "scheduled_end_at" | `bookings` | `validate_booking_schedule` |
| `bookings_validate_transition` | BEFORE UPDATE OF "status" | `bookings` | `validate_booking_transition` |
| `ledger_entries_no_delete` | BEFORE DELETE | `ledger_entries` | `ledger_append_only` |
| `ledger_entries_no_update` | BEFORE UPDATE | `ledger_entries` | `ledger_append_only` |
| `legal_acceptances_append_only_trigger` | BEFORE DELETE OR UPDATE | `legal_acceptances` | `prevent_legal_acceptance_mutation` |
| `legal_documents_hash_trigger` | BEFORE INSERT OR DELETE OR UPDATE | `legal_documents` | `sync_legal_document_hash` |
| `outbox_guard_legacy` | BEFORE INSERT | `outbox_events` | `guard_legacy_outbox_event` |
| `payment_audit_events_guard_delete` | BEFORE DELETE | `payment_audit_events` | `payment_audit_events_guard` |
| `payment_audit_events_guard_update` | BEFORE UPDATE | `payment_audit_events` | `payment_audit_events_guard` |
| `payment_events_guard_delete` | BEFORE DELETE | `payment_events` | `payment_events_guard` |
| `payment_events_guard_update` | BEFORE UPDATE | `payment_events` | `payment_events_guard` |
| `payment_refunds_booking_cancellation_guard` | BEFORE INSERT | `payment_refunds` | `booking_cancellation_refund_guard` |
| `payment_refunds_booking_cancellation_reconcile` | AFTER UPDATE OF "status" | `payment_refunds` | `reconcile_booking_cancellation_refund` |
| `payment_refunds_immutable_request` | BEFORE UPDATE | `payment_refunds` | `refund_operation_guard` |
| `payment_refunds_no_delete` | BEFORE DELETE | `payment_refunds` | `refund_operation_no_delete` |
| `payments_sync_booking_status` | AFTER UPDATE OF "status" | `payments` | `sync_booking_payment_status` |
| `payout_release_audit_no_delete` | BEFORE DELETE | `payout_release_audit_events` | `payout_release_audit_append_only` |
| `payout_release_audit_no_update` | BEFORE UPDATE | `payout_release_audit_events` | `payout_release_audit_append_only` |
| `provider_profiles_validate_timezone` | BEFORE INSERT OR UPDATE OF "timezone" | `provider_profiles` | `validate_provider_timezone` |
| `reviews_rating_rollup` | AFTER INSERT OR DELETE OR UPDATE | `reviews` | `update_provider_rating` |
| `reviews_validate_confirmed` | BEFORE INSERT OR UPDATE OF "booking_id", "client_id", "provider_id", "rating" | `reviews` | `validate_confirmed_review` |
| `service_confirmations_guard_delete` | BEFORE DELETE | `service_confirmations` | `service_confirmations_guard` |
| `service_confirmations_guard_update` | BEFORE UPDATE | `service_confirmations` | `service_confirmations_guard` |
| `support_case_audit_events_no_delete` | BEFORE DELETE | `support_case_audit_events` | `support_case_audit_events_append_only` |
| `support_case_audit_events_no_update` | BEFORE UPDATE | `support_case_audit_events` | `support_case_audit_events_append_only` |
| `support_cases_booking_aggregate_lock` | BEFORE INSERT | `support_cases` | `lock_support_case_booking` |
| `support_cases_no_pending_financial_close` | BEFORE UPDATE OF "status" | `support_cases` | `prevent_support_case_close_with_pending_financial` |
| `support_cases_validate_transition` | BEFORE UPDATE OF "status" | `support_cases` | `validate_support_case_transition` |
