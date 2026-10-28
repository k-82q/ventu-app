-- OBS-75: manual release intent is fail-closed, auditable and idempotent.

begin;
select plan(23);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('75000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs75-admin@example.test', '', now()),
  ('75000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs75-provider@example.test', '', now()),
  ('75000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs75-client@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider, is_admin)
values
  ('75000000-0000-4000-8000-000000000001', 'OBS75 Admin', false, true),
  ('75000000-0000-4000-8000-000000000002', 'OBS75 Provider', true, false),
  ('75000000-0000-4000-8000-000000000003', 'OBS75 Client', false, false)
on conflict (id) do update set is_provider = excluded.is_provider, is_admin = excluded.is_admin;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('75000000-0000-4000-8000-000000000002', 'OBS75 Provider', 'America/Santiago')
on conflict (profile_id) do nothing;
insert into public.categories (id, slug, name)
values ('75000000-0000-4000-8000-000000000004', 'obs75-test', 'OBS75 Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('75000000-0000-4000-8000-000000000005', '75000000-0000-4000-8000-000000000002', '75000000-0000-4000-8000-000000000004', 'OBS75 Service', 1000)
on conflict (id) do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
values ('75000000-0000-4000-8000-000000000001', '75000000-0000-4000-8000-000000000005', '75000000-0000-4000-8000-000000000003', '75000000-0000-4000-8000-000000000002', '2032-01-01T00:00:00Z', 'completed', 'paid', 'confirmed', 1000)
on conflict (id) do nothing;
insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
values ('75000000-0000-4000-8000-000000000006', '75000000-0000-4000-8000-000000000001', 'webpay', 'paid', 1000, 0, 0, 1000, 'obs75-buy-order', 'obs75-payment-key', '{"token":"obs75-token"}')
on conflict (id) do nothing;
insert into public.service_confirmations (id, booking_id, code_hash, requested_by, confirmed_by, confirmed_at, expires_at, status)
values ('75000000-0000-4000-8000-000000000008', '75000000-0000-4000-8000-000000000001', repeat('a', 64), '75000000-0000-4000-8000-000000000003', '75000000-0000-4000-8000-000000000003', now(), now() + interval '1 day', 'confirmed')
on conflict (id) do nothing;
insert into public.support_cases (id, booking_id, opened_by, category, description, subject, payout_hold)
values ('75000000-0000-4000-8000-000000000007', '75000000-0000-4000-8000-000000000001', '75000000-0000-4000-8000-000000000003', 'quality', 'OBS75 hold', 'OBS75 hold', true)
on conflict (id) do update set status = 'open', payout_hold = true;
insert into public.support_cases (id, booking_id, opened_by, category, description, subject, payout_hold)
values ('75000000-0000-4000-8000-000000000009', '75000000-0000-4000-8000-000000000001', '75000000-0000-4000-8000-000000000003', 'quality', 'OBS75 resolution hold', 'OBS75 resolution hold', true)
on conflict (id) do update set status = 'open', payout_hold = true;

select has_function('public', 'create_manual_release_intent', array['uuid', 'uuid', 'text']);
select has_function('public', 'clear_payout_hold', array['uuid', 'uuid', 'text']);
select has_function('public', 'mark_manual_release_paid', array['uuid', 'uuid', 'text', 'text']);

update public.bookings
set confirmation_status = 'pending'
where id = '75000000-0000-4000-8000-000000000001';
update public.bookings
set confirmation_status = 'confirmed'
where id = '75000000-0000-4000-8000-000000000001';
select is(
  (select confirmation_status::text from public.bookings where id = '75000000-0000-4000-8000-000000000001'),
  'blocked_by_case',
  'confirmation cannot bypass an active payout hold'
);

select is(
  (select status::text from public.create_manual_release_intent(
    '75000000-0000-4000-8000-000000000001',
    '75000000-0000-4000-8000-000000000001',
    'obs75-held'
  )),
  'blocked_by_hold',
  'active hold blocks release intent'
);

select is(
  (select count(*)::int from public.payout_release_audit_events
   where booking_id = '75000000-0000-4000-8000-000000000001'
     and event_type = 'release_blocked_by_hold'),
  1,
  'blocked attempt is audited'
);

update public.support_cases
set status = 'under_review'
where id = '75000000-0000-4000-8000-000000000007';
update public.support_cases
set status = 'resolved'
where id = '75000000-0000-4000-8000-000000000007';

select is(
  (select status::text from public.clear_payout_hold(
    '75000000-0000-4000-8000-000000000007',
    '75000000-0000-4000-8000-000000000001',
    'obs75-clear'
  )),
  'cleared',
  'admin can clear a resolved hold'
);

select is(
  (select status::text from public.resolve_support_case(
    '75000000-0000-4000-8000-000000000009',
    '75000000-0000-4000-8000-000000000001',
    'release_payout', 'OBS75 reviewed', 'resolved', null, 'obs75-resolve-release'
  )),
  'resolved',
  'case resolution clears the hold under the booking lock'
);
select is(
  (select payout_hold from public.support_cases where id = '75000000-0000-4000-8000-000000000009'),
  false,
  'case resolution cannot leave a release hold behind'
);

select is(
  (select status::text from public.create_manual_release_intent(
    '75000000-0000-4000-8000-000000000001',
    '75000000-0000-4000-8000-000000000001',
    'obs75-retry'
  )),
  'manual_pending',
  'release resumes as a manual intent'
);

select is(
  (select status::text from public.create_manual_release_intent(
    '75000000-0000-4000-8000-000000000001',
    '75000000-0000-4000-8000-000000000001',
    'obs75-retry-again'
  )),
  'manual_pending',
  'a second request reuses the same intent'
);

select is(
  (select status::text from public.mark_manual_release_paid(
    (select id from public.payout_release_intents where booking_id = '75000000-0000-4000-8000-000000000001'),
    '75000000-0000-4000-8000-000000000001',
    'bank-transfer-obs75-1',
    'obs75-paid'
  )),
  'manual_paid',
  'admin can record a manual transfer with evidence'
);

select is(
  (select count(*)::int from public.payout_release_audit_events
   where booking_id = '75000000-0000-4000-8000-000000000001'
     and event_type = 'manual_release_paid'),
  1,
  'manual transfer is audited'
);

select throws_ok($$select * from public.mark_manual_release_paid(
  (select id from public.payout_release_intents where booking_id = '75000000-0000-4000-8000-000000000001'),
  '75000000-0000-4000-8000-000000000002', 'bank-transfer-obs75-2', 'obs75-forbidden')$$,
  'P0001', 'PAYOUT_ADMIN_REQUIRED', 'non-admin cannot mark a transfer paid');

select throws_ok($$select * from public.clear_payout_hold(
  '75000000-0000-4000-8000-000000000001',
  '75000000-0000-4000-8000-000000000002', 'obs75-clear-forbidden')$$,
  'P0001', 'PAYOUT_ADMIN_REQUIRED', 'non-admin cannot clear a hold');

select is(
  (select status::text from public.mark_manual_release_paid(
    (select id from public.payout_release_intents where booking_id = '75000000-0000-4000-8000-000000000001'),
    '75000000-0000-4000-8000-000000000001',
    'bank-transfer-obs75-1',
    'obs75-paid-retry'
  )),
  'manual_paid',
  'same transfer proof is idempotent'
);

select throws_ok($$select * from public.mark_manual_release_paid(
  (select id from public.payout_release_intents where booking_id = '75000000-0000-4000-8000-000000000001'),
  '75000000-0000-4000-8000-000000000001', 'bank-transfer-obs75-other', 'obs75-paid')$$,
  'P0001', 'PAYOUT_IDEMPOTENCY_MISMATCH', 'same idempotency key cannot change transfer evidence');

select throws_ok($$select * from public.mark_manual_release_paid(
  (select id from public.payout_release_intents where booking_id = '75000000-0000-4000-8000-000000000001'),
  '75000000-0000-4000-8000-000000000001', 'bank-transfer-obs75-other', 'obs75-paid-other-key')$$,
  'P0001', 'RELEASE_TRANSFER_REFERENCE_MISMATCH', 'a paid intent cannot be rebound to another transfer');

select is(
  (select count(*)::int from public.payouts where provider_id = '75000000-0000-4000-8000-000000000002' and period = 'manual'),
  1,
  'idempotent retries create one payout row'
);

select is(
  (select status::text from public.payments where booking_id = '75000000-0000-4000-8000-000000000001'),
  'released',
  'manual proof advances the local payment state only'
);

select is(
  (select count(*)::int from public.payout_release_audit_events
   where booking_id = '75000000-0000-4000-8000-000000000001'),
  4,
  'all release decisions have an audit trail'
);

select throws_ok($$update public.payout_release_audit_events set payload = '{}'::jsonb where booking_id = '75000000-0000-4000-8000-000000000001'$$,
  'P0001', 'PAYOUT_RELEASE_AUDIT_APPEND_ONLY', 'release audit cannot be edited');
select throws_ok($$delete from public.payout_release_audit_events where booking_id = '75000000-0000-4000-8000-000000000001'$$,
  'P0001', 'PAYOUT_RELEASE_AUDIT_APPEND_ONLY', 'release audit cannot be deleted');

select * from finish();
rollback;
