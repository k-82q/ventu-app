create extension if not exists dblink;

select no_plan();

-- The setup session commits these rows before the pgTAP session or race sessions read them.
select dblink_connect(
  'obs30_setup',
  format('dbname=%I user=%I', current_database(), current_user)
);

select dblink_exec('obs30_setup', $fixture$
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values
    ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs30-client@example.test', '', now()),
    ('20000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs30-provider@example.test', '', now()),
    ('30000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs30-outsider@example.test', '', now())
  on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_provider)
  values
    ('10000000-0000-4000-8000-000000000001', 'OBS30 Client', false),
    ('20000000-0000-4000-8000-000000000002', 'OBS30 Provider', true),
    ('30000000-0000-4000-8000-000000000003', 'OBS30 Outsider', false)
  on conflict (id) do update set is_provider = excluded.is_provider;
  insert into public.provider_profiles (profile_id, trade, timezone)
  values ('20000000-0000-4000-8000-000000000002', 'OBS30 Provider', 'America/Santiago')
  on conflict (profile_id) do update set timezone = excluded.timezone;
  insert into public.categories (id, slug, name, is_active)
  values ('40000000-0000-4000-8000-000000000004', 'obs30-test', 'OBS30 Test', true)
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
  values ('50000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000004', 'OBS30 Test Service', 1000, true)
  on conflict (id) do nothing;
  delete from public.booking_events where booking_id >= '60000000-0000-4000-8000-000000000006'::uuid and booking_id <= '60000000-0000-4000-8000-000000000015'::uuid;
  delete from public.idempotency_keys where key like 'obs30-%';
  delete from public.bookings where id >= '60000000-0000-4000-8000-000000000006'::uuid and id <= '60000000-0000-4000-8000-000000000015'::uuid;
  delete from public.availability where provider_id = '20000000-0000-4000-8000-000000000002';
  insert into public.availability (provider_id, weekday, start_time, end_time)
  select '20000000-0000-4000-8000-000000000002', weekday, '00:00', '23:59'
  from generate_series(0, 6) weekday;
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
  select id, '50000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002',
    scheduled_at, 1000
  from (values
    ('60000000-0000-4000-8000-000000000006'::uuid, '2031-06-01T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000007'::uuid, '2031-06-02T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000008'::uuid, '2031-06-03T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000009'::uuid, '2031-06-04T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000010'::uuid, '2031-06-05T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000011'::uuid, '2031-06-06T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000012'::uuid, '2031-06-07T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000013'::uuid, '2031-06-08T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000014'::uuid, '2031-06-09T15:00:00Z'::timestamptz),
    ('60000000-0000-4000-8000-000000000015'::uuid, '2031-06-10T15:00:00Z'::timestamptz)
  ) as fixtures(id, scheduled_at);
  select public.transition_booking('60000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000002', 'requested', 'accepted', 'obs30-terminal-fixture-accepted');
  select public.transition_booking('60000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000002', 'accepted', 'in_progress', 'obs30-terminal-fixture-in-progress');
  select public.transition_booking('60000000-0000-4000-8000-000000000011', '20000000-0000-4000-8000-000000000002', 'in_progress', 'completion_requested', 'obs30-terminal-fixture-completion-requested');
  select public.transition_booking('60000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'completion_requested', 'completed', 'obs30-terminal-fixture-completed');
  create or replace function public.obs30_try_transition(
    p_booking_id uuid, p_actor_id uuid, p_expected public.booking_status,
    p_to public.booking_status, p_key text
  ) returns text language plpgsql as $try$
  begin
    perform public.transition_booking(p_booking_id, p_actor_id, p_expected, p_to, p_key);
    return 'OK';
  exception when others then
    return sqlerrm;
  end;
  $try$;
$fixture$);

-- Keep fixture writes on autocommit dblink sessions so the pgTAP transaction
-- holds no row locks that could block the external cleanup.
select ok(
  (select value from dblink('obs30_setup', $call$
    select public.obs30_try_transition(
      '60000000-0000-4000-8000-000000000006',
      '20000000-0000-4000-8000-000000000002', 'requested', 'accepted', 'obs30-accept'
    )
  $call$) as t(value text)) = 'OK',
  'provider can accept a requested booking'
);
select is((select count(*)::int from public.booking_events where booking_id = '60000000-0000-4000-8000-000000000006'), 1, 'accept creates exactly one event');

select ok(
  (select value from dblink('obs30_setup', $call$
    select public.obs30_try_transition(
      '60000000-0000-4000-8000-000000000007',
      '20000000-0000-4000-8000-000000000002', 'requested', 'rejected', 'obs30-reject'
    )
  $call$) as t(value text)) = 'OK',
  'provider can reject a requested booking'
);
select is((select count(*)::int from public.booking_events where booking_id = '60000000-0000-4000-8000-000000000007'), 1, 'reject creates exactly one event');

select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('60000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000001', 'requested', 'accepted', 'obs30-wrong-role')$$) as t(value text)) = 'BOOKING_FORBIDDEN',
  'client cannot accept for provider'
);
select ok((select status::text from public.bookings where id = '60000000-0000-4000-8000-000000000008') = 'requested', 'wrong actor leaves booking unchanged');
select is((select count(*)::int from public.booking_events where booking_id = '60000000-0000-4000-8000-000000000008'), 0, 'wrong actor creates no event');

