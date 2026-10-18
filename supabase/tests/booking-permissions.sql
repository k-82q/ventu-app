select no_plan();

select ok(
  has_function_privilege(
    'authenticated',
    'public.get_booking_permissions(uuid[], uuid)',
    'execute'
  ) = false,
  'authenticated cannot execute the internal permissions RPC'
);
select ok(
  has_function_privilege(
    'anon',
    'public.get_booking_permissions(uuid[], uuid)',
    'execute'
  ) = false,
  'anon cannot execute the internal permissions RPC'
);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('71000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs97-client@example.test', '', now()),
  ('72000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs97-provider@example.test', '', now()),
  ('73000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs97-outsider@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values
  ('71000000-0000-4000-8000-000000000001', 'OBS97 Client', false),
  ('72000000-0000-4000-8000-000000000002', 'OBS97 Provider', true),
  ('73000000-0000-4000-8000-000000000003', 'OBS97 Outsider', false)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('72000000-0000-4000-8000-000000000002', 'OBS97 Provider', 'America/Santiago')
on conflict (profile_id) do update
set trade = excluded.trade, timezone = excluded.timezone;
insert into public.categories (id, slug, name, is_active)
values ('74000000-0000-4000-8000-000000000004', 'obs97-test', 'OBS97 Test', true)
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
values ('75000000-0000-4000-8000-000000000005', '72000000-0000-4000-8000-000000000002', '74000000-0000-4000-8000-000000000004', 'OBS97 Test Service', 1000, true)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '72000000-0000-4000-8000-000000000002', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values
  ('76000000-0000-4000-8000-000000000006', '75000000-0000-4000-8000-000000000005', '71000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000002', '2031-07-01T15:00:00Z', 1000),
  ('76000000-0000-4000-8000-000000000007', '75000000-0000-4000-8000-000000000005', '73000000-0000-4000-8000-000000000003', '72000000-0000-4000-8000-000000000002', '2031-07-02T15:00:00Z', 1000)
on conflict (id) do nothing;
select * from public.transition_booking(
  '76000000-0000-4000-8000-000000000007'::uuid,
  '72000000-0000-4000-8000-000000000002'::uuid,
  'requested'::public.booking_status,
  'accepted'::public.booking_status,
  'obs97-terminal-accepted'
);
select * from public.transition_booking(
  '76000000-0000-4000-8000-000000000007'::uuid,
  '72000000-0000-4000-8000-000000000002'::uuid,
  'accepted'::public.booking_status,
  'in_progress'::public.booking_status,
  'obs97-terminal-in-progress'
);
select * from public.transition_booking(
  '76000000-0000-4000-8000-000000000007'::uuid,
  '72000000-0000-4000-8000-000000000002'::uuid,
  'in_progress'::public.booking_status,
  'completion_requested'::public.booking_status,
  'obs97-terminal-completion-requested'
);
select * from public.transition_booking(
  '76000000-0000-4000-8000-000000000007'::uuid,
  '73000000-0000-4000-8000-000000000003'::uuid,
  'completion_requested'::public.booking_status,
  'completed'::public.booking_status,
  'obs97-terminal-completed'
);

set role service_role;
select is(
  (select count(*)::int from public.get_booking_permissions(
    array[
      '76000000-0000-4000-8000-000000000006'::uuid,
      '76000000-0000-4000-8000-000000000007'::uuid,
      '77000000-0000-4000-8000-000000000008'::uuid,
      '76000000-0000-4000-8000-000000000006'::uuid
    ],
    '71000000-0000-4000-8000-000000000001'::uuid
  )),
  1,
  'batch returns only accessible bookings and deduplicates ids'
);
select is(
  (select allowed_transitions::text from public.get_booking_permissions(
    array['76000000-0000-4000-8000-000000000006'::uuid],
    '71000000-0000-4000-8000-000000000001'::uuid
  )),
  '{cancelled}',
  'client receives only its own transitions'
);
select is(
  (select count(*)::int from public.get_booking_permissions(
    array['76000000-0000-4000-8000-000000000006'::uuid],
    '72000000-0000-4000-8000-000000000002'::uuid
  )),
  1,
  'provider receives its own booking permissions'
);
select is(
  (select count(*)::int from public.get_booking_permissions(
    array['76000000-0000-4000-8000-000000000006'::uuid],
    '73000000-0000-4000-8000-000000000003'::uuid
  )),
  0,
  'outsider receives no permissions'
);
select is(
  (select allowed_transitions::text from public.get_booking_permissions(
    array['76000000-0000-4000-8000-000000000007'::uuid],
    '72000000-0000-4000-8000-000000000002'::uuid
  )),
  '{}',
  'terminal bookings expose no transitions'
);
reset role;

select is(
  public.booking_allowed_transitions(
    '20000000-0000-4000-8000-000000000002'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    'requested'::public.booking_status
  )::text,
  '{accepted,rejected,cancelled}',
  'provider permissions use the OBS-30 requested matrix'
);
select is(
  public.booking_allowed_transitions(
    '10000000-0000-4000-8000-000000000001'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    'completion_requested'::public.booking_status
  )::text,
  '{completed,cancelled}',
  'client permissions use the OBS-30 completion matrix'
);
select is(
  public.booking_allowed_transitions(
    '30000000-0000-4000-8000-000000000003'::uuid,
    '10000000-0000-4000-8000-000000000001'::uuid,
    '20000000-0000-4000-8000-000000000002'::uuid,
    'requested'::public.booking_status
  )::text,
  '{}',
  'outsiders have no permissions'
);

delete from public.booking_events where booking_id in ('76000000-0000-4000-8000-000000000006', '76000000-0000-4000-8000-000000000007');
delete from public.idempotency_keys where key like 'obs97-terminal-%';
delete from public.bookings where id in ('76000000-0000-4000-8000-000000000006', '76000000-0000-4000-8000-000000000007');
delete from public.services where id = '75000000-0000-4000-8000-000000000005';
delete from public.categories where id = '74000000-0000-4000-8000-000000000004';
delete from public.profiles where id in ('71000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000002', '73000000-0000-4000-8000-000000000003');
delete from auth.users where id in ('71000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000002', '73000000-0000-4000-8000-000000000003');

select * from finish();
