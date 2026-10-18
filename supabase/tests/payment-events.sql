create extension if not exists dblink;

select no_plan();
select set_config('obs51.prefix', 'obs51-' || txid_current()::text || '-', false);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.payment_events'::regclass),
  'payment_events has RLS enabled'
);
select ok(
  has_table_privilege('service_role', 'public.payment_events', 'INSERT')
    and has_column_privilege('service_role', 'public.payment_events', 'result', 'UPDATE')
    and has_column_privilege('service_role', 'public.payment_events', 'processed_at', 'UPDATE'),
  'service_role can write payment events'
);
select ok(
  not has_table_privilege('anon', 'public.payment_events', 'SELECT')
    and not has_table_privilege('anon', 'public.payment_events', 'INSERT')
    and not has_table_privilege('anon', 'public.payment_events', 'UPDATE')
    and not has_table_privilege('anon', 'public.payment_events', 'DELETE'),
  'anon cannot access payment events'
);
select ok(
  not has_table_privilege('authenticated', 'public.payment_events', 'SELECT')
    and not has_table_privilege('authenticated', 'public.payment_events', 'INSERT')
    and not has_table_privilege('authenticated', 'public.payment_events', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.payment_events', 'DELETE'),
  'authenticated cannot access payment events'
);
select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'payment_events' and column_name = 'payload'),
  0,
  'raw payload is not stored'
);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values ('51000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
  'obs51@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values ('51000000-0000-4000-8000-000000000001', 'OBS51 Fixture', false)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('51000000-0000-4000-8000-000000000001', 'OBS51 Fixture', 'America/Santiago')
on conflict (profile_id) do update set timezone = excluded.timezone;
insert into public.categories (id, slug, name)
values ('51000000-0000-4000-8000-000000000002', 'obs51-test', 'OBS51 Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('51000000-0000-4000-8000-000000000003',
  '51000000-0000-4000-8000-000000000001',
  '51000000-0000-4000-8000-000000000002', 'OBS51 Test Service', 1000)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '51000000-0000-4000-8000-000000000001', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values ('51000000-0000-4000-8000-000000000004',
  '51000000-0000-4000-8000-000000000003',
  '51000000-0000-4000-8000-000000000001',
  '51000000-0000-4000-8000-000000000001', '2031-01-01T00:00:00Z', 1000)
on conflict (id) do nothing;
insert into public.payments (
  id, booking_id, idempotency_key, gross_amount, platform_fee, processor_fee, provider_net
)
values ('51000000-0000-4000-8000-000000000005',
  '51000000-0000-4000-8000-000000000004', 'obs51-fixture-payment', 1000, 0, 0, 1000)
on conflict (id) do nothing;

select throws_ok(
  $$insert into public.payment_events(external_event_id, payload_hash)
    values ('', repeat('a', 64))$$,
  '23514', null, 'empty external identity is rejected'
);
select throws_ok(
  $$insert into public.payment_events(external_event_id, payload_hash)
    values ('obs51-invalid-hash', repeat('A', 64))$$,
  '23514', null, 'non-lowercase hash is rejected'
);
select throws_ok(
  $$insert into public.payment_events(external_event_id, payload_hash, result, processed_at)
    values ('obs51-retry-with-date', repeat('b', 64), 'retry_pending', now())$$,
  '23514', null, 'retry_pending cannot be terminal'
);
select throws_ok(
  $$insert into public.payment_events(external_event_id, payload_hash, result)
    values ('obs51-applied-without-date', repeat('c', 64), 'applied')$$,
  '23514', null, 'terminal result requires processed_at'
);

insert into public.payment_events(external_event_id, payload_hash, result)
values (format('mp:payment:notification:%sretry', current_setting('obs51.prefix')), repeat('d', 64), 'retry_pending');

select is(
  (select received_at is not null and processed_at is null
      and result = 'retry_pending'
    from public.payment_events
    where external_event_id = format('mp:payment:notification:%sretry', current_setting('obs51.prefix'))),
  true,
  'retry_pending keeps processed_at null and receives server time'
);

update public.payment_events
set result = 'applied', processed_at = received_at + interval '1 second'
where external_event_id = format('mp:payment:notification:%sretry', current_setting('obs51.prefix'));

select is(
  (select processed_at >= received_at and result = 'applied'
    from public.payment_events
    where external_event_id = format('mp:payment:notification:%sretry', current_setting('obs51.prefix'))),
  true,
  'terminal result records a coherent completion time'
);

select throws_ok(
  $$update public.payment_events
    set external_event_id = 'obs51-mutated'
    where external_event_id = format('mp:payment:notification:%sretry', current_setting('obs51.prefix'))$$,
  null, null, 'external identity is immutable'
);
select throws_ok(
  $$update public.payment_events
    set payload_hash = repeat('e', 64)
    where external_event_id = format('mp:payment:notification:%sretry', current_setting('obs51.prefix'))$$,
  null, null, 'payload hash is immutable'
);
select throws_ok(
  $$update public.payment_events
    set received_at = received_at + interval '1 second'
    where external_event_id = format('mp:payment:notification:%sretry', current_setting('obs51.prefix'))$$,
  null, null, 'received time is immutable'
);
select throws_ok(
  $$delete from public.payment_events
    where external_event_id = format('mp:payment:notification:%sretry', current_setting('obs51.prefix'))$$,
  null, null, 'payment events cannot be deleted'
);

select throws_ok(
  $$insert into public.payment_events(external_event_id, payload_hash)
    values (format('mp:payment:notification:%sretry', current_setting('obs51.prefix')), repeat('f', 64))$$,
  null, null, 'duplicate identity is rejected'
);

insert into public.payment_events(payment_id, external_event_id, payload_hash)
values
  ('51000000-0000-4000-8000-000000000005', format('mp:payment:notification:%sresource-1', current_setting('obs51.prefix')), repeat('2', 64)),
  ('51000000-0000-4000-8000-000000000005', format('mp:payment:notification:%sresource-2', current_setting('obs51.prefix')), repeat('3', 64));
select is(
  (select count(*)::int from public.payment_events
    where external_event_id like format('mp:payment:notification:%sresource-%%', current_setting('obs51.prefix'))),
  2,
  'different notifications for one payment remain separate events'
);

insert into public.payment_events(external_event_id, payload_hash)
values (format('%srace', current_setting('obs51.prefix')), repeat('1', 64))
on conflict (external_event_id) do nothing;
insert into public.payment_events(external_event_id, payload_hash)
values (format('%srace', current_setting('obs51.prefix')), repeat('1', 64))
on conflict (external_event_id) do nothing;
select is(
  (select count(*)::int from public.payment_events where external_event_id = format('%srace', current_setting('obs51.prefix'))),
  1,
  'repeated notification inserts converge to one row'
);

-- ── Fix OBS-51/58-60: resolver payment_id desde un evento en cuarentena ────
select ok(
  has_column_privilege('service_role', 'public.payment_events', 'payment_id', 'UPDATE'),
  'service_role can update payment_id (granted in 20261012100400)'
);

insert into public.payment_events(external_event_id, payload_hash, result)
values (format('%squarantined', current_setting('obs51.prefix')), repeat('9', 64), 'quarantined');

select lives_ok(
  format(
    $$update public.payment_events set payment_id = %L, result = 'applied', processed_at = now()
      where external_event_id = %L$$,
    '51000000-0000-4000-8000-000000000005',
    format('%squarantined', current_setting('obs51.prefix'))
  ),
  'resolving payment_id from null to a real payment is allowed (the OBS-51 bug)'
);
select is(
  (select payment_id from public.payment_events
    where external_event_id = format('%squarantined', current_setting('obs51.prefix'))),
  '51000000-0000-4000-8000-000000000005'::uuid,
  'payment_id was actually persisted'
);
select throws_ok(
  format(
    $$update public.payment_events set payment_id = gen_random_uuid()
      where external_event_id = %L$$,
    format('%squarantined', current_setting('obs51.prefix'))
  ),
  null, null, 'once resolved, payment_id is immutable again'
);

select * from finish();
