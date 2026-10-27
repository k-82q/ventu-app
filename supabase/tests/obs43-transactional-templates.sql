-- OBS-43: channel-safe OTP payloads and repeatable expiry redaction.

begin;
select no_plan();

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('43000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs43-client@example.test', '', now()),
  ('43000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs43-provider@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values
  ('43000000-0000-4000-8000-000000000001', 'OBS43 Client', false),
  ('43000000-0000-4000-8000-000000000002', 'OBS43 Provider', true)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('43000000-0000-4000-8000-000000000002', 'OBS43 Provider', 'America/Santiago')
on conflict (profile_id) do update
set trade = excluded.trade, timezone = excluded.timezone;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '43000000-0000-4000-8000-000000000002', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;
insert into public.categories (id, slug, name)
values ('43000000-0000-4000-8000-000000000003', 'obs43-test', 'OBS43 Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('43000000-0000-4000-8000-000000000004',
  '43000000-0000-4000-8000-000000000002',
  '43000000-0000-4000-8000-000000000003', 'OBS43 Test Service', 1000)
on conflict (id) do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, amount_clp)
values ('43000000-0000-4000-8000-000000000005',
  '43000000-0000-4000-8000-000000000004',
  '43000000-0000-4000-8000-000000000001',
  '43000000-0000-4000-8000-000000000002', '2031-01-01T00:00:00Z', 'in_progress', 1000)
on conflict (id) do update set status = 'in_progress';
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, amount_clp)
values
  ('43000000-0000-4000-8000-00000000000a', '43000000-0000-4000-8000-000000000004',
   '43000000-0000-4000-8000-000000000001', '43000000-0000-4000-8000-000000000002', '2031-01-02T00:00:00Z', 'in_progress', 1000),
  ('43000000-0000-4000-8000-00000000000b', '43000000-0000-4000-8000-000000000004',
   '43000000-0000-4000-8000-000000000001', '43000000-0000-4000-8000-000000000002', '2031-01-03T00:00:00Z', 'in_progress', 1000),
  ('43000000-0000-4000-8000-00000000000c', '43000000-0000-4000-8000-000000000004',
   '43000000-0000-4000-8000-000000000001', '43000000-0000-4000-8000-000000000002', '2031-01-04T00:00:00Z', 'in_progress', 1000)
on conflict (id) do update set status = 'in_progress';
insert into public.service_confirmations (booking_id, code_hash, requested_by, expires_at, status, created_at)
values ('43000000-0000-4000-8000-00000000000a', repeat('0', 64),
  '43000000-0000-4000-8000-000000000002', now() - interval '1 minute', 'expired', now() - interval '10 minutes');
update public.bookings
set confirmation_status = 'expired'
where id = '43000000-0000-4000-8000-00000000000a';

-- Keep fixtures and assertions in the pgTAP transaction; the harness rolls it
-- back, while dblink is reserved for the separate committed race test.
set local role service_role;
select throws_ok(
  $$select * from public.request_service_confirmation(
    '43000000-0000-4000-8000-000000000005',
    '43000000-0000-4000-8000-000000000002',
    null, repeat('a', 64), 30, 'obs43-null-code'
  )$$,
  'P0001', 'INVALID_INPUT', 'null OTP is rejected explicitly'
);
select throws_ok(
  $$select * from public.request_service_confirmation(
    '43000000-0000-4000-8000-000000000005',
    '43000000-0000-4000-8000-000000000002',
    '918273', null, 30, 'obs43-null-hash'
  )$$,
  'P0001', 'INVALID_INPUT', 'null hash is rejected explicitly'
);
select throws_ok(
  $$select * from public.request_service_confirmation(
    '43000000-0000-4000-8000-000000000005',
    '43000000-0000-4000-8000-000000000001',
    '918273', repeat('a', 64), 30, 'obs43-forbidden-actor'
  )$$,
  'P0001', 'BOOKING_FORBIDDEN', 'a client cannot request confirmation for the booking'
);
create temporary table obs43_request as
select * from public.request_service_confirmation(
  '43000000-0000-4000-8000-000000000005',
  '43000000-0000-4000-8000-000000000002',
  '918273', repeat('a', 64), 30, 'obs43-request-1'
);

