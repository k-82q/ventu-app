-- OBS-43/OBS-62 regression: concurrent confirmation requests serialize on the booking.
-- Every run uses fresh UUIDs; service_confirmations remains append-only by contract.

create extension if not exists dblink;
select no_plan();

create temporary table obs43_ids as
select gen_random_uuid() as client_id,
       gen_random_uuid() as provider_id,
       gen_random_uuid() as category_id,
       gen_random_uuid() as service_id,
       gen_random_uuid() as booking_id,
       concat('obs43-race-', gen_random_uuid()) as key_a,
       concat('obs43-race-', gen_random_uuid()) as key_b,
       concat('obs43-legacy-', gen_random_uuid()) as legacy_prefix;

-- Local Docker test database only; never use these development credentials in production.
select dblink_connect(
  'obs43_setup',
  'host=host.docker.internal port=54322 dbname=postgres user=postgres password=postgres'
);
select dblink_exec('obs43_setup', format($fixture$
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values
    (%L, 'authenticated', 'authenticated', %L, '', now()),
    (%L, 'authenticated', 'authenticated', %L, '', now());
  insert into public.profiles (id, full_name, is_provider)
  values
    (%L, 'OBS43 Race Client', false),
    (%L, 'OBS43 Race Provider', true)
  on conflict (id) do update
  set full_name = excluded.full_name,
      is_provider = excluded.is_provider;
  insert into public.provider_profiles (profile_id, trade, timezone)
  values (%L, 'OBS43 Race Provider', 'America/Santiago')
  on conflict (profile_id) do update
  set trade = excluded.trade, timezone = excluded.timezone;
  insert into public.availability (provider_id, weekday, start_time, end_time)
  select %L, weekday::smallint, '00:00', '23:59'
  from generate_series(0, 6) weekday
  on conflict do nothing;
  insert into public.categories (id, slug, name)
  values (%L, %L, 'OBS43 Race');
  insert into public.services (id, provider_id, category_id, title, price_clp)
  values (%L, %L, %L, 'OBS43 Race Service', 1000);
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, amount_clp)
  values (%L, %L, %L, %L, '2031-02-01T00:00:00Z', 'in_progress', 1000);

  with legacy as (
    insert into public.outbox_events
      (type, recipient_id, channel, template_key, dedupe_key, payload)
    values
      ('service_confirmation.requested', %L, 'in_app', 'service_confirmation.requested',
       concat(%L, ':', gen_random_uuid()), jsonb_build_object('booking_id', %L, 'code', '111111'))
    returning id
  )
  insert into public.notifications
    (profile_id, kind, title, body, deeplink, outbox_event_id)
  select %L, 'booking', 'Código de confirmación',
    'Comparte este código con tu maestro al terminar el servicio: 111111',
    concat('/reserva/', %L), id
  from legacy;
  insert into public.outbox_events
    (type, recipient_id, channel, template_key, dedupe_key, payload)
  values
    ('service_confirmation.requested', %L, 'email', 'service_confirmation.requested',
     concat(%L, ':', gen_random_uuid()), jsonb_build_object('booking_id', %L, 'code', '222222')),
    ('service_confirmation.requested', %L, 'push', 'service_confirmation.requested',
     concat(%L, ':', gen_random_uuid()), jsonb_build_object('booking_id', %L, 'code', '333333'));

  create or replace function public.obs43_try_request(p_booking_id uuid, p_provider_id uuid, p_key text, p_code text)
  returns text language plpgsql security definer set search_path = '' as $try$
  begin
    perform public.request_service_confirmation(
      p_booking_id,
      p_provider_id,
      p_code, repeat('c', 64), 30, p_key
    );
    return 'OK';
  exception when others then
    return sqlerrm;
  end;
  $try$;
  revoke all on function public.obs43_try_request(uuid, uuid, text, text) from public, anon, authenticated;
  grant execute on function public.obs43_try_request(uuid, uuid, text, text) to service_role;
$fixture$,
  (select client_id::text from obs43_ids),
  concat('obs43-race-client-', (select booking_id from obs43_ids), '@example.test'),
  (select provider_id::text from obs43_ids),
  concat('obs43-race-provider-', (select booking_id from obs43_ids), '@example.test'),
  (select client_id::text from obs43_ids), (select provider_id::text from obs43_ids),
  (select provider_id::text from obs43_ids), (select provider_id::text from obs43_ids),
  (select category_id::text from obs43_ids), concat('obs43-race-', (select booking_id from obs43_ids)),
  (select service_id::text from obs43_ids), (select provider_id::text from obs43_ids),
  (select category_id::text from obs43_ids), (select booking_id::text from obs43_ids),
  (select service_id::text from obs43_ids), (select client_id::text from obs43_ids),
  (select provider_id::text from obs43_ids),
  (select client_id::text from obs43_ids), (select legacy_prefix from obs43_ids),
  (select booking_id::text from obs43_ids),
  (select client_id::text from obs43_ids), (select booking_id::text from obs43_ids),
  (select client_id::text from obs43_ids), (select legacy_prefix from obs43_ids),
  (select booking_id::text from obs43_ids),
  (select client_id::text from obs43_ids), (select legacy_prefix from obs43_ids),
  (select booking_id::text from obs43_ids)
));

