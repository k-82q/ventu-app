begin;
select plan(37);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('68000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs68-client@example.test', '', now()),
  ('68000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs68-provider@example.test', '', now()),
  ('68000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs68-outsider@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values
  ('68000000-0000-4000-8000-000000000001', 'OBS68 Client', false),
  ('68000000-0000-4000-8000-000000000002', 'OBS68 Provider', true),
  ('68000000-0000-4000-8000-000000000003', 'OBS68 Outsider', false)
on conflict (id) do update set is_provider = excluded.is_provider;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('68000000-0000-4000-8000-000000000002', 'OBS68 Provider', 'America/Santiago')
on conflict (profile_id) do nothing;
insert into public.categories (id, slug, name, is_active)
values ('68000000-0000-4000-8000-000000000010', 'obs68-test', 'OBS68 Test', true)
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
values ('68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000002', '68000000-0000-4000-8000-000000000010', 'OBS68 Test', 10001, true)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
values
  ('68000000-0000-4000-8000-000000000002', 0, '00:00', '23:59'),
  ('68000000-0000-4000-8000-000000000002', 1, '00:00', '23:59'),
  ('68000000-0000-4000-8000-000000000002', 2, '00:00', '23:59'),
  ('68000000-0000-4000-8000-000000000002', 3, '00:00', '23:59'),
  ('68000000-0000-4000-8000-000000000002', 4, '00:00', '23:59'),
  ('68000000-0000-4000-8000-000000000002', 5, '00:00', '23:59'),
  ('68000000-0000-4000-8000-000000000002', 6, '00:00', '23:59');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-4000-8000-000000000012', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-01 15:00:00 America/Santiago', 'accepted', 'paid', 'not_requested', 10001)
on conflict (id) do nothing;
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-4000-8000-000000000013', '68000000-0000-4000-8000-000000000012', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-1', 'obs68-payment-1', '{"token":"obs68-token","commit":{"status":"CAPTURED"}}')
on conflict (id) do nothing;

