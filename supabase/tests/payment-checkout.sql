select no_plan();
begin;

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('81000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs55-client@example.test', '', now()),
  ('82000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs55-provider@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values
  ('81000000-0000-4000-8000-000000000001', 'OBS55 Client', false),
  ('82000000-0000-4000-8000-000000000002', 'OBS55 Provider', true)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('82000000-0000-4000-8000-000000000002', 'OBS55 Provider', 'America/Santiago')
on conflict (profile_id) do update set timezone = excluded.timezone;
insert into public.categories (id, slug, name, is_active)
values ('83000000-0000-4000-8000-000000000003', 'obs55-test', 'OBS55 Test', true)
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
values ('84000000-0000-4000-8000-000000000004', '82000000-0000-4000-8000-000000000002', '83000000-0000-4000-8000-000000000003', 'OBS55 Test Service', 42000, true)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '82000000-0000-4000-8000-000000000002', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values ('85000000-0000-4000-8000-000000000005', '84000000-0000-4000-8000-000000000004', '81000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000002', '2032-01-01T15:00:00Z', 999)
on conflict (id) do nothing;

select ok(has_function_privilege('authenticated', 'public.create_payment_checkout(uuid, uuid, text)', 'execute') = false, 'authenticated cannot call checkout RPC');
set role service_role;
select is((select gross_amount::int from public.create_payment_checkout('85000000-0000-4000-8000-000000000005', '81000000-0000-4000-8000-000000000001', 'obs55-key-1')), 42000, 'amount comes from the service price, not bookings.amount_clp');
select is((select psp from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'webpay', 'payment uses Webpay as the only PSP');
select ok((select psp_reference like 'VNT-%' from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'buy_order is reserved before the external call');
select is((select raw->>'webpay_state' from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'claimed', 'external claim is durable before network I/O');
select is((select count(*)::int from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 1, 'one payment row is created');
select is((select payment_id from public.attach_payment_psp_order((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), jsonb_build_object('orderId', 'VNT-test', 'checkoutUrl', 'https://webpay.test/checkout', 'token', 'obs55-token', 'url', 'https://webpay.test/checkout', 'buyOrder', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'sessionId', 'obs55-session'))), (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'the persisted Webpay order is attached to exactly one payment');
select is((select raw->>'token' from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'obs55-token', 'the Webpay token is persisted');
select throws_ok($$select public.attach_payment_psp_order((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), jsonb_build_object('orderId', 'VNT-test', 'checkoutUrl', 'https://webpay.test/checkout', 'token', 'replacement-token', 'url', 'https://webpay.test/checkout', 'buyOrder', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'sessionId', 'obs55-session'))$$, 'P0001', 'PSP_PERSISTENCE_CONFLICT', 'a retry cannot overwrite a persisted Webpay order');
select is((select payment_id from public.create_payment_checkout('85000000-0000-4000-8000-000000000005', '81000000-0000-4000-8000-000000000001', 'obs55-key-1')), (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'repeating the key returns the same payment');
select throws_ok($$select public.create_payment_checkout('85000000-0000-4000-8000-000000000005', '81000000-0000-4000-8000-000000000001', 'obs55-key-2')$$, 'P0001', 'PAYMENT_ALREADY_STARTED', 'a second key cannot start another payment');
select is((select count(*)::int from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 1, 'a second key does not create a second payment');
select throws_ok($$select public.get_payment_checkout((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'wrong-token')$$, 'P0001', 'PAYMENT_TOKEN_MISMATCH', 'commit requires the stored Webpay token');
select throws_ok($$select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', 'wrong-order', 'session_id', 'obs55-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0))$$, 'P0001', 'PAYMENT_RESULT_BUY_ORDER_MISMATCH', 'commit rejects a different buy order');
select throws_ok($$select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42001, 'status', 'AUTHORIZED', 'response_code', 0))$$, 'P0001', 'PAYMENT_RESULT_AMOUNT_MISMATCH', 'commit rejects a different amount');
select throws_ok($$select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'wrong-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0))$$, 'P0001', 'PAYMENT_RESULT_SESSION_MISMATCH', 'commit rejects a different session');
select is((select status::text from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'pending', 'invalid commits do not mutate the ledger');
select is((select raw ? 'commit' from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), false, 'invalid commits do not persist a result');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'INITIALIZED'))), 'pending', 'INITIALIZED remains pending');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0))), 'paid', 'AUTHORIZED captures a normal Webpay Plus payment');
select is((select payment_status::text from public.bookings where id = '85000000-0000-4000-8000-000000000005'), 'paid', 'authorization marks the booking payment paid without releasing provider funds');
select is((select count(*)::int from public.payment_audit_events where payment_id = (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005')), 1, 'authorization creates one audit event');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0))), 'paid', 'repeated authorization is idempotent');
select is((select count(*)::int from public.payment_audit_events where payment_id = (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005')), 1, 'repeated authorization does not duplicate the audit');
select is((select count(*)::int from public.payment_events
  where payment_id = (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005')
    and external_event_id = format('webpay:%s:commit:AUTHORIZED', (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'))), 1,
  'repeated authorization records one payment event');
select throws_ok($$select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0, 'changed', true))$$, 'P0001', 'PAYMENT_EVENT_IDEMPOTENCY_CONFLICT', 'same operation with a different payload is rejected');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'CAPTURED', 'response_code', 0))), 'paid', 'CAPTURED marks the ledger paid');
select is((select payment_status::text from public.bookings where id = '85000000-0000-4000-8000-000000000005'), 'paid', 'CAPTURED synchronizes the booking summary');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0))), 'paid', 'an older AUTHORIZED result cannot downgrade CAPTURED');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'INITIALIZED'))), 'paid', 'a late INITIALIZED without response code cannot downgrade a paid payment');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'PARTIALLY_NULLIFIED', 'response_code', 0))), 'paid', 'PARTIALLY_NULLIFIED keeps the remaining payment paid');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'NULLIFIED', 'response_code', 0))), 'refunded', 'NULLIFIED becomes refunded');
select is((select payment_status::text from public.bookings where id = '85000000-0000-4000-8000-000000000005'), 'refunded', 'NULLIFIED synchronizes the booking refund state');
select is((select count(*)::int from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 1, 'repeated commit/status evidence never creates another payment');
select is((select count(*)::int from public.payment_events where payment_id = (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005')), 5, 'each distinct Webpay evidence is recorded once');
select is((select count(*)::int from public.payment_audit_events where payment_id = (select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005')), 2, 'repeated evidence creates only paid and refunded transitions');
reset role;

-- Aborted Webpay transaction (Transbank 422 "invalid finished state: aborted").
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values
  ('85500000-0000-4000-8000-000000000006', '84000000-0000-4000-8000-000000000004', '81000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000002', '2032-01-02T15:00:00Z', 42000),
  ('85500000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000004', '81000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000002', '2032-01-03T15:00:00Z', 42000)
on conflict (id) do nothing;
select ok(has_function_privilege('authenticated', 'public.record_payment_checkout_result(uuid, uuid, text, jsonb, text)', 'execute') = false, 'authenticated cannot record or abort a checkout');
select ok(has_function_privilege('anon', 'public.record_payment_checkout_result(uuid, uuid, text, jsonb, text)', 'execute') = false, 'anon cannot record or abort a checkout');
set role service_role;
create temp table abort_case on commit drop as
select payment_id from public.create_payment_checkout('85500000-0000-4000-8000-000000000006', '81000000-0000-4000-8000-000000000001', 'obs55-abort-key-1');
select public.attach_payment_psp_order((select payment_id from abort_case), jsonb_build_object('orderId', 'VNT-abort', 'checkoutUrl', 'https://webpay.test/checkout', 'token', 'abort-token', 'url', 'https://webpay.test/checkout', 'buyOrder', (select psp_reference from public.payments where id = (select payment_id from abort_case)), 'sessionId', 'abort-session'));
select throws_ok($$select public.record_payment_checkout_result((select payment_id from abort_case), '81000000-0000-4000-8000-000000000001', 'abort-token', jsonb_build_object('error_message', 'Invalid value for parameter: token'), 'abort')$$, 'P0001', 'PAYMENT_ABORT_EVIDENCE_INVALID', 'abort requires the Transbank aborted-state evidence');
select is((select status::text from public.payments where id = (select payment_id from abort_case)), 'pending', 'another 422 does not fail the payment');
select is((select public.record_payment_checkout_result((select payment_id from abort_case), '81000000-0000-4000-8000-000000000001', 'abort-token', jsonb_build_object('error_message', 'Transaction has an invalid finished state: aborted'), 'abort')), 'failed', 'an aborted pending payment becomes failed');
select is((select payment_status::text from public.bookings where id = '85500000-0000-4000-8000-000000000006'), 'not_started', 'aborting frees the booking for a new checkout');
select is((select public.record_payment_checkout_result((select payment_id from abort_case), '81000000-0000-4000-8000-000000000001', 'abort-token', jsonb_build_object('error_message', 'Transaction has an invalid finished state: aborted'), 'abort')), 'failed', 'repeating the abort is idempotent');
select is((select count(*)::int from public.payment_events where payment_id = (select payment_id from abort_case)), 1, 'a repeated abort records one payment event');
select is((select count(*)::int from public.payment_audit_events where payment_id = (select payment_id from abort_case) and to_status = 'failed'), 1, 'a repeated abort records one audit event');
select isnt((select payment_id from public.create_payment_checkout('85500000-0000-4000-8000-000000000006', '81000000-0000-4000-8000-000000000001', 'obs55-abort-key-2')), (select payment_id from abort_case), 'a new key starts a fresh payment after the abort');
select is((select count(*)::int from public.payments where booking_id = '85500000-0000-4000-8000-000000000006'), 2, 'the retry keeps the aborted payment as evidence');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('error_message', 'Transaction has an invalid finished state: aborted'), 'abort')), 'refunded', 'a refunded payment cannot be aborted');
create temp table paid_case on commit drop as
select payment_id from public.create_payment_checkout('85500000-0000-4000-8000-000000000007', '81000000-0000-4000-8000-000000000001', 'obs55-paid-key-1');
select public.attach_payment_psp_order((select payment_id from paid_case), jsonb_build_object('orderId', 'VNT-paid', 'checkoutUrl', 'https://webpay.test/checkout', 'token', 'paid-token', 'url', 'https://webpay.test/checkout', 'buyOrder', (select psp_reference from public.payments where id = (select payment_id from paid_case)), 'sessionId', 'paid-session'));
select public.record_payment_checkout_result((select payment_id from paid_case), '81000000-0000-4000-8000-000000000001', 'paid-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where id = (select payment_id from paid_case)), 'session_id', 'paid-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0));
select is((select public.record_payment_checkout_result((select payment_id from paid_case), '81000000-0000-4000-8000-000000000001', 'paid-token', jsonb_build_object('error_message', 'Transaction has an invalid finished state: aborted'), 'abort')), 'paid', 'a paid payment cannot be aborted');
-- Fixture: no short release path exists inside this test, so the paid payment
-- is moved to released directly. This file ends in commit, so the row stays in
-- the local test database only; it never runs against a linked project.
update public.payments set status = 'released' where id = (select payment_id from paid_case);
select is((select public.record_payment_checkout_result((select payment_id from paid_case), '81000000-0000-4000-8000-000000000001', 'paid-token', jsonb_build_object('error_message', 'Transaction has an invalid finished state: aborted'), 'abort')), 'released', 'a released payment cannot be aborted');
reset role;

-- Late INITIALIZED from a status query (seen live on booking D) must not reopen a failed payment.
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values ('85500000-0000-4000-8000-000000000008', '84000000-0000-4000-8000-000000000004', '81000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000002', '2032-01-04T15:00:00Z', 42000)
on conflict (id) do nothing;
set role service_role;
create temp table failed_case on commit drop as
select payment_id from public.create_payment_checkout('85500000-0000-4000-8000-000000000008', '81000000-0000-4000-8000-000000000001', 'failed-lock-key-1');
select public.attach_payment_psp_order((select payment_id from failed_case), jsonb_build_object('orderId', 'VNT-failed', 'checkoutUrl', 'https://webpay.test/checkout', 'token', 'failed-token', 'url', 'https://webpay.test/checkout', 'buyOrder', (select psp_reference from public.payments where id = (select payment_id from failed_case)), 'sessionId', 'failed-session'));
select is((select public.record_payment_checkout_result((select payment_id from failed_case), '81000000-0000-4000-8000-000000000001', 'failed-token', jsonb_build_object('error_message', 'Transaction has an invalid finished state: aborted'), 'abort')), 'failed', 'pending -> failed by abort is unchanged');
select is((select public.record_payment_checkout_result((select payment_id from failed_case), '81000000-0000-4000-8000-000000000001', 'failed-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where id = (select payment_id from failed_case)), 'session_id', 'failed-session', 'amount', 42000, 'status', 'INITIALIZED'), 'status')), 'failed', 'a late INITIALIZED cannot reopen a failed payment');
select is((select payment_status::text from public.bookings where id = '85500000-0000-4000-8000-000000000008'), 'not_started', 'a late INITIALIZED keeps the booking free for a new checkout');
select is((select public.record_payment_checkout_result((select payment_id from failed_case), '81000000-0000-4000-8000-000000000001', 'failed-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where id = (select payment_id from failed_case)), 'session_id', 'failed-session', 'amount', 42000, 'status', 'AUTHORIZED', 'response_code', 0), 'status')), 'paid', 'Transbank can still authorize a payment after a failed query');
select is((select public.record_payment_checkout_result((select id from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), '81000000-0000-4000-8000-000000000001', 'obs55-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where booking_id = '85000000-0000-4000-8000-000000000005'), 'session_id', 'obs55-session', 'amount', 42000, 'status', 'INITIALIZED'), 'status')), 'refunded', 'a late INITIALIZED cannot reopen a refunded payment');
select is((select public.record_payment_checkout_result((select payment_id from paid_case), '81000000-0000-4000-8000-000000000001', 'paid-token', jsonb_build_object('buy_order', (select psp_reference from public.payments where id = (select payment_id from paid_case)), 'session_id', 'paid-session', 'amount', 42000, 'status', 'INITIALIZED'), 'status')), 'released', 'a late INITIALIZED cannot reopen a released payment');
reset role;

commit;

select * from finish();