select is(
  (select count(*)::int from public.outbox_events
    where type = 'service_confirmation.requested'
      and recipient_id = '43000000-0000-4000-8000-000000000001'),
  3,
  'request creates one outbox event per channel for the client'
);
select ok(
  (select payload ? 'code' from public.outbox_events
    where template_key = 'service_confirmation.requested' and channel = 'in_app'
      and recipient_id = '43000000-0000-4000-8000-000000000001'),
  'only in-app payload persists the OTP'
);
select ok(
  not exists (select 1 from public.outbox_events
    where template_key = 'service_confirmation.requested'
      and channel in ('email', 'push') and payload ? 'code'),
  'email and push payloads never persist the OTP'
);
select ok(
  not exists (select 1 from public.outbox_events
    where template_key = 'service_confirmation.requested'
      and (payload->>'recipient_id') is not null),
  'recipient identity is not copied into the payload'
);

with legacy as (
  insert into public.outbox_events
    (type, recipient_id, channel, template_key, dedupe_key, payload)
  values (
    'service_confirmation.requested',
    '43000000-0000-4000-8000-000000000001', 'in_app',
    'service_confirmation.requested', 'obs43-legacy-in-app',
    jsonb_build_object('booking_id', '43000000-0000-4000-8000-000000000005', 'code', '101010')
  ) returning id
)
insert into public.notifications
  (profile_id, kind, title, body, deeplink, outbox_event_id)
select '43000000-0000-4000-8000-000000000001', 'booking', 'Código de confirmación',
  'Comparte este código con tu maestro al terminar el servicio: 101010',
  '/reserva/43000000-0000-4000-8000-000000000005', id
from legacy;
insert into public.outbox_events
  (type, recipient_id, channel, template_key, dedupe_key, payload)
values
  ('service_confirmation.requested', '43000000-0000-4000-8000-000000000001', 'email',
   'service_confirmation.requested', 'obs43-legacy-email',
   jsonb_build_object('booking_id', '43000000-0000-4000-8000-000000000005', 'code', '202020')),
  ('service_confirmation.requested', '43000000-0000-4000-8000-000000000001', 'push',
   'service_confirmation.requested', 'obs43-legacy-push',
   jsonb_build_object('booking_id', '43000000-0000-4000-8000-000000000005', 'code', '303030'));
select ok(
  public.redact_expired_confirmation_notifications(null) > 0,
  'historical OTP rows are redacted without guessing a confirmation'
);
select is((select count(*)::int from public.outbox_events
  where dedupe_key like 'obs43-legacy-%' and payload ? 'code'), 0,
  'historical in-app, email and push payloads contain no OTP after cleanup'
);
select is((select count(*)::int from public.outbox_events
  where dedupe_key in ('obs43-legacy-in-app', 'obs43-legacy-email', 'obs43-legacy-push')
    and status = 'failed'
    and last_error_code = 'HISTORICAL_OTP_REDACTED'), 3,
  'historical pending events cannot be retried after redaction'
);
select is((select body from public.notifications
  where outbox_event_id = (select id from public.outbox_events where dedupe_key = 'obs43-legacy-in-app')),
  'Esta confirmación expiró. Solicita una nueva confirmación.',
  'historical delivered notification is redacted without changing its identity'
);

-- Renewal is allowed only after the server marks the active confirmation expired.
update public.service_confirmations
set status = 'expired'
where id = (select id from obs43_request);
update public.bookings
set confirmation_status = 'expired'
where id = '43000000-0000-4000-8000-000000000005';
select ok(
  public.redact_expired_confirmation_notifications((select id from obs43_request)) > 0,
  'the first confirmation is redacted before renewal'
);

create temporary table obs43_request2 as
select * from public.request_service_confirmation(
  '43000000-0000-4000-8000-00000000000a',
  '43000000-0000-4000-8000-000000000002',
  '112233', repeat('b', 64), 30, 'obs43-request-2'
);
select ok(
  not exists (select 1 from public.outbox_events
    where channel = 'in_app'
      and payload->>'confirmation_id' = (select id::text from obs43_request)
      and payload ? 'code'),
  'invalidating a confirmation redacts its in-app payload'
);
select ok(
  (select payload->>'code' from public.outbox_events
    where channel = 'in_app'
      and payload->>'confirmation_id' = (select id::text from obs43_request2)) = '112233',
  'the replacement confirmation retains its in-app OTP'
);

insert into public.notifications (profile_id, kind, title, body, deeplink, outbox_event_id)
select recipient_id, 'booking', 'Código de confirmación',
  'Comparte este código con tu maestro al terminar el servicio: 112233',
  '/reserva/43000000-0000-4000-8000-00000000000a', id
