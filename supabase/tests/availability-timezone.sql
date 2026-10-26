create extension if not exists dblink;

select no_plan();

select dblink_connect('obs34_setup', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_exec('obs34_setup', $fixture$
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values
    ('34000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs34-client@example.test', '', now()),
    ('34000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs34-provider@example.test', '', now()),
    ('34000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs34-outsider@example.test', '', now())
  on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_provider)
  values
    ('34000000-0000-4000-8000-000000000001', 'OBS34 Client', false),
    ('34000000-0000-4000-8000-000000000002', 'OBS34 Provider', true),
    ('34000000-0000-4000-8000-000000000003', 'OBS34 Outsider', false)
  on conflict (id) do update set is_provider = excluded.is_provider;
  delete from public.booking_events where booking_id::text like '34000000-0000-4000-9000-%';
  delete from public.bookings where id::text like '34000000-0000-4000-9000-%';
  insert into public.provider_profiles (profile_id, trade, timezone)
  values ('34000000-0000-4000-8000-000000000002', 'OBS34', 'America/Santiago')
  on conflict (profile_id) do update set timezone = excluded.timezone;
  insert into public.categories (id, slug, name, is_active)
  values ('34000000-0000-4000-8000-000000000004', 'obs34-test', 'OBS34 Test', true)
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
  values ('34000000-0000-4000-8000-000000000005', '34000000-0000-4000-8000-000000000002', '34000000-0000-4000-8000-000000000004', 'Default duration', 1000, true)
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp, duration_minutes, is_active)
  values ('34000000-0000-4000-8000-000000000006', '34000000-0000-4000-8000-000000000002', '34000000-0000-4000-8000-000000000004', 'Ninety minutes', 2000, 90, true)
  on conflict (id) do nothing;
  delete from public.availability where provider_id = '34000000-0000-4000-8000-000000000002';
  insert into public.availability (id, provider_id, weekday, start_time, end_time)
  values
    ('34000000-0000-4000-8100-000000000001', '34000000-0000-4000-8000-000000000002', 1, '09:00', '12:00'),
    ('34000000-0000-4000-8100-000000000002', '34000000-0000-4000-8000-000000000002', 1, '12:00', '13:00'),
    ('34000000-0000-4000-8100-000000000003', '34000000-0000-4000-8000-000000000002', 0, '23:00', '01:00'),
    ('34000000-0000-4000-8100-000000000004', '34000000-0000-4000-8000-000000000002', 1, '01:00', '02:00');
  create or replace function public.obs34_try_availability(
    p_id uuid, p_weekday smallint, p_start time, p_end time
  ) returns text language plpgsql as $try$
  begin
    insert into public.availability (id, provider_id, weekday, start_time, end_time)
    values (p_id, '34000000-0000-4000-8000-000000000002', p_weekday, p_start, p_end);
    return 'OK';
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
  create or replace function public.obs34_try_availability_update(
    p_id uuid, p_start time, p_end time
  ) returns text language plpgsql as $try$
  begin
    update public.availability
       set start_time = p_start, end_time = p_end
     where id = p_id;
    if not found then
      return 'NOT_FOUND';
    end if;
    return 'OK';
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
  create or replace function public.obs34_try_booking(
    p_id uuid, p_service uuid, p_start timestamptz
  ) returns text language plpgsql as $try$
  begin
    insert into public.bookings (
      id, service_id, client_id, provider_id, scheduled_at, amount_clp
    ) values (
      p_id, p_service, '34000000-0000-4000-8000-000000000001',
      '34000000-0000-4000-8000-000000000002', p_start, 1000
    );
    return 'OK';
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
  create or replace function public.obs34_try_provider_timezone(p_timezone text)
  returns text language plpgsql as $try$
  begin
    update public.provider_profiles
       set timezone = p_timezone
     where profile_id = '34000000-0000-4000-8000-000000000002';
    return 'OK';
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
  create or replace function public.obs34_booking_lock_then_insert(
    p_id uuid, p_service uuid, p_start timestamptz
  ) returns text language plpgsql as $try$
  begin
    perform 1 from public.provider_profiles
     where profile_id = '34000000-0000-4000-8000-000000000002'
     for share;
    perform pg_catalog.pg_sleep(0.5);
    return public.obs34_try_booking(p_id, p_service, p_start);
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
  create or replace function public.obs34_timezone_lock_then_update(p_timezone text)
  returns text language plpgsql as $try$
  begin
    update public.provider_profiles
       set timezone = p_timezone
     where profile_id = '34000000-0000-4000-8000-000000000002';
    perform pg_catalog.pg_sleep(0.5);
    return 'OK';
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
$fixture$);

