select no_plan();
begin;

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('91000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs61-admin@example.test', '', now()),
  ('91000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs61-other@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_admin)
values
  ('91000000-0000-4000-8000-000000000001', 'OBS61 Admin', true),
  ('91000000-0000-4000-8000-000000000002', 'OBS61 Other', false)
on conflict (id) do update set is_admin = excluded.is_admin;

insert into public.categories (id, slug, name, is_active)
values ('91000000-0000-4000-8000-000000000010', 'obs61-test', 'OBS61 Test', true)
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
values ('91000000-0000-4000-8000-000000000011', '91000000-0000-4000-8000-000000000002', '91000000-0000-4000-8000-000000000010', 'OBS61 Test', 50000, true)
on conflict (id) do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp, status, payment_status)
values ('91000000-0000-4000-8000-000000000012', '91000000-0000-4000-8000-000000000011', '91000000-0000-4000-8000-000000000002', '91000000-0000-4000-8000-000000000002', '2032-02-01T15:00:00Z', 50000, 'completed', 'paid')
on conflict (id) do nothing;
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000012', 'webpay', 'paid', 50000, 0, 0, 50000, 'VNT-OBS61-TEST', 'obs61-payment', '{"token":"obs61-token","commit":{"status":"CAPTURED"}}')
on conflict (id) do nothing;

select ok(has_function_privilege('authenticated', 'public.create_payment_refund(uuid, uuid, text, bigint, text)', 'execute') = false, 'authenticated cannot call refund RPC');
select ok(has_table_privilege('authenticated', 'public.provider_obligations', 'select') = false, 'provider obligations are not client-readable');
set role service_role;
select throws_ok($$select public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000002', 'obs61-denied', 1000, 'x')$$, 'P0001', 'REFUND_ADMIN_REQUIRED', 'non-admin cannot request a refund');
select throws_ok($$select public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-empty', 1000, '  ')$$, 'P0001', 'REFUND_INVALID_INPUT', 'reason is mandatory');
select throws_ok($$select public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-over', 50001, 'too much')$$, 'P0001', 'REFUND_AMOUNT_EXCEEDS_AVAILABLE', 'refund cannot exceed captured balance');

select is((select status::text from public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-key-1', 20000, 'duplicate charge')), 'pending', 'partial refund starts pending');
select is((select count(*)::int from public.payment_refunds where idempotency_key = 'obs61-key-1'), 1, 'intent is durable');
select is((select refund_id from public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-key-1', 20000, 'duplicate charge')), (select id from public.payment_refunds where idempotency_key = 'obs61-key-1'), 'same key returns the same refund');
select throws_ok($$select public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-key-1', 21000, 'duplicate charge')$$, 'P0001', 'REFUND_IDEMPOTENCY_MISMATCH', 'same key with changed amount is rejected');

select is((select status::text from public.claim_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs61-key-1'), '91000000-0000-4000-8000-000000000001', 'CAPTURED', 50000)), 'processing', 'claim moves intent before external I/O');
select throws_ok($$select public.claim_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs61-key-1'), '91000000-0000-4000-8000-000000000002', null, null)$$, 'P0001', 'REFUND_ADMIN_REQUIRED', 'non-admin cannot recover a refund');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs61-key-1'), 'succeeded', '{"type":"NULLIFIED","response_code":0,"nullified_amount":20000}', null, null, 30000)), 'succeeded', 'successful partial refund is recorded');

select is((select status::text from public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-key-unknown', 10000, 'provider dispute')), 'pending', 'recovery test intent starts pending');
select is((select status::text from public.claim_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs61-key-unknown'), '91000000-0000-4000-8000-000000000001', 'CAPTURED', 30000)), 'processing', 'recovery test claim is processing');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs61-key-unknown'), 'unknown', '{}', 'PSP_TIMEOUT', 'timeout', null)), 'unknown', 'unknown result is durable');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs61-key-unknown'), 'succeeded', '{"type":"NULLIFIED","response_code":0,"nullified_amount":10000,"psp_status":"PARTIALLY_NULLIFIED","recovery":true}', null, null, 20000)), 'succeeded', 'unknown can be resolved only with recovery evidence');
select is((select status::text from public.payments where id = '91000000-0000-4000-8000-000000000013'), 'paid', 'partial refund does not mark the whole payment refunded');
select is((select count(*)::int from public.payment_audit_events where payment_id = '91000000-0000-4000-8000-000000000013'), 4, 'request, unknown and recovery results are auditable');

select is((select status::text from public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-key-2', 30000, 'full settlement')), 'pending', 'remaining amount can be refunded');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where idempotency_key = 'obs61-key-2'), 'succeeded', '{"type":"REVERSED"}', null, null, null)), 'succeeded', 'full refund accepts Webpay reversal');
select is((select status::text from public.payments where id = '91000000-0000-4000-8000-000000000013'), 'refunded', 'full accumulated refund marks payment refunded');

select throws_ok($$select public.create_payment_refund('91000000-0000-4000-8000-000000000013', '91000000-0000-4000-8000-000000000001', 'obs61-key-3', 1, 'after full')$$, 'P0001', 'REFUND_PAYMENT_NOT_REFUNDABLE', 'a fully refunded payment cannot be refunded again');
reset role;
rollback;
select * from finish();