from public.outbox_events
where template_key = 'service_confirmation.requested' and channel = 'in_app'
  and payload->>'confirmation_id' = (select id::text from obs43_request2);
create temporary table obs43_target_notification as
select n.id
from public.notifications n
join public.outbox_events o on o.id = n.outbox_event_id
where o.channel = 'in_app'
  and o.payload->>'confirmation_id' = (select id::text from obs43_request2);
grant select on obs43_target_notification to public;

update public.service_confirmations
set status = 'expired'
where id = (select id from obs43_request2);

select is(
  public.redact_expired_confirmation_notifications((select id from obs43_request2)),
  2,
  'expiry redaction changes the payload and notification body'
);
select ok(
  not exists (select 1 from public.outbox_events
    where channel = 'in_app'
      and payload->>'confirmation_id' = (select id::text from obs43_request2)
      and payload ? 'code'),
  'expired in-app payload no longer contains code'
);
select is(
  (select n.body from public.notifications n
   where n.id = (select id from obs43_target_notification)),
  'Esta confirmación expiró. Solicita una nueva confirmación.',
  'expired notification body is redacted'
);
select is(
  public.redact_expired_confirmation_notifications((select id from obs43_request2)),
  0,
  'redaction is idempotent'
);
select is(
  (select dedupe_key from public.outbox_events
    where channel = 'in_app'
      and payload->>'confirmation_id' = (select id::text from obs43_request2)),
  concat('service-confirmation:', (select id from obs43_request2), ':in_app'),
  'redaction preserves dedupe metadata'
);

create temporary table obs43_confirmed as
select * from public.request_service_confirmation(
  '43000000-0000-4000-8000-00000000000b',
  '43000000-0000-4000-8000-000000000002',
  '445566', repeat('d', 64), 30, 'obs43-request-3'
);
update public.service_confirmations
set status = 'confirmed', confirmed_by = '43000000-0000-4000-8000-000000000001', confirmed_at = now()
where id = (select id from obs43_confirmed);
select is(
  public.redact_expired_confirmation_notifications((select id from obs43_confirmed)),
  1,
  'consumed confirmation payload is redacted even before TTL'
);

create temporary table obs43_locked as
select * from public.request_service_confirmation(
  '43000000-0000-4000-8000-00000000000c',
  '43000000-0000-4000-8000-000000000002',
  '778899', repeat('e', 64), 30, 'obs43-request-4'
);
update public.service_confirmations
set status = 'locked'
where id = (select id from obs43_locked);
select is(
  public.redact_expired_confirmation_notifications((select id from obs43_locked)),
  1,
  'locked confirmation payload is redacted even before TTL'
);

select ok(
  not has_table_privilege('authenticated', 'public.service_confirmations', 'SELECT')
    and not has_table_privilege('authenticated', 'public.outbox_events', 'SELECT'),
  'application roles cannot read confirmation hashes or outbox rows'
);
select ok(
  has_function_privilege('service_role',
    'public.redact_expired_confirmation_notifications(uuid)', 'EXECUTE'),
  'only service_role can execute expiry redaction'
);
select ok(
  not has_function_privilege('authenticated',
    'public.redact_expired_confirmation_notifications(uuid)', 'EXECUTE'),
  'authenticated cannot execute expiry redaction directly'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000001', true);
select is((select count(*)::int from public.notifications n
  where n.id = (select id from obs43_target_notification)),
  1, 'the client can read its own notification');
select set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000006', true);
select is((select count(*)::int from public.notifications n
  where n.id = (select id from obs43_target_notification)),
  0, 'another client cannot read the notification');
select set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000002', true);
select is((select count(*)::int from public.notifications n
  where n.id = (select id from obs43_target_notification)),
  0, 'the provider cannot read the client notification');
select throws_ok(
  $$select count(*) from public.outbox_events$$,
  '42501', null, 'authenticated users cannot read outbox events'
);
select throws_ok(
  $$select public.redact_expired_confirmation_notifications('43000000-0000-4000-8000-000000000007'::uuid)$$,
  '42501', null, 'authenticated users cannot execute expiry redaction'
);
set local role anon;
select throws_ok(
  $$select count(*) from public.notifications$$,
  '42501', null, 'anonymous users cannot read notifications'
);

reset role;
select * from finish();
rollback;
