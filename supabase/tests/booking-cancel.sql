begin;
select plan(51);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('68000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs68-client@example.test', '', now()),
  ('68000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs68-provider@example.test', '', now()),
  ('68000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs68-outsider@example.test', '', now()),
  ('68000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'obs68-admin@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider, is_admin)
values
  ('68000000-0000-4000-8000-000000000001', 'OBS68 Client', false, false),
  ('68000000-0000-4000-8000-000000000002', 'OBS68 Provider', true, false),
  ('68000000-0000-4000-8000-000000000003', 'OBS68 Outsider', false, false),
  ('68000000-0000-4000-8000-000000000004', 'OBS68 Admin', false, true)
on conflict (id) do update set is_provider = excluded.is_provider, is_admin = excluded.is_admin;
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
select is((select payment_status::text from public.bookings where id = '68000000-0000-4000-8000-000000000012'), 'refund_pending', 'failed refund remains pending for operational recovery');
select is((select count(*)::int from public.booking_events where booking_id = '68000000-0000-4000-8000-000000000012' and type = 'booking_refund_failed'), 1, 'failed refund outcome is audited distinctly');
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
values ('68000000-0000-0000-0000-000000000040', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-15 15:00:00 America/Santiago', 'requested', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000041', '68000000-0000-0000-0000-000000000040', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-requested', 'obs68-payment-requested', '{"token":"obs68-token-requested","commit":{"status":"CAPTURED"}}');
select is((select refund_status::text from public.create_booking_cancellation('68000000-0000-0000-0000-000000000040', '68000000-0000-4000-8000-000000000001', 'not accepted', 'obs68-requested', '{"version":"po03-v1-fixture","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')), 'pending', 'not-yet-accepted booking creates a full refund intent');
select is((select payment_status::text from public.bookings where id = '68000000-0000-0000-0000-000000000040'), 'refund_pending', 'not-yet-accepted paid booking remains financially pending');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000042', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-16 15:00:00 America/Santiago', 'in_progress', 'not_started', 'not_requested', 10001);
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000042', '68000000-0000-4000-8000-000000000001', 'service started', 'obs68-started', null)$$, 'P0001', 'CANCELLATION_REQUIRES_SUPPORT', 'started service requires support');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000043', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', (((date_trunc('day', clock_timestamp() at time zone 'America/Santiago') + case when (clock_timestamp() at time zone 'America/Santiago')::time < time '08:01' then interval '8 hours 1 minute' else interval '1 day 8 hours 1 minute' end) at time zone 'America/Santiago')), 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000044', '68000000-0000-0000-0000-000000000043', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-no-disclosure', 'obs68-payment-no-disclosure', '{"token":"obs68-token-no-disclosure","commit":{"status":"CAPTURED"}}');
select throws_ok($$select public.create_booking_cancellation('68000000-0000-0000-0000-000000000043', '68000000-0000-4000-8000-000000000001', 'short window without enablement', 'obs68-no-disclosure', '{"version":"po03-v1-fixture","providerRefund":"full","legalDisclosureVersion":"fixture-legal-v1","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"},{"minimumHoursBeforeService":0,"refundPercent":50,"rounding":"floor"}]}')$$, 'P0001', 'POLICY_NOT_CONFIGURED', 'short-window refund fails closed without explicit legal enablement');
select is((select status::text from public.bookings where id = '68000000-0000-0000-0000-000000000043'), 'accepted', 'missing legal disclosure does not cancel the booking');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000029', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', (((date_trunc('day', clock_timestamp() at time zone 'America/Santiago') + case when (clock_timestamp() at time zone 'America/Santiago')::time < time '12:30' then interval '12 hours 30 minutes' else interval '1 day 12 hours 30 minutes' end) at time zone 'America/Santiago')), 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000030', '68000000-0000-0000-0000-000000000029', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-partial', 'obs68-payment-partial', '{"token":"obs68-token-partial","commit":{"status":"CAPTURED"}}');
select is((select refund_status::text from public.create_booking_cancellation('68000000-0000-0000-0000-000000000029', '68000000-0000-4000-8000-000000000001', 'client partial fixture', 'obs68-partial', '{"version":"po03-v1-fixture","providerRefund":"full","legalShortWindowEnabled":true,"legalDisclosureVersion":"fixture-legal-v1","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"},{"minimumHoursBeforeService":0,"refundPercent":50,"rounding":"floor"}]}')), 'pending', 'fixture policy creates a partial refund intent');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000030'), 'succeeded', '{"type":"NULLIFIED","response_code":0,"nullified_amount":5000}', null, null, 5001)), 'succeeded', 'partial refund result is applied');
select is((select payment_status::text from public.bookings where id = '68000000-0000-0000-0000-000000000029'), 'partially_refunded', 'partial refund is explicitly finalized without being reported as total');
select is((select count(*)::int from public.booking_events where booking_id = '68000000-0000-0000-0000-000000000029' and type = 'booking_refund_partial_reconciled'), 1, 'partial refund reconciliation is audited distinctly');

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('68000000-0000-0000-0000-000000000031', '68000000-0000-4000-8000-000000000011', '68000000-0000-4000-8000-000000000001', '68000000-0000-4000-8000-000000000002', '2035-01-07T15:00:00Z', 'accepted', 'paid', 'not_requested', 10001);
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('68000000-0000-0000-0000-000000000032', '68000000-0000-0000-0000-000000000031', 'webpay', 'paid', 10001, 0, 0, 10001, 'obs68-order-repaid', 'obs68-payment-repaid', '{"token":"obs68-token-repaid","commit":{"status":"CAPTURED"}}');
insert into public.payment_refunds (id, payment_id, actor_id, idempotency_key, request_hash, amount_clp, reason, status)
values ('68000000-0000-0000-0000-000000000033', '68000000-0000-0000-0000-000000000032', '68000000-0000-4000-8000-000000000001', 'obs68-existing-success', 'fixture', 5000, 'fixture prior refund', 'succeeded');
select ok((select refund_id is not null from public.create_booking_cancellation('68000000-0000-0000-0000-000000000031', '68000000-0000-4000-8000-000000000001', 'remaining balance', 'obs68-remaining-balance', '{"version":"fixture-v1","providerRefund":"full","clientWindows":[{"minimumHoursBeforeService":24,"refundPercent":100,"rounding":"floor"}]}')), 'cancellation returns a durable refund id');
select is((select amount_clp from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000032' and idempotency_key = 'booking-cancel:68000000-0000-4000-8000-000000000001:68000000-0000-0000-0000-000000000031:obs68-remaining-balance'), 5001::bigint, 'prior refunds reduce the remaining refundable balance');
select is((select count(*)::int from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000032'), 2, 'a second refund intent never exceeds the remaining balance');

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
select is((select status::text from public.claim_payment_refund((select id from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000028'), '68000000-0000-4000-8000-000000000004', 'CAPTURED', 10001)), 'processing', 'claiming a refund records processing');
select is((select payment_status::text from public.bookings where id = '68000000-0000-0000-0000-000000000027'), 'refund_pending', 'processing does not complete the booking refund');
select is((select count(*)::int from public.booking_events where booking_id = '68000000-0000-0000-0000-000000000027' and type = 'booking_refund_processing'), 1, 'processing outcome is audited as processing');
select is((select count(*)::int from public.booking_events where booking_id = '68000000-0000-0000-0000-000000000027' and type = 'booking_refund_failed'), 0, 'processing is not audited as a failure');
select is((select status::text from public.apply_payment_refund((select id from public.payment_refunds where payment_id = '68000000-0000-0000-0000-000000000028'), 'unknown', '{}', 'PSP_TIMEOUT', 'fixture timeout', null)), 'unknown', 'unknown refund is durable');
select is((select payment_status::text from public.bookings where id = '68000000-0000-0000-0000-000000000027'), 'refund_pending', 'unknown refund remains pending for reconciliation');
select is((select count(*)::int from public.booking_events where booking_id = '68000000-0000-0000-0000-000000000027' and type = 'booking_refund_unknown'), 1, 'unknown refund outcome is audited distinctly');

reset role;
select * from finish();
rollback;
