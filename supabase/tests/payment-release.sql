-- OBS-84: release preparation is eligible, auditable and never moves money.

begin;
select plan(20);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('84000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs84-admin@example.test', '', now()),
  ('84000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs84-provider@example.test', '', now()),
  ('84000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs84-client@example.test', '', now()),
  ('84000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'obs84-not-admin@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider, is_admin)
values
  ('84000000-0000-4000-8000-000000000001', 'OBS84 Admin', false, true),
  ('84000000-0000-4000-8000-000000000002', 'OBS84 Provider', true, false),
  ('84000000-0000-4000-8000-000000000003', 'OBS84 Client', false, false),
  ('84000000-0000-4000-8000-000000000004', 'OBS84 Not Admin', false, false)
on conflict (id) do update set is_provider = excluded.is_provider, is_admin = excluded.is_admin;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('84000000-0000-4000-8000-000000000002', 'OBS84 Provider', 'America/Santiago')
on conflict (profile_id) do nothing;
insert into public.categories (id, slug, name)
values ('84000000-0000-4000-8000-000000000005', 'obs84-test', 'OBS84 Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('84000000-0000-4000-8000-000000000006', '84000000-0000-4000-8000-000000000002', '84000000-0000-4000-8000-000000000005', 'OBS84 Service', 44000)
on conflict (id) do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000006', '84000000-0000-4000-8000-000000000003', '84000000-0000-4000-8000-000000000002', '2032-01-01T00:00:00Z', 'completed', 'paid', 'confirmed', 44000)
on conflict (id) do nothing;
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('84000000-0000-4000-8000-000000000008', '84000000-0000-4000-8000-000000000007', 'webpay', 'paid', 44000, 0, 0, 44000, 'obs84-order', 'obs84-payment', '{}')
on conflict (id) do nothing;
insert into public.service_confirmations (id, booking_id, code_hash, requested_by, confirmed_by, confirmed_at, expires_at, status)
values ('84000000-0000-4000-8000-000000000009', '84000000-0000-4000-8000-000000000007', repeat('c', 64), '84000000-0000-4000-8000-000000000003', '84000000-0000-4000-8000-000000000003', now(), now() + interval '1 day', 'confirmed')
on conflict (id) do nothing;
insert into public.provider_obligations (id, payment_id, provider_id, gross_amount_clp, platform_fee_clp, processor_fee_clp, provider_net_clp, status, payout_hold)
values ('84000000-0000-4000-8000-000000000010', '84000000-0000-4000-8000-000000000008', '84000000-0000-4000-8000-000000000002', 44000, 0, 0, 44000, 'held', true)
on conflict (payment_id) do update set status = 'held', payout_hold = true;
insert into public.support_cases (id, booking_id, opened_by, category, description, subject, payout_hold)
values ('84000000-0000-4000-8000-000000000011', '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000003', 'quality', 'OBS84 hold', 'OBS84 hold', true)
on conflict (id) do update set status = 'open', payout_hold = true;

select has_function('public', 'prepare_payment_release', array['uuid', 'uuid', 'uuid', 'bigint', 'uuid', 'text']);
select throws_ok($$select * from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000004', 'obs84-forbidden')$$,
  'P0001', 'PAYOUT_ADMIN_REQUIRED', 'non-admin cannot prepare a release');

select is((select denial_code from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000001', 'obs84-hold')), 'PAYOUT_HOLD_ACTIVE', 'active hold denies preparation');
select is((select count(*)::int from public.payout_release_audit_events where event_type = 'release_denied' and idempotency_key = 'payment-release-prepare:obs84-hold'), 1, 'denial is audited');

update public.support_cases
set status = 'under_review'
where id = '84000000-0000-4000-8000-000000000011';
update public.support_cases
set status = 'resolved', payout_hold = false
where id = '84000000-0000-4000-8000-000000000011';

select is((select decision from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000001', 'obs84-prepare')), 'prepared', 'eligible release is durably prepared');
select is((select status::text from public.payout_release_intents where booking_id = '84000000-0000-4000-8000-000000000007'), 'manual_pending', 'preparation reuses the OBS75 intent state');
select is((select count(*)::int from public.payout_release_intents where booking_id = '84000000-0000-4000-8000-000000000007'), 1, 'preparation does not duplicate the manual intent');
select is((select count(*)::int from public.payout_release_audit_events where event_type = 'release_prepared'), 1, 'preparation is audited');
select is((select status::text from public.payments where id = '84000000-0000-4000-8000-000000000008'), 'paid', 'preparation does not release payment');
select is((select count(*)::int from public.payouts where provider_id = '84000000-0000-4000-8000-000000000002'), 0, 'preparation creates no payout');

select is((select intent_id from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000001', 'obs84-prepare')
), (select id from public.payout_release_intents where booking_id = '84000000-0000-4000-8000-000000000007'), 'same key returns the same intent');
select throws_ok($$select * from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 1,
  '84000000-0000-4000-8000-000000000001', 'obs84-prepare')$$,
  'P0001', 'RELEASE_IDEMPOTENCY_MISMATCH', 'same key cannot change amount');
select is((select count(*)::int from public.payout_release_intents where booking_id = '84000000-0000-4000-8000-000000000007'), 1, 'changed payload does not create another intent');

update public.payout_release_intents
set status = 'cancelled'
where booking_id = '84000000-0000-4000-8000-000000000007';
select is((select denial_code from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000001', 'obs84-cancelled')), 'RELEASE_INTENT_CANCELLED', 'cancelled intent is denied');

update public.payout_release_intents
set status = 'blocked_by_hold'
where booking_id = '84000000-0000-4000-8000-000000000007';
select is((select denial_code from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000001', 'obs84-blocked')), 'RELEASE_INTENT_BLOCKED_BY_HOLD', 'blocked intent is denied');

update public.payout_release_intents
set status = 'manual_paid', approved_by = '84000000-0000-4000-8000-000000000001',
    transfer_reference = 'fixture-only-no-transfer', paid_at = now()
where booking_id = '84000000-0000-4000-8000-000000000007';
select is((select denial_code from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000001', 'obs84-paid')), 'RELEASE_ALREADY_COMPLETED', 'manual-paid intent is denied');

update public.payout_release_intents
set status = 'manual_pending', approved_by = null, transfer_reference = null, paid_at = null
where booking_id = '84000000-0000-4000-8000-000000000007';

select is((select denial_code from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000007', '84000000-0000-4000-8000-000000000008',
  '84000000-0000-4000-8000-000000000002', 43000,
  '84000000-0000-4000-8000-000000000001', 'obs84-wrong-amount')), 'RELEASE_AMOUNT_PROVIDER_MISMATCH', 'wrong amount is denied');
select is((select count(*)::int from public.payout_release_audit_events where event_type = 'release_denied'), 5, 'all denials are audited');
select is((select count(*)::int from public.ledger_entries where booking_id = '84000000-0000-4000-8000-000000000007'), 0, 'preparation does not write financial ledger entries');
select is((select count(*)::int from public.payout_release_audit_events where event_type = 'manual_release_paid'), 0, 'preparation does not use manual-paid operation');

select * from finish();
rollback;