select dblink_connect(
  'obs43_race_a',
  'host=host.docker.internal port=54322 dbname=postgres user=postgres password=postgres'
);
select dblink_connect(
  'obs43_race_b',
  'host=host.docker.internal port=54322 dbname=postgres user=postgres password=postgres'
);
select dblink_send_query('obs43_race_a', format(
  'select public.obs43_try_request(%L::uuid, %L::uuid, %L, %L)',
  (select booking_id::text from obs43_ids), (select provider_id::text from obs43_ids),
  (select key_a from obs43_ids), '123456'));
select dblink_send_query('obs43_race_b', format(
  'select public.obs43_try_request(%L::uuid, %L::uuid, %L, %L)',
  (select booking_id::text from obs43_ids), (select provider_id::text from obs43_ids),
  (select key_b from obs43_ids), '654321'));

create temporary table obs43_race_results(value text);
insert into obs43_race_results(value)
  select value from dblink_get_result('obs43_race_a') as t(value text)
  union all
  select value from dblink_get_result('obs43_race_b') as t(value text);

select is((select count(*)::int from obs43_race_results where value = 'OK'), 1,
  'only one concurrent request can create the active OTP');
select is((select count(*)::int from obs43_race_results where value = 'CONFIRMATION_ACTIVE'), 1,
  'the competing request is rejected while an OTP is active');
select is((select count(*)::int from public.service_confirmations
  where booking_id = (select booking_id from obs43_ids)), 1,
  'concurrent requests leave one confirmation row');
select is((select count(*)::int from public.service_confirmations
  where booking_id = (select booking_id from obs43_ids) and status = 'pending'), 1,
  'concurrent requests leave exactly one pending confirmation');
select is((select count(*)::int from public.booking_events
  where booking_id = (select booking_id from obs43_ids)), 1,
  'only the successful request creates a confirmation event');
select is((select count(*)::int from public.outbox_events
  where dedupe_key like 'service-confirmation:%'
    and payload->>'booking_id' = (select booking_id::text from obs43_ids)), 3,
  'only the successful request creates three deduped outbox events');
select is((select count(*)::int from public.outbox_events
  where dedupe_key like 'service-confirmation:%'
    and payload->>'booking_id' = (select booking_id::text from obs43_ids)
    and channel = 'in_app' and payload ? 'code'), 1,
  'only the current pending in-app event retains an OTP');
select is((select count(*)::int from public.outbox_events
  where dedupe_key like 'service-confirmation:%'
    and payload->>'booking_id' = (select booking_id::text from obs43_ids)
    and channel in ('email', 'push') and payload ? 'code'), 0,
  'email and push events never retain an OTP');
select is((select count(*)::int from public.idempotency_keys
  where key in ((select key_a from obs43_ids), (select key_b from obs43_ids))), 1,
  'only the successful request registers idempotency');
select is((select count(*)::int from public.outbox_events
  where dedupe_key like (select legacy_prefix || ':%' from obs43_ids) and payload ? 'code'), 0,
  'historical events are redacted before they can be retried');
select is((select count(*)::int from public.outbox_events
  where dedupe_key like (select legacy_prefix || ':%' from obs43_ids) and status = 'failed'
    and last_error_code = 'HISTORICAL_OTP_REDACTED'), 3,
  'historical events are terminally blocked after redaction');
select is((select count(*)::int from public.notifications
  where outbox_event_id in (
    select o.id from public.outbox_events o
    where o.dedupe_key like (select legacy_prefix || ':%' from obs43_ids)
      and o.channel = 'in_app'
      and o.payload->>'booking_id' = (select booking_id::text from obs43_ids)
  )
    and profile_id = (select client_id from obs43_ids)
    and title = 'Código de confirmación'
    and body = 'Esta confirmación expiró. Solicita una nueva confirmación.'), 1,
  'delivered historical in-app notification is redacted');

select dblink_disconnect('obs43_race_a');
select dblink_disconnect('obs43_race_b');
select dblink_exec('obs43_setup', 'drop function public.obs43_try_request(uuid, uuid, text, text)');
select dblink_disconnect('obs43_setup');

select * from finish();