select is(
  (select duration_minutes from public.services where id = '34000000-0000-4000-8000-000000000005'),
  60,
  'service duration defaults to 60 minutes'
);
select is(
  (select duration_minutes from public.services where id = '34000000-0000-4000-8000-000000000006'),
  90,
  'service accepts an explicit positive duration'
);
select throws_ok(
  $$update public.services set duration_minutes = 0 where id = '34000000-0000-4000-8000-000000000006'$$,
  '23514', null, 'service rejects a non-positive duration'
);

select throws_ok(
  $$update public.provider_profiles set timezone = 'Mars/Olympus' where profile_id = '34000000-0000-4000-8000-000000000002'$$,
  'P0001', 'INVALID_TIMEZONE', 'invalid IANA timezone is rejected'
);
select is(
  public.resolve_provider_local_time('2025-09-07 00:30', 'America/Santiago'),
  null::timestamptz,
  'nonexistent Santiago local time is omitted'
);
select is(
  public.resolve_provider_local_time('2025-04-05 23:30', 'America/Santiago'),
  '2025-04-06 02:30:00+00'::timestamptz,
  'ambiguous Santiago local time chooses the first chronological occurrence'
);
select is(
  public.resolve_provider_local_time('2025-07-15 10:00', 'America/Santiago') at time zone 'America/Santiago',
  '2025-07-15 10:00'::timestamp,
  'local to UTC to local round trip is coherent'
);

select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_availability(
    '34000000-0000-4000-8100-000000000005'::uuid, 2::smallint, '09:00'::time, '10:00'::time)$$) as t(value text)),
  'OK',
  'a non-overlapping weekly window is accepted'
);
select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_availability(
    '34000000-0000-4000-8100-000000000006'::uuid, 2::smallint, '10:00'::time, '11:00'::time)$$) as t(value text)),
  'OK',
  'adjacent weekly windows are accepted'
);
select like(
  (select value from dblink('obs34_setup', $$select public.obs34_try_availability(
    '34000000-0000-4000-8100-000000000007'::uuid, 1::smallint, '11:30'::time, '12:30'::time)$$) as t(value text)),
  '23P01:%'::text
);
select like(
  (select value from dblink('obs34_setup', $$select public.obs34_try_availability(
    '34000000-0000-4000-8100-000000000008'::uuid, 1::smallint, '00:30'::time, '01:30'::time)$$) as t(value text)),
  '23P01:%'::text
);
select like(
  (select value from dblink('obs34_setup', $$select public.obs34_try_availability(
    '34000000-0000-4000-8100-000000000009'::uuid, 3::smallint, '10:00'::time, '10:00'::time)$$) as t(value text)),
  '23514:%'::text
);

