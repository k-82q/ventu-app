-- OBS-69: flujo OTP del proveedor, renovación y cierre de estado.
-- Requiere ejecutar todas las migraciones locales en una base aislada.

begin;

select plan(28);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('69000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs69-client@example.test', '', now()),
  ('69000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs69-provider@example.test', '', now()),
  ('69000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs69-outsider@example.test', '', now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, is_provider)
values
  ('69000000-0000-4000-8000-000000000001', 'OBS69 Client', false),
  ('69000000-0000-4000-8000-000000000002', 'OBS69 Provider', true),
  ('69000000-0000-4000-8000-000000000003', 'OBS69 Outsider', false)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('69000000-0000-4000-8000-000000000002', 'OBS69 Provider', 'America/Santiago')
on conflict (profile_id) do update
set trade = excluded.trade, timezone = excluded.timezone;
insert into public.categories (id, slug, name)
values ('69000000-0000-4000-8000-000000000004', 'obs69-test', 'OBS69 Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('69000000-0000-4000-8000-000000000005', '69000000-0000-4000-8000-000000000002',
  '69000000-0000-4000-8000-000000000004', 'OBS69 Test Service', 1000)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '69000000-0000-4000-8000-000000000002', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, amount_clp)
select id, '69000000-0000-4000-8000-000000000005',
  '69000000-0000-4000-8000-000000000001', '69000000-0000-4000-8000-000000000002',
  scheduled_at, 'in_progress', 'authorized_or_held', 1000
from (values
  ('69000000-0000-4000-8000-000000000006'::uuid, '2031-06-01T15:00:00Z'::timestamptz),
  ('69000000-0000-4000-8000-000000000007'::uuid, '2031-06-02T15:00:00Z'::timestamptz),
  ('69000000-0000-4000-8000-000000000008'::uuid, '2031-06-03T15:00:00Z'::timestamptz),
  ('69000000-0000-4000-8000-000000000009'::uuid, '2031-06-04T15:00:00Z'::timestamptz),
  ('69000000-0000-4000-8000-000000000010'::uuid, '2031-06-05T15:00:00Z'::timestamptz),
  ('69000000-0000-4000-8000-000000000011'::uuid, '2031-06-06T15:00:00Z'::timestamptz),
  ('69000000-0000-4000-8000-000000000012'::uuid, '2031-06-07T15:00:00Z'::timestamptz)
) fixtures(id, scheduled_at)
on conflict (id) do nothing;

select is((select count(*)::int from public.bookings where id between
  '69000000-0000-4000-8000-000000000006'::uuid and '69000000-0000-4000-8000-000000000012'::uuid), 7,
  'all OTP fixtures initialize');
select is((select count(distinct scheduled_at)::int from public.bookings where id between
  '69000000-0000-4000-8000-000000000006'::uuid and '69000000-0000-4000-8000-000000000012'::uuid), 7,
  'OTP fixtures use distinct future slots for the provider');

set local role service_role;

select lives_ok($$select * from public.request_service_confirmation(
  '69000000-0000-4000-8000-000000000006', '69000000-0000-4000-8000-000000000002',
  '123456', repeat('a', 64), 30, 'obs69-request-1')$$,
  'provider can request the first OTP');
select is((select status::text from public.bookings where id = '69000000-0000-4000-8000-000000000006'), 'in_progress',
  'requesting an OTP does not change booking status');
select is((select confirmation_status::text from public.bookings where id = '69000000-0000-4000-8000-000000000006'), 'pending',
  'requesting an OTP marks confirmation pending');
