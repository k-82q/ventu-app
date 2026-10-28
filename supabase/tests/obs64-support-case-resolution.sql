begin;
select plan(39);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('64000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs64-client@example.test', '', now()),
  ('64000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs64-provider@example.test', '', now()),
  ('64000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'obs64-admin@example.test', '', now()),
  ('64000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'obs64-outsider@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider, is_admin)
values
  ('64000000-0000-4000-8000-000000000001', 'OBS64 Client', false, false),
  ('64000000-0000-4000-8000-000000000002', 'OBS64 Provider', true, false),
  ('64000000-0000-4000-8000-000000000004', 'OBS64 Admin', false, true),
  ('64000000-0000-4000-8000-000000000005', 'OBS64 Outsider', false, false)
on conflict (id) do update set is_provider = excluded.is_provider, is_admin = excluded.is_admin;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('64000000-0000-4000-8000-000000000002', 'OBS64 Provider', 'America/Santiago')
on conflict (profile_id) do update set trade = excluded.trade, timezone = excluded.timezone;
insert into public.categories (id, slug, name)
values ('64000000-0000-4000-8000-000000000001', 'obs64-test', 'OBS64 Test') on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('64000000-0000-4000-8000-000000000002', '64000000-0000-4000-8000-000000000002', '64000000-0000-4000-8000-000000000001', 'OBS64 Service', 1000)
on conflict (id) do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, amount_clp)
values ('64000000-0000-4000-8000-000000000003', '64000000-0000-4000-8000-000000000002', '64000000-0000-4000-8000-000000000001', '64000000-0000-4000-8000-000000000002', '2032-01-01T00:00:00Z', 'cancelled', 1000)
on conflict (id) do nothing;
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('64000000-0000-4000-8000-000000000006', '64000000-0000-4000-8000-000000000003', 'webpay', 'paid', 1000, 0, 0, 1000, 'obs64-buy-order', 'obs64-payment-key', '{"token":"obs64-token","commit":{"status":"CAPTURED"}}')
on conflict (id) do nothing;
insert into public.support_cases (id, booking_id, opened_by, category, description, subject, payout_hold)
values
  ('64000000-0000-4000-8000-000000000007', '64000000-0000-4000-8000-000000000003', '64000000-0000-4000-8000-000000000001', 'quality', 'Sin solución', 'OBS64 no action', true),
  ('64000000-0000-4000-8000-000000000008', '64000000-0000-4000-8000-000000000003', '64000000-0000-4000-8000-000000000001', 'quality', 'Refund requerido', 'OBS64 refund', true),
  ('64000000-0000-4000-8000-000000000009', '64000000-0000-4000-8000-000000000003', '64000000-0000-4000-8000-000000000001', 'security', 'Bloqueo preventivo', 'OBS64 security', true),
  ('64000000-0000-4000-8000-000000000010', '64000000-0000-4000-8000-000000000003', '64000000-0000-4000-8000-000000000001', 'quality', 'Liberación pendiente', 'OBS64 release', true),
  ('64000000-0000-4000-8000-000000000011', '64000000-0000-4000-8000-000000000003', '64000000-0000-4000-8000-000000000001', 'quality', 'Refund confirmado', 'OBS64 success', true),
  ('64000000-0000-4000-8000-000000000012', '64000000-0000-4000-8000-000000000003', '64000000-0000-4000-8000-000000000001', 'quality', 'Cancelación o reprogramación pendiente', 'OBS64 catálogo quality', true)
on conflict (id) do nothing;