select dblink_connect('obs34_avail_a', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_connect('obs34_avail_b', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs34_avail_a', $$select public.obs34_try_availability('34000000-0000-4000-8100-000000000010'::uuid, 4::smallint, '09:00'::time, '11:00'::time)$$);
select dblink_send_query('obs34_avail_b', $$select public.obs34_try_availability('34000000-0000-4000-8100-000000000011'::uuid, 4::smallint, '10:00'::time, '12:00'::time)$$);
create temporary table obs34_availability_race(value text);
insert into obs34_availability_race(value)
  select value from dblink_get_result('obs34_avail_a') as t(value text)
  union all
  select value from dblink_get_result('obs34_avail_b') as t(value text);
select is((select count(*)::int from obs34_availability_race where value = 'OK'), 1, 'concurrent availability writes have one winner');
select is((select count(*)::int from obs34_availability_race where value like '23P01:%' or value like '40P01:%'), 1, 'concurrent availability overlap has one rejected write');

select dblink_connect('obs34_timezone_a', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_connect('obs34_timezone_b', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs34_timezone_a', $$select public.obs34_booking_lock_then_insert(
  '34000000-0000-4000-9000-000000000010',
  '34000000-0000-4000-8000-000000000005',
  '2030-01-07 15:00:00+00')$$);
select pg_catalog.pg_sleep(0.1);
select dblink_send_query('obs34_timezone_b', $$select public.obs34_try_provider_timezone('UTC')$$);
select is(
  (select value from dblink_get_result('obs34_timezone_a') as t(value text)),
  'OK',
  'booking-first timezone race commits the booking'
);
select is(
  (select value from dblink_get_result('obs34_timezone_b') as t(value text)),
  'P0001:PROVIDER_TIMEZONE_CHANGE_BLOCKED',
  'booking-first timezone race rejects the timezone change'
);
select is(
  (select timezone from public.provider_profiles where profile_id = '34000000-0000-4000-8000-000000000002'),
  'America/Santiago',
  'booking-first race preserves the current timezone'
);
select dblink_exec('obs34_setup', $$update public.bookings
  set status = 'cancelled'
  where id = '34000000-0000-4000-9000-000000000010'$$);

select dblink_connect('obs34_timezone_c', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_connect('obs34_timezone_d', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs34_timezone_c', $$select public.obs34_timezone_lock_then_update('UTC')$$);
select pg_catalog.pg_sleep(0.1);
select dblink_send_query('obs34_timezone_d', $$select public.obs34_try_booking(
  '34000000-0000-4000-9000-000000000011',
  '34000000-0000-4000-8000-000000000005',
  '2030-01-07 10:00:00+00')$$);
select is(
  (select value from dblink_get_result('obs34_timezone_c') as t(value text)),
  'OK',
  'timezone-first race commits the timezone update'
);
select is(
  (select value from dblink_get_result('obs34_timezone_d') as t(value text)),
  'OK',
  'booking waits for and validates against the new timezone'
);
select is(
  (select timezone from public.provider_profiles where profile_id = '34000000-0000-4000-8000-000000000002'),
  'UTC',
  'timezone-first race leaves the new timezone visible'
);
select dblink_exec('obs34_setup', $$update public.bookings
  set status = 'cancelled'
  where id = '34000000-0000-4000-9000-000000000011'$$);
select dblink_exec('obs34_setup', $$update public.provider_profiles
  set timezone = 'America/Santiago'
  where profile_id = '34000000-0000-4000-8000-000000000002'$$);

select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_booking(
    '34000000-0000-4000-9000-000000000001',
    '34000000-0000-4000-8000-000000000005',
    '2030-01-07 12:00:00+00')$$) as t(value text)),
  'OK',
  'booking inside Monday availability is accepted'
);
select is(
  (select duration_minutes from public.bookings where id = '34000000-0000-4000-9000-000000000001'),
  60,
  'booking snapshots the service duration'
);
select is(
  '2030-01-14 12:00:00+00'::timestamptz at time zone 'America/Santiago',
  '2030-01-14 09:00:00'::timestamp,
  'ninety-minute fixture starts at 09:00 Santiago on Monday'
);
select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_booking(
    '34000000-0000-4000-9000-000000000008',
    '34000000-0000-4000-8000-000000000006',
    '2030-01-14 12:00:00+00')$$) as t(value text)),
  'OK',
  'booking with explicit service duration is accepted inside availability'
);
select is(
  (select duration_minutes from public.bookings where id = '34000000-0000-4000-9000-000000000008'),
  90,
  'booking snapshots an explicit service duration'
);
select dblink_exec('obs34_setup', $$update public.services
  set duration_minutes = 120
  where id = '34000000-0000-4000-8000-000000000006'$$);