select ok(has_function_privilege('authenticated', 'public.create_booking_cancellation(uuid, uuid, text, text, jsonb)', 'execute') = false, 'authenticated cannot call cancellation RPC');
select ok(has_table_privilege('authenticated', 'public.payment_refunds', 'select') = false, 'authenticated cannot read refund internals');
set role service_role;
select throws_ok($$select public.create_booking_cancellation('68000000-0000-4000-8000-000000000012', '68000000-0000-4000-8000-000000000003', 'x', 'obs68-outsider', '{"version":"fixture","providerRefund":"full","clientWindows":[]}')$$, 'P0001', 'BOOKING_FORBIDDEN', 'outsider cannot cancel');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-4000-8000-000000000012', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-no-policy', null)$$, 'P0001', 'POLICY_NOT_CONFIGURED', 'missing policy fails closed');
select is((select status::text from public.bookings where id = '68000000-0000-4000-8000-000000000012'), 'accepted', 'missing policy does not cancel');
select is((select refund_status::text from public.create_booking_cancellation('68000000-0000-4000-8000-000000000012', '68000000-0000-4000-8000-000000000001', 'client request', 'obs68-client', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')), 'pending', 'authorized client creates a pending refund intent');
select is((select status::text from public.bookings where id = '68000000-0000-4000-8000-000000000012'), 'cancelled', 'client cancellation changes booking status atomically');
select is((select payment_status::text from public.bookings where id = '68000000-0000-4000-8000-000000000012'), 'refund_pending', 'financially incomplete cancellation remains refund_pending');
select is((select count(*)::int from public.payment_refunds where payment_id = '68000000-0000-4000-8000-000000000013'), 1, 'one durable refund intent exists');
select is((select count(*)::int from public.booking_events where booking_id = '68000000-0000-4000-8000-000000000012' and type = 'booking_cancelled'), 1, 'cancellation is audited');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where payment_id = '68000000-0000-4000-8000-000000000013'), 'failed', '{}', 'PSP_REJECTED', 'fixture failure', null)), 'failed', 'PSP failure is recorded without retrying the cancellation');
select is((select payment_status::text from public.bookings where id = '68000000-0000-4000-8000-000000000012'), 'refund_pending', 'failed refund never reports financial completion');
select is((select refund_id from public.create_booking_cancellation('68000000-0000-4000-8000-000000000012', '68000000-0000-4000-8000-000000000001', 'client request', 'obs68-client', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')), (select id from public.payment_refunds where payment_id = '68000000-0000-4000-8000-000000000013'), 'same key returns same intent');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-4000-8000-000000000012', '68000000-0000-4000-8000-000000000001', 'changed', 'obs68-client', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')$$, 'P0001', 'CANCELLATION_IDEMPOTENCY_MISMATCH', 'same key with different request is rejected');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000014', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-02 15:00:00 America/Santiago', 'accepted', 'paid', 'pending', 10001);
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000014', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-confirmation', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[]}')$$, 'P0001', 'CANCELLATION_REQUIRES_SUPPORT', 'confirmation state is not automatic');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000015', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-03 15:00:00 America/Santiago', 'cancelled', 'cancelled', 'not_requested', 10001);
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000015', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-already', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[]}')$$, 'P0001', 'BOOKING_ALREADY_CANCELLED', 'already cancelled booking is rejected');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000016', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-04 15:00:00 America/Santiago', 'accepted', 'paid', 'not_requested', 10001);
insert into public.support_cases (id, booking_id, opened_by, status, subject, payout_hold)
values ('68000000-0000-0000-0000-000000000017', '68000000-0000-0000-0000-000000000016', '68000000-0000-4000-8000-000000000001', 'open', 'hold', true);
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000016', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-hold', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[]}')$$, 'P0001', 'CANCELLATION_REQUIRES_SUPPORT', 'hold requires support');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000018', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-05 15:00:00 America/Santiago', 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000019', '68000000-0000-0000-0000-000000000018', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-2', 'obs68-payment-2', '{"token":"obs68-token-2","commit":{"status":"CAPTURED"}}');
select is((select count(*)::int from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000019'), 0, 'provider fixture starts without a refund intent');
select is((select refund_status::text from public.create_booking_cancellation('68000000-0000-0000-0000-000000000018', '68000000-0000-4000-8000-000000000002', 'provider request', 'obs68-provider', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[]}')), 'pending', 'provider cancellation creates full refund intent');
select is((select amount_clp from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000019'), 10001::bigint, 'provider refund uses captured gross amount');

select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000019'), 'succeeded', '{"type":"NULLIFIED","response_code":0,"nullified_amount":10001}', null, null, 0)), 'succeeded', 'full refund result is applied');
select is((select payment_status::text from public.bookings where id = '68000000-0000-0000-0000-000000000018'), 'refunded', 'only a fully refunded cancellation becomes refunded');
select is((select count(*)::int from public.booking_events where booking_id = '68000000-0000-0000-0000-000000000018' and type = 'booking_refund_reconciled'), 1, 'full refund reconciliation is audited');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000029', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-06T15:00:00Z', 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000030', '68000000-0000-0000-0000-000000000029', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-partial', 'obs68-payment-partial', '{"token":"obs68-token-partial","commit":{"status":"CAPTURED"}}');
select is((select refund_status::text from public.create_booking_cancellation('68000000-0000-0000-0000-000000000029', '68000000-0000-4000-8000-000000000001', 'client partial fixture', 'obs68-partial', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":50,"rounding":"floor"}]}')), 'pending', 'fixture policy creates a partial refund intent');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000030'), 'succeeded', '{"type":"NULLIFIED","response_code":0,"nullified_amount":5000}', null, null, 5001)), 'succeeded', 'partial refund result is applied');
select is((select payment_status::text from public.bookings where id = '68000000-0000-0000-0000-000000000029'), 'refund_pending', 'partial refund never reports full financial completion');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000031', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-07T15:00:00Z', 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000032', '68000000-0000-0000-0000-000000000031', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-repaid', 'obs68-payment-repaid', '{"token":"obs68-token-repaid","commit":{"status":"CAPTURED"}}');
insert into public.payment_refunds (id, payment_id, actor_id, idempotency_key, request_hash, amount_clp, reason, status)
values ('68000000-0000-0000-0000-000000000033', '68000000-0000-0000-0000-000000000032', '68000000-0000-4000-8000-000000000001', 'obs68-existing-success', 'fixture', 5000, 'fixture prior refund', 'succeeded');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000031', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-already-refunded', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')$$, 'P0001', 'REFUND_AMOUNT_EXCEEDS_AVAILABLE', 'already refunded balance prevents an impossible refund');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000020', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-08 15:00:00 America/Santiago', 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000021', '68000000-0000-0000-0000-000000000020', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-no-token', 'obs68-payment-no-token', '{"commit":{"status":"CAPTURED"}}');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000020', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-no-token', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')$$, 'P0001', 'REFUND_PAYMENT_NOT_REFUNDABLE', 'captured payment without PSP token is rejected');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000022', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-09 15:00:00 America/Santiago', 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000023', '68000000-0000-0000-0000-000000000022', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-bad-psp', 'obs68-payment-bad-psp', '{"token":"obs68-token-bad","commit":{"status":"REVERSED"}}');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000022', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-bad-psp', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')$$, 'P0001', 'REFUND_PAYMENT_NOT_REFUNDABLE', 'incompatible PSP state is rejected');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000024', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-10 15:00:00 America/Santiago', 'accepted', 'not_started', 'not_requested', 10001);
insert into public.ledger_accounts (id, kind, owner_id)
values ('68000000-0000-0000-0000-000000000025', 'client', '68000000-0000-4000-8000-000000000001');
insert into public.ledger_accounts (id, kind, owner_id)
values ('68000000-0000-0000-0000-000000000034', 'escrow_holding', null);
insert into public.ledger_entries (txn_group, booking_id, account_id, direction, amount_clp)
values ('68000000-0000-0000-0000-000000000026', '68000000-0000-0000-0000-000000000024', '68000000-0000-0000-0000-000000000025', 'debit', 10001);
insert into public.ledger_entries (txn_group, booking_id, account_id, direction, amount_clp)
values ('68000000-0000-0000-0000-000000000026', '68000000-0000-0000-0000-000000000024', '68000000-0000-0000-0000-000000000034', 'credit', 10001);
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000024', '68000000-0000-4000-8000-000000000001', 'x', 'obs68-ledger', null)$$, 'P0001', 'LEDGER_STATE_CONFLICT', 'ledger discrepancy blocks no-payment cancellation');
select is((select status::text from public.bookings where id = '68000000-0000-0000-0000-000000000024'), 'accepted', 'ledger discrepancy preserves booking state');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000035', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-11 15:00:00 America/Santiago', 'accepted', 'not_started', 'not_requested', 10001);
select is((select status::text from public.create_booking_cancellation('68000000-0000-0000-0000-000000000035', '68000000-0000-4000-8000-000000000001', 'no payment', 'obs68-no-payment', null)), 'cancelled', 'booking with no payment can cancel safely');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000036', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-12 15:00:00 America/Santiago', 'accepted', 'not_started', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000037', '68000000-0000-0000-0000-000000000036', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-captured-discrepancy', 'obs68-payment-captured-discrepancy', '{"token":"obs68-token-captured-discrepancy","commit":{"status":"CAPTURED"}}');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000036', '68000000-0000-4000-8000-000000000001', 'captured discrepancy', 'obs68-captured-discrepancy', null)$$, 'P0001', 'LEDGER_STATE_CONFLICT', 'captured payment blocks not_started cancellation');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000038', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-13 15:00:00 America/Santiago', 'accepted', 'not_started', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000039', '68000000-0000-0000-0000-000000000038', 'webpay', 'pending', 10001, 0, 0, 10001, 'obs68-order-pending-discrepancy', 'obs68-payment-pending-discrepancy', '{"token":"obs68-token-pending-discrepancy","status":"UNKNOWN"}');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000038', '68000000-0000-4000-8000-000000000002', 'pending discrepancy', 'obs68-pending-discrepancy', null)$$, 'P0001', 'LEDGER_STATE_CONFLICT', 'pending or uncertain payment blocks not_started cancellation');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000027', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-14 15:00:00 America/Santiago', 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000028', '68000000-0000-0000-0000-000000000027', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-unknown', 'obs68-payment-unknown', '{"token":"obs68-token-unknown","commit":{"status":"CAPTURED"}}');
select is((select refund_status::text from public.create_booking_cancellation('68000000-0000-0000-0000-000000000027', '68000000-0000-4000-8000-000000000002', 'provider request', 'obs68-unknown', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[]}')), 'pending', 'unknown fixture starts with a pending intent');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000028'), 'unknown', '{}', 'PSP_TIMEOUT', 'fixture timeout', null)), 'unknown', 'unknown refund is durable');
select is((select payment_status::text from public.bookings where id = '68000000-0000-0000-0000-000000000027'), 'refund_pending', 'unknown refund remains pending for reconciliation');

reset role;
select * from finish();
rollback;