select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000007', '64000000-0000-4000-8000-000000000004', 'no_action', ' ', 'resolved', null, 'obs64-empty')$$, 'P0001', 'INVALID_INPUT', 'resolution reason is required');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000007', '64000000-0000-4000-8000-000000000005', 'no_action', 'outsider', 'resolved', null, 'obs64-outsider')$$, 'P0001', 'CASE_ADMIN_REQUIRED', 'non-admin cannot resolve');
select throws_ok($$update public.support_cases set status = 'resolved' where id = '64000000-0000-4000-8000-000000000007'$$, 'P0001', null, 'open cannot skip under_review');
select is((select status::text from public.resolve_support_case('64000000-0000-4000-8000-000000000007', '64000000-0000-4000-8000-000000000004', 'no_action', 'Investigación concluida', 'resolved', null, 'obs64-no-action')), 'resolved', 'no-action resolves through the state machine');
select is((select status::text from public.support_cases where id = '64000000-0000-4000-8000-000000000007'), 'resolved', 'resolved status is persisted');
select is((select count(*)::int from public.support_case_audit_events where case_id = '64000000-0000-4000-8000-000000000007'), 1, 'resolution has one audit event');
select lives_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000007', '64000000-0000-4000-8000-000000000004', 'no_action', 'Investigación concluida', 'resolved', null, 'obs64-no-action')$$, 'same key is idempotent');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000007', '64000000-0000-4000-8000-000000000004', 'no_action', 'Otro motivo', 'resolved', null, 'obs64-no-action')$$, 'P0001', 'CASE_IDEMPOTENCY_MISMATCH', 'same key with another payload is rejected');