select is(
  (select duration_minutes from public.bookings where id = '34000000-0000-4000-9000-000000000008'),
  90,
  'service updates do not rewrite the booking duration snapshot'
);
select dblink_exec('obs34_setup', $$update public.services
  set duration_minutes = 90
  where id = '34000000-0000-4000-8000-000000000006'$$);
select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_provider_timezone('UTC')$$) as t(value text)),
  'P0001:PROVIDER_TIMEZONE_CHANGE_BLOCKED',
  'active bookings prevent silent timezone reinterpretation'
);
select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_booking(
    '34000000-0000-4000-9000-000000000009',
    '34000000-0000-4000-8000-000000000005',
    '2030-01-07 02:00:00+00')$$) as t(value text)),
  'OK',
  'booking fits an overnight Sunday window across the week boundary'
);
select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_booking(
    '34000000-0000-4000-9000-000000000002',
    '34000000-0000-4000-8000-000000000005',
    '2030-01-07 11:00:00+00')$$) as t(value text)),
  'P0001:BOOKING_OUTSIDE_AVAILABILITY',
  'booking outside provider availability is rejected'
);
select like(
  (select value from dblink('obs34_setup', $$select public.obs34_try_booking(
    '34000000-0000-4000-9000-000000000003',
    '34000000-0000-4000-8000-000000000005',
    '2030-01-07 12:30:00+00')$$) as t(value text)),
  '23P01:%'
);

select dblink_connect('obs34_booking_a', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_connect('obs34_booking_b', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs34_booking_a', $$select public.obs34_try_booking(
  '34000000-0000-4000-9000-000000000004',
  '34000000-0000-4000-8000-000000000005',
  '2030-01-07 15:00:00+00')$$);
select dblink_send_query('obs34_booking_b', $$select public.obs34_try_booking(
  '34000000-0000-4000-9000-000000000005',
  '34000000-0000-4000-8000-000000000005',
  '2030-01-07 15:00:00+00')$$);
create temporary table obs34_booking_race(value text);
insert into obs34_booking_race(value)
  select value from dblink_get_result('obs34_booking_a') as t(value text)
  union all
  select value from dblink_get_result('obs34_booking_b') as t(value text);
select is((select count(*)::int from obs34_booking_race where value = 'OK'), 1);
select is((select count(*)::int from obs34_booking_race where value like '23P01:%'), 1);

select dblink_exec('obs34_setup', $$update public.bookings
  set status = 'cancelled'
  where id = '34000000-0000-4000-9000-000000000001'$$);
select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_booking(
    '34000000-0000-4000-9000-000000000006',
    '34000000-0000-4000-8000-000000000005',
    '2030-01-07 12:30:00+00')$$) as t(value text)),
  'OK',
  'cancelling releases the occupied slot'
);
select dblink_exec('obs34_setup', $$update public.bookings
  set status = 'rejected'
  where id = '34000000-0000-4000-9000-000000000006'$$);
select is(
  (select value from dblink('obs34_setup', $$select public.obs34_try_booking(
    '34000000-0000-4000-9000-000000000007',
    '34000000-0000-4000-8000-000000000005',
    '2030-01-07 12:30:00+00')$$) as t(value text)),
  'OK',
  'rejecting releases the occupied slot'
);

select ok(
  exists (
    select 1 from public.get_provider_slots(
      '34000000-0000-4000-8000-000000000002',
      '34000000-0000-4000-8000-000000000005',
      '2030-01-07 00:00:00+00', '2030-01-08 00:00:00+00'
    ) where status = 'available' and reason = 'available'
  ),
  'slots RPC returns available slots'
);
select ok(
  exists (
    select 1 from public.get_provider_slots(
      '34000000-0000-4000-8000-000000000002',
      '34000000-0000-4000-8000-000000000005',
      '2030-01-07 00:00:00+00', '2030-01-08 00:00:00+00'
    ) where status = 'blocked' and reason = 'booked'
  ),
  'slots RPC returns blocked slots with a non-sensitive cause'
);
select is(
  (select count(*)::int
    from pg_catalog.pg_proc p
    cross join lateral unnest(p.proargnames) argument_name
    where p.oid = 'public.get_provider_slots(uuid,uuid,timestamptz,timestamptz)'::regprocedure
      and argument_name in ('booking_id', 'client_id')),
  0,
  'slots contract exposes no booking or client identifiers'
);