select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('60000000-0000-4000-8000-000000000009', '20000000-0000-4000-8000-000000000002', 'requested', 'completed', 'obs30-invalid')$$) as t(value text)) = 'INVALID_TRANSITION',
  'graph jump is rejected'
);
select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('60000000-0000-4000-8000-000000000010', '20000000-0000-4000-8000-000000000002', 'accepted', 'in_progress', 'obs30-stale')$$) as t(value text)) = 'BOOKING_STATE_CONFLICT',
  'stale expected status is rejected'
);
select ok((select status::text from public.bookings where id = '60000000-0000-4000-8000-000000000010') = 'requested', 'stale conflict leaves booking unchanged');
select is((select count(*)::int from public.booking_events where booking_id = '60000000-0000-4000-8000-000000000010'), 0, 'stale conflict creates no event');

select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('70000000-0000-4000-8000-000000000017', '20000000-0000-4000-8000-000000000002', 'requested', 'accepted', 'obs30-missing')$$) as t(value text)) = 'BOOKING_NOT_FOUND',
  'missing booking is rejected'
);
select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('60000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000001', 'completed', 'cancelled', 'obs30-terminal')$$) as t(value text)) = 'INVALID_TRANSITION',
  'terminal booking cannot transition'
);

select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('60000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000002', 'requested', 'accepted', 'obs30-idempotent')$$) as t(value text)) = 'OK',
  'idempotent command succeeds initially'
);
select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('60000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000002', 'requested', 'accepted', 'obs30-idempotent')$$) as t(value text)) = 'OK',
  'same idempotency key returns stored result'
);
select ok(
  (select value from dblink('obs30_setup', $$select public.obs30_try_transition('60000000-0000-4000-8000-000000000012', '20000000-0000-4000-8000-000000000002', 'requested', 'rejected', 'obs30-idempotent')$$) as t(value text)) = 'BOOKING_IDEMPOTENCY_MISMATCH',
  'changed request cannot reuse idempotency key'
);
select is((select count(*)::int from public.booking_events where booking_id = '60000000-0000-4000-8000-000000000012'), 1, 'idempotent retry does not duplicate event');
select ok((select response->>'status' from public.idempotency_keys where key = 'obs30-idempotent') = 'accepted', 'stored response matches booking transition');
select ok((select status::text from public.bookings where id = '60000000-0000-4000-8000-000000000012') = 'accepted', 'stored response matches final booking state');

select dblink_connect('obs30_race_a', format('dbname=%I user=%I', current_database(), current_user));
select dblink_connect('obs30_race_b', format('dbname=%I user=%I', current_database(), current_user));
select dblink_send_query('obs30_race_a', $race$select public.obs30_try_transition('60000000-0000-4000-8000-000000000015', '20000000-0000-4000-8000-000000000002', 'requested', 'accepted', 'obs30-race-a')$race$);
select dblink_send_query('obs30_race_b', $race$select public.obs30_try_transition('60000000-0000-4000-8000-000000000015', '20000000-0000-4000-8000-000000000002', 'requested', 'rejected', 'obs30-race-b')$race$);
create temporary table obs30_race_results(value text);
insert into obs30_race_results(value)
  select value from dblink_get_result('obs30_race_a') as t(value text)
  union all
  select value from dblink_get_result('obs30_race_b') as t(value text)
;
select is((select count(*)::int from obs30_race_results where value = 'OK'), 1, 'race has exactly one successful connection');
select is((select count(*)::int from obs30_race_results where value like '%BOOKING_STATE_CONFLICT%'), 1, 'race has exactly one stale conflict');
select is((select count(*)::int from public.bookings where id = '60000000-0000-4000-8000-000000000015' and status in ('accepted', 'rejected')), 1, 'concurrent commands have exactly one winner');
select is((select count(*)::int from public.booking_events where booking_id = '60000000-0000-4000-8000-000000000015'), 1, 'concurrent conflict creates exactly one event');

set role authenticated;
select throws_ok(
  $$select public.transition_booking('60000000-0000-4000-8000-000000000013', '20000000-0000-4000-8000-000000000002', 'requested', 'accepted', 'obs30-grant')$$,
  '42501', 'permission denied for function transition_booking', 'authenticated cannot call internal RPC'
);
reset role;

select dblink_disconnect('obs30_race_a');
select dblink_disconnect('obs30_race_b');
select dblink_exec('obs30_setup', $cleanup$
  drop function if exists public.obs30_try_transition(uuid, uuid, public.booking_status, public.booking_status, text);
  delete from public.booking_events where booking_id >= '60000000-0000-4000-8000-000000000006'::uuid and booking_id <= '60000000-0000-4000-8000-000000000015'::uuid;
  delete from public.idempotency_keys where key like 'obs30-%';
  delete from public.bookings where id >= '60000000-0000-4000-8000-000000000006'::uuid and id <= '60000000-0000-4000-8000-000000000015'::uuid;
  delete from public.services where id = '50000000-0000-4000-8000-000000000005';
  delete from public.categories where id = '40000000-0000-4000-8000-000000000004';
  delete from public.profiles where id in ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003');
  delete from auth.users where id in ('10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003');
$cleanup$);
select dblink_disconnect('obs30_setup');

select * from finish();
