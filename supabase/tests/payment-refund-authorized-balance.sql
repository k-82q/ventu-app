-- Rama D: Webpay status on an AUTHORIZED transaction carries no balance, so a
-- refund claimed there kept psp_balance_before null and could never be
-- recovered after a timeout (reserva A in staging). claim_payment_refund must
-- fall back to gross_amount, and recovery must still fail closed when the real
-- Transbank balance does not match.
begin;
select plan(14);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('93d00000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'refd-admin@example.test', '', now()),
  ('93d00000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'refd-provider@example.test', '', now()),
  ('93d00000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'refd-client@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_admin)
values
  ('93d00000-0000-4000-8000-000000000001', 'RefD Admin', true),
  ('93d00000-0000-4000-8000-000000000002', 'RefD Provider', false),
  ('93d00000-0000-4000-8000-000000000003', 'RefD Client', false)
on conflict (id) do update set is_admin = excluded.is_admin;
update public.profiles set is_provider = true where id = '93d00000-0000-4000-8000-000000000002';
insert into public.provider_profiles (profile_id, trade, timezone)
values ('93d00000-0000-4000-8000-000000000002', 'RefD Provider', 'America/Santiago')
on conflict (profile_id) do update set timezone = excluded.timezone;
insert into public.categories (id, slug, name, is_active)
values ('93d00000-0000-4000-8000-000000000010', 'refd-test', 'RefD Test', true)
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
values ('93d00000-0000-4000-8000-000000000011', '93d00000-0000-4000-8000-000000000002', '93d00000-0000-4000-8000-000000000010', 'RefD Test', 22000, true)
on conflict (id) do nothing;

-- One booking + payment per scenario: forward claim, legacy recovery (A), fail closed, non-AUTHORIZED.
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp, status, payment_status)
select ('93d00000-0000-4000-8000-00000000002' || n)::uuid, '93d00000-0000-4000-8000-000000000011',
  '93d00000-0000-4000-8000-000000000003', '93d00000-0000-4000-8000-000000000002',
  ('2032-03-0' || n || 'T15:00:00Z')::timestamptz, 22000, 'completed', 'paid'
from generate_series(1, 4) as n
on conflict (id) do nothing;
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
select ('93d00000-0000-4000-8000-00000000003' || n)::uuid, ('93d00000-0000-4000-8000-00000000002' || n)::uuid,
  'webpay', 'paid', 22000, 0, 0, 22000, 'VNT-REFD-' || n, 'refd-payment-' || n,
  jsonb_build_object('token', 'refd-token-' || n, 'commit', jsonb_build_object('status', case when n = 4 then 'CAPTURED' else 'AUTHORIZED' end))
from generate_series(1, 4) as n
on conflict (id) do nothing;

set role service_role;
select lives_ok($$select public.create_payment_refund(('93d00000-0000-4000-8000-00000000003' || n)::uuid, '93d00000-0000-4000-8000-000000000001', 'refd-key-' || n, 7000, 'rama D') from generate_series(1, 4) as n$$, 'one 7.000 intent per scenario');

-- 1. Forward: AUTHORIZED without balance stores gross_amount as balance before.
select is((select psp_balance_before from public.claim_payment_refund((select id from public.payment_refunds where idempotency_key = 'refd-key-1'), '93d00000-0000-4000-8000-000000000001', 'AUTHORIZED', null)), 22000::bigint, 'AUTHORIZED claim without balance returns gross_amount');
select is((select psp_balance_before from public.payment_refunds where idempotency_key = 'refd-key-1'), 22000::bigint, 'AUTHORIZED claim without balance persists gross_amount');

-- 4. Only AUTHORIZED falls back: any other status without balance stays unknown.
select is((select psp_balance_before from public.claim_payment_refund((select id from public.payment_refunds where idempotency_key = 'refd-key-4'), '93d00000-0000-4000-8000-000000000001', 'CAPTURED', null)), null::bigint, 'non-AUTHORIZED claim without balance stays null');

-- 2 and 3. Legacy rows like A: claimed AUTHORIZED before the fix (balance null), then unknown.
select lives_ok($$select public.claim_payment_refund(id, '93d00000-0000-4000-8000-000000000001', 'AUTHORIZED', null) from public.payment_refunds where idempotency_key in ('refd-key-2', 'refd-key-3')$$, 'legacy rows are claimed');
reset role;
update public.payment_refunds set psp_balance_before = null where idempotency_key in ('refd-key-2', 'refd-key-3');
set role service_role;
select lives_ok($$select public.apply_payment_refund(id, 'unknown', '{}', 'PSP_REFUND_UNKNOWN', 'timeout', null) from public.payment_refunds where idempotency_key in ('refd-key-2', 'refd-key-3')$$, 'legacy rows end unknown after the timeout');

select is((select psp_balance_before from public.claim_payment_refund((select id from public.payment_refunds where idempotency_key = 'refd-key-2'), '93d00000-0000-4000-8000-000000000001', null, null)), 22000::bigint, 'recover claim on an unknown AUTHORIZED refund returns gross_amount');
select lives_ok($$select public.apply_payment_refund((select id from public.payment_refunds where idempotency_key = 'refd-key-2'), 'succeeded', '{"type":"NULLIFIED","response_code":0,"nullified_amount":7000,"psp_status":"PARTIALLY_NULLIFIED","recovery":true}', null, null, 15000)$$, 'recovery with Transbank balance 15.000 is accepted');
select is((select status::text || ':' || coalesce(psp_balance_after::text, 'null') from public.payment_refunds where idempotency_key = 'refd-key-2'), 'succeeded:15000', 'recovered refund is succeeded with balance after 15.000');
select is((select status::text from public.payments where id = '93d00000-0000-4000-8000-000000000032'), 'paid', 'partial recovery keeps the payment paid');
select is((select status::text || ':' || payment_status::text from public.bookings where id = '93d00000-0000-4000-8000-000000000022'), 'completed:paid', 'partial recovery leaves the booking unchanged');

-- 3. Fail closed: Transbank reports a balance that does not match gross − amount.
select lives_ok($$select public.claim_payment_refund((select id from public.payment_refunds where idempotency_key = 'refd-key-3'), '93d00000-0000-4000-8000-000000000001', null, null)$$, 'mismatch scenario is re-claimed for recovery');
select throws_ok($$select public.apply_payment_refund((select id from public.payment_refunds where idempotency_key = 'refd-key-3'), 'succeeded', '{"type":"NULLIFIED","response_code":0,"nullified_amount":7000,"psp_status":"PARTIALLY_NULLIFIED","recovery":true}', null, null, 16000)$$, 'P0001', 'PSP_REFUND_REJECTED', 'recovery fails closed when the real balance does not match');
select is((select status::text from public.payment_refunds where idempotency_key = 'refd-key-3'), 'unknown', 'mismatched refund stays unknown');
reset role;
select * from finish();
rollback;