select is((select status::text from public.create_payment_refund('64000000-0000-4000-8000-000000000006', '64000000-0000-4000-8000-000000000004', 'obs64-partial', 500, 'Devolución parcial previa')), 'pending', 'partial refund starts pending');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs64-partial'), 'succeeded', '{"type":"NULLIFIED","response_code":"0","nullified_amount":"500"}'::jsonb, null, null, null)), 'succeeded', 'partial refund reaches success through OBS-61');
select is((select status::text from public.resolve_support_case('64000000-0000-4000-8000-000000000008', '64000000-0000-4000-8000-000000000004', 'full_refund', 'Compensación aprobada', 'closed', null, 'obs64-refund')), 'under_review', 'pending refund keeps the case under review');
select is((select amount_clp from public.payment_refunds where id = (select financial_operation_id from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000008')), 500::bigint, 'full refund uses the remaining balance after a partial refund');
select is((select status::text from public.payment_refunds where id = (select financial_operation_id from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000008')), 'pending', 'refund intent starts pending');
select is((select financial_status::text from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000008'), 'pending', 'resolution stores the original financial status');
select is((select count(*)::int from public.payment_refunds where payment_id = '64000000-0000-4000-8000-000000000006'), 2, 'one partial and one full refund operation exist');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000008', '64000000-0000-4000-8000-000000000004', 'full_refund', 'Monto diferente', 'closed', 400, 'obs64-refund-different-amount')$$, 'P0001', 'CASE_FINANCIAL_AMOUNT_MISMATCH', 'different amount does not reuse the existing refund');
select is((select count(*)::int from public.payment_refunds where payment_id = '64000000-0000-4000-8000-000000000006'), 2, 'amount mismatch does not create a second refund');
select throws_ok($$update public.support_cases set status = 'closed' where id = '64000000-0000-4000-8000-000000000008'$$, 'P0001', 'CASE_FINANCIAL_PENDING', 'pending refund blocks close');
-- Fixture-only state injection: the operational recovery path is OBS-61, not UPDATE.
update public.payment_refunds set status = 'processing' where id = (select financial_operation_id from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000008');
select throws_ok($$update public.support_cases set status = 'closed' where id = '64000000-0000-4000-8000-000000000008'$$, 'P0001', 'CASE_FINANCIAL_PENDING', 'processing refund blocks close');
-- Fixture-only state injection for the close guard; OBS-61 owns unknown recovery.
update public.payment_refunds set status = 'unknown' where id = (select financial_operation_id from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000008');
select throws_ok($$update public.support_cases set status = 'closed' where id = '64000000-0000-4000-8000-000000000008'$$, 'P0001', 'CASE_FINANCIAL_PENDING', 'unknown refund blocks close');
-- Fixture-only terminal failure; failed -> succeeded is intentionally not simulated.
update public.payment_refunds set status = 'failed' where id = (select financial_operation_id from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000008');
select throws_ok($$update public.support_cases set status = 'closed' where id = '64000000-0000-4000-8000-000000000008'$$, 'P0001', 'CASE_FINANCIAL_FAILED', 'failed refund does not close');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000008', '64000000-0000-4000-8000-000000000004', 'full_refund', 'Refund fallido', 'closed', null, 'obs64-refund-failed')$$, 'P0001', 'CASE_FINANCIAL_FAILED', 'failed refund cannot be resumed as success');
select is((select status::text from public.resolve_support_case('64000000-0000-4000-8000-000000000011', '64000000-0000-4000-8000-000000000004', 'full_refund', 'Refund confirmado', 'closed', null, 'obs64-refund-success')), 'under_review', 'success scenario starts with a fresh pending refund');
select is((select status::text from public.apply_payment_refund((select financial_operation_id from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000011'), 'succeeded', '{"type":"NULLIFIED","response_code":"0","nullified_amount":"500"}'::jsonb, null, null, null)), 'succeeded', 'successful recovery uses OBS-61 from pending');
select is((select status::text from public.resolve_support_case('64000000-0000-4000-8000-000000000011', '64000000-0000-4000-8000-000000000004', 'full_refund', 'Refund confirmado', 'closed', null, 'obs64-refund-success-retry')), 'closed', 'confirmed refund permits the full state transition');
select is((select status::text from public.support_cases where id = '64000000-0000-4000-8000-000000000011'), 'closed', 'case closes only after current refund status succeeds');
select is((select count(*)::int from public.payment_refunds where payment_id = '64000000-0000-4000-8000-000000000006'), 3, 'successful retry does not create another refund');
select is((select count(*)::int from public.support_case_audit_events where case_id = '64000000-0000-4000-8000-000000000011'), 2, 'successful resolution attempts remain auditable');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000009', '64000000-0000-4000-8000-000000000004', 'preventive_block', 'Contención', 'under_review', null, 'obs64-preventive')$$, 'P0001', 'CASE_ACTION_NOT_IMPLEMENTED', 'preventive block is not marked executed');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000009', '64000000-0000-4000-8000-000000000004', 'keep_payout_hold', 'Mantener retenido', 'under_review', null, 'obs64-hold')$$, 'P0001', 'CASE_ACTION_NOT_IMPLEMENTED', 'hold action is not marked executed');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000012', '64000000-0000-4000-8000-000000000004', 'cancel_booking', 'Cancelar', 'resolved', null, 'obs64-cancel')$$, 'P0001', 'CASE_ACTION_NOT_IMPLEMENTED', 'cancel booking is not marked executed');
select throws_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000012', '64000000-0000-4000-8000-000000000004', 'reschedule', 'Reprogramar', 'resolved', null, 'obs64-reschedule')$$, 'P0001', 'CASE_ACTION_NOT_IMPLEMENTED', 'reschedule is not marked executed');
create temp table obs64_release_payout_before as
select count(*)::int as payout_count,
  (select status::text from public.payments where booking_id = '64000000-0000-4000-8000-000000000003') as payment_status
from public.payouts
where provider_id = (select provider_id from public.bookings where id = '64000000-0000-4000-8000-000000000003');
select is((select status::text from public.resolve_support_case('64000000-0000-4000-8000-000000000010', '64000000-0000-4000-8000-000000000004', 'release_payout', 'Liberar', 'resolved', null, 'obs64-release')), 'resolved', 'release payout resolves the authorized case');
select is((select payout_hold from public.support_cases where id = '64000000-0000-4000-8000-000000000010'), false, 'release payout clears only the local payout hold');
select is((select count(*)::int from public.payouts where provider_id = (select provider_id from public.bookings where id = '64000000-0000-4000-8000-000000000003')), (select payout_count from obs64_release_payout_before), 'release payout does not create a provider payout');
select is((select status::text from public.payments where booking_id = '64000000-0000-4000-8000-000000000003'), (select payment_status from obs64_release_payout_before), 'release payout does not change the payment state');
select is((select count(*)::int from public.support_case_audit_events where case_id = '64000000-0000-4000-8000-000000000010'), 1, 'release payout is audited');
select lives_ok($$select * from public.resolve_support_case('64000000-0000-4000-8000-000000000010', '64000000-0000-4000-8000-000000000004', 'release_payout', 'Liberar', 'resolved', null, 'obs64-release')$$, 'release payout retry is idempotent');
select is((select count(*)::int from public.support_case_resolutions where case_id = '64000000-0000-4000-8000-000000000010'), 1, 'release payout retry does not duplicate the resolution');

select * from finish();
rollback;