select is((select count(*)::int from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000006' and status = 'pending'), 1,
  'one active confirmation exists');
select is((select confirmation_expires_at is not null from public.bookings where id = '69000000-0000-4000-8000-000000000006'), true,
  'booking stores the server expiry timestamp for the active OTP');
select ok((select confirmation_expires_at > now() from public.bookings where id = '69000000-0000-4000-8000-000000000006'),
  'pending OTP remains valid until the server expiry');
select is((select count(*)::int from public.request_service_confirmation(
  '69000000-0000-4000-8000-000000000006', '69000000-0000-4000-8000-000000000002',
  '123456', repeat('b', 64), 30, 'obs69-request-1')), 1,
  'same idempotency key replays instead of generating another OTP');
select throws_ok($$select public.request_service_confirmation(
  '69000000-0000-4000-8000-000000000006', '69000000-0000-4000-8000-000000000002',
  '123456', repeat('b', 64), 30, 'obs69-request-2')$$, 'P0001', 'CONFIRMATION_ACTIVE',
  'active OTP cannot be renewed');
select throws_ok($$select public.request_service_confirmation(
  '69000000-0000-4000-8000-000000000006', '69000000-0000-4000-8000-000000000003',
  '123456', repeat('b', 64), 30, 'obs69-request-outsider')$$, 'P0001', 'BOOKING_FORBIDDEN',
  'outsider cannot request an OTP');

-- A valid code atomically moves the booking to the state where only the client can sign.
select is((select status from public.confirm_service_completion(
  '69000000-0000-4000-8000-000000000006', '69000000-0000-4000-8000-000000000002',
  (select id from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000006' and status = 'pending'),
  true, 'obs69-confirm-1')), 'confirmed', 'valid provider OTP confirms');
select is((select status::text from public.bookings where id = '69000000-0000-4000-8000-000000000006'), 'completion_requested',
  'valid OTP moves the booking to completion_requested');
select is((select confirmation_status::text from public.bookings where id = '69000000-0000-4000-8000-000000000006'), 'confirmed',
  'valid OTP marks confirmation confirmed');
select is((select payment_status::text from public.bookings where id = '69000000-0000-4000-8000-000000000006'), 'authorized_or_held',
  'OTP confirmation does not release payment');
select throws_ok($$select public.confirm_service_completion(
  '69000000-0000-4000-8000-000000000006', '69000000-0000-4000-8000-000000000001', null, true, 'obs69-confirm-client')$$,
  'P0001', 'BOOKING_FORBIDDEN', 'client cannot execute the provider OTP command');

-- Cooldown and renewal limit use server time, not client timestamps.
insert into public.service_confirmations (booking_id, code_hash, requested_by, expires_at, status, created_at)
values
  ('69000000-0000-4000-8000-000000000007', repeat('c', 64), '69000000-0000-4000-8000-000000000002', now() - interval '1 minute', 'expired', now() - interval '10 minutes'),
  ('69000000-0000-4000-8000-000000000008', repeat('d', 64), '69000000-0000-4000-8000-000000000002', now() - interval '1 minute', 'expired', now() - interval '10 minutes'),
  ('69000000-0000-4000-8000-000000000008', repeat('e', 64), '69000000-0000-4000-8000-000000000002', now() - interval '1 minute', 'expired', now() - interval '9 minutes'),
  ('69000000-0000-4000-8000-000000000008', repeat('f', 64), '69000000-0000-4000-8000-000000000002', now() - interval '1 minute', 'expired', now() - interval '8 minutes');
update public.bookings set confirmation_status = 'expired'
where id in ('69000000-0000-4000-8000-000000000007', '69000000-0000-4000-8000-000000000008');
select lives_ok($$select * from public.request_service_confirmation(
  '69000000-0000-4000-8000-000000000007', '69000000-0000-4000-8000-000000000002',
  '123456', repeat('1', 64), 30, 'obs69-renew-1')$$, 'expired OTP can be renewed once');
select throws_ok($$select public.transition_booking(
  '69000000-0000-4000-8000-000000000007', '69000000-0000-4000-8000-000000000002',
  'in_progress', 'completion_requested', 'obs69-direct-completion')$$, 'P0001', 'INVALID_TRANSITION',
  'provider cannot bypass OTP with booking-transition');
select throws_ok($$select public.request_service_confirmation(
  '69000000-0000-4000-8000-000000000008', '69000000-0000-4000-8000-000000000002',
  '123456', repeat('1', 64), 30, 'obs69-renew-limit')$$, 'P0001', 'CONFIRMATION_RENEWAL_LIMIT',
  'renewal limit prevents indefinite reset of failed attempts');
select throws_ok($$select public.request_service_confirmation(
  '69000000-0000-4000-8000-000000000006', '69000000-0000-4000-8000-000000000002',
  '123456', repeat('1', 64), 30, 'obs69-renew-confirmed')$$, 'P0001', 'CONFIRMATION_CLOSED',
  'confirmed booking cannot request another OTP');

-- A stale completion_requested row must not let the client complete without OTP.
update public.bookings
set status = 'completion_requested'
where id = '69000000-0000-4000-8000-000000000011';
select throws_ok($$select public.transition_booking(
  '69000000-0000-4000-8000-000000000011', '69000000-0000-4000-8000-000000000001',
  'completion_requested', 'completed', 'obs69-client-bypass')$$, 'P0001', 'BOOKING_STATE_CONFLICT',
  'client cannot complete without confirmed OTP');
select is((select status::text from public.bookings where id = '69000000-0000-4000-8000-000000000011'), 'completion_requested',
  'blocked client completion leaves the booking unchanged');

insert into public.service_confirmations (booking_id, code_hash, requested_by, expires_at)
values ('69000000-0000-4000-8000-000000000010', repeat('4', 64), '69000000-0000-4000-8000-000000000002', now() - interval '1 minute');
update public.bookings set confirmation_status = 'pending' where id = '69000000-0000-4000-8000-000000000010';
select is((select status from public.confirm_service_completion(
  '69000000-0000-4000-8000-000000000010', '69000000-0000-4000-8000-000000000002',
  (select id from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000010'),
  false, 'obs69-expired-confirm')), 'invalid', 'expired OTP is generic invalid');
select is((select confirmation_status::text from public.bookings where id = '69000000-0000-4000-8000-000000000010'), 'expired', 'expired OTP is persisted as expired');

-- Five invalid attempts lock the confirmation and the booking.
insert into public.service_confirmations (booking_id, code_hash, requested_by, expires_at)
values ('69000000-0000-4000-8000-000000000009', repeat('2', 64), '69000000-0000-4000-8000-000000000002', now() + interval '30 minutes');
update public.bookings set confirmation_status = 'pending' where id = '69000000-0000-4000-8000-000000000009';
select public.confirm_service_completion('69000000-0000-4000-8000-000000000009', '69000000-0000-4000-8000-000000000002', (select id from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000009'), false, 'obs69-lock-1');
select public.confirm_service_completion('69000000-0000-4000-8000-000000000009', '69000000-0000-4000-8000-000000000002', (select id from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000009'), false, 'obs69-lock-2');
select public.confirm_service_completion('69000000-0000-4000-8000-000000000009', '69000000-0000-4000-8000-000000000002', (select id from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000009'), false, 'obs69-lock-3');
select public.confirm_service_completion('69000000-0000-4000-8000-000000000009', '69000000-0000-4000-8000-000000000002', (select id from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000009'), false, 'obs69-lock-4');
select is((select status from public.confirm_service_completion('69000000-0000-4000-8000-000000000009', '69000000-0000-4000-8000-000000000002', (select id from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000009'), false, 'obs69-lock-5')), 'locked', 'fifth invalid OTP locks');
select is((select confirmation_status::text from public.bookings where id = '69000000-0000-4000-8000-000000000009'), 'blocked_by_case', 'lock is reflected on booking');
select is((select failed_attempts from public.service_confirmations where booking_id = '69000000-0000-4000-8000-000000000009' and status = 'locked'), 5,
  'failed attempt count remains persisted at the lock limit');
select throws_ok($$select public.request_service_confirmation('69000000-0000-4000-8000-000000000009', '69000000-0000-4000-8000-000000000002', '123456', repeat('3', 64), 30, 'obs69-renew-locked')$$, 'P0001', 'CONFIRMATION_CLOSED', 'locked booking cannot renew');
select * from finish();
rollback;