set role anon;
select lives_ok(
  $$select * from public.get_provider_slots(
    '34000000-0000-4000-8000-000000000002',
    '34000000-0000-4000-8000-000000000005',
    '2030-01-07 00:00:00+00', '2030-01-08 00:00:00+00'
  )$$,
  'anonymous catalog consumers may read sanitized slots'
);
reset role;

select dblink_connect('obs34_rls_provider', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_exec('obs34_rls_provider', 'set role authenticated');
select dblink_exec('obs34_rls_provider', $$set request.jwt.claim.sub = '34000000-0000-4000-8000-000000000002'$$);
select is(
  (select value from dblink('obs34_rls_provider', $$select public.obs34_try_availability(
    '34000000-0000-4000-8100-000000000012'::uuid, 5::smallint, '09:00'::time, '10:00'::time)$$) as t(value text)),
  'OK',
  'authenticated provider can insert availability with generated week span'
);
select is(
  (select value from dblink('obs34_rls_provider', $$select public.obs34_try_availability_update(
    '34000000-0000-4000-8100-000000000012'::uuid, '10:00'::time, '11:00'::time)$$) as t(value text)),
  'OK',
  'authenticated provider can update availability with generated week span'
);
select dblink_connect('obs34_rls_outsider', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_exec('obs34_rls_outsider', 'set role authenticated');
select dblink_exec('obs34_rls_outsider', $$set request.jwt.claim.sub = '34000000-0000-4000-8000-000000000003'$$);
select like(
  (select value from dblink('obs34_rls_outsider', $$select public.obs34_try_availability(
    '34000000-0000-4000-8100-000000000013'::uuid, 5::smallint, '09:00'::time, '10:00'::time)$$) as t(value text)),
  '42501:%'::text
);

select dblink_disconnect('obs34_avail_a');
select dblink_disconnect('obs34_avail_b');
select dblink_disconnect('obs34_booking_a');
select dblink_disconnect('obs34_booking_b');
select dblink_disconnect('obs34_timezone_a');
select dblink_disconnect('obs34_timezone_b');
select dblink_disconnect('obs34_timezone_c');
select dblink_disconnect('obs34_timezone_d');
select dblink_disconnect('obs34_rls_provider');
select dblink_disconnect('obs34_rls_outsider');
select dblink_exec('obs34_setup', $cleanup$
  drop function if exists public.obs34_try_availability(uuid, smallint, time, time);
  drop function if exists public.obs34_try_availability_update(uuid, time, time);
  drop function if exists public.obs34_try_booking(uuid, uuid, timestamptz);
  drop function if exists public.obs34_try_provider_timezone(text);
  drop function if exists public.obs34_booking_lock_then_insert(uuid, uuid, timestamptz);
  drop function if exists public.obs34_timezone_lock_then_update(text);
  delete from public.booking_events where booking_id::text like '34000000-0000-4000-9000-%';
  delete from public.bookings where id::text like '34000000-0000-4000-9000-%';
  delete from public.availability where provider_id = '34000000-0000-4000-8000-000000000002';
  delete from public.services where id in (
    '34000000-0000-4000-8000-000000000005',
    '34000000-0000-4000-8000-000000000006'
  );
  delete from public.categories where id = '34000000-0000-4000-8000-000000000004';
  delete from public.provider_profiles where profile_id = '34000000-0000-4000-8000-000000000002';
  delete from public.profiles where id in (
    '34000000-0000-4000-8000-000000000001',
    '34000000-0000-4000-8000-000000000002',
    '34000000-0000-4000-8000-000000000003'
  );
  delete from auth.users where id in (
    '34000000-0000-4000-8000-000000000001',
    '34000000-0000-4000-8000-000000000002',
    '34000000-0000-4000-8000-000000000003'
  );
$cleanup$);
select dblink_disconnect('obs34_setup');

select * from finish();
