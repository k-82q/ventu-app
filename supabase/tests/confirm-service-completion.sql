-- Fix OBS-67: confirm_service_completion debe persistir failed_attempts en
-- un intento inválido, y bloquear al quinto intento — antes se perdía porque
-- un RAISE EXCEPTION sin capturar revertía el UPDATE junto con la excepción.

select no_plan();
select set_config('obs67fix.prefix', 'obs67fix-' || txid_current()::text || '-', false);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('67100000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs67fix-client@example.test', '', now()),
  ('67100000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs67fix-provider@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values
  ('67100000-0000-4000-8000-000000000001', 'OBS67Fix Client', false),
  ('67100000-0000-4000-8000-000000000002', 'OBS67Fix Provider', true)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('67100000-0000-4000-8000-000000000002', 'OBS67Fix Provider', 'America/Santiago')
on conflict (profile_id) do update
set trade = excluded.trade, timezone = excluded.timezone;
insert into public.categories (id, slug, name)
values ('67100000-0000-4000-8000-000000000004', 'obs67fix-test', 'OBS67Fix Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('67100000-0000-4000-8000-000000000005',
  '67100000-0000-4000-8000-000000000002',
  '67100000-0000-4000-8000-000000000004', 'OBS67Fix Test Service', 1000)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '67100000-0000-4000-8000-000000000002', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, confirmation_status, amount_clp)
values ('67100000-0000-4000-8000-000000000006',
  '67100000-0000-4000-8000-000000000005',
  '67100000-0000-4000-8000-000000000001',
  '67100000-0000-4000-8000-000000000002', '2031-01-01T00:00:00Z', 'in_progress', 'pending', 1000)
on conflict (id) do nothing;
insert into public.service_confirmations (id, booking_id, code_hash, requested_by, expires_at)
values (
  '67100000-0000-4000-8000-000000000007', '67100000-0000-4000-8000-000000000006',
  repeat('a', 64), '67100000-0000-4000-8000-000000000002', now() + interval '30 minutes'
)
on conflict (id) do nothing;

set local role service_role;

-- Un intento inválido no lanza excepción, y failed_attempts queda commiteado.
select is(
  (select status from public.confirm_service_completion(
    '67100000-0000-4000-8000-000000000006', '67100000-0000-4000-8000-000000000002',
    '67100000-0000-4000-8000-000000000007', false, 'obs67fix-attempt-1'
  )),
  'invalid',
  'a wrong code returns invalid as data, not as an exception'
);
select is(
  (select failed_attempts from public.service_confirmations
    where id = '67100000-0000-4000-8000-000000000007'),
  1,
  'failed_attempts actually incremented after the invalid attempt (the OBS-67 bug)'
);

-- Tres intentos más (2, 3, 4): sigue 'invalid' y failed_attempts sube cada vez.
select is(
  (select status from public.confirm_service_completion(
    '67100000-0000-4000-8000-000000000006', '67100000-0000-4000-8000-000000000002',
    '67100000-0000-4000-8000-000000000007', false, 'obs67fix-attempt-2'
  )),
  'invalid', 'second wrong attempt also invalid'
);
select is(
  (select status from public.confirm_service_completion(
    '67100000-0000-4000-8000-000000000006', '67100000-0000-4000-8000-000000000002',
    '67100000-0000-4000-8000-000000000007', false, 'obs67fix-attempt-3'
  )),
  'invalid', 'third wrong attempt also invalid'
);
select is(
  (select status from public.confirm_service_completion(
    '67100000-0000-4000-8000-000000000006', '67100000-0000-4000-8000-000000000002',
    '67100000-0000-4000-8000-000000000007', false, 'obs67fix-attempt-4'
  )),
  'invalid', 'fourth wrong attempt also invalid'
);
select is(
  (select failed_attempts from public.service_confirmations
    where id = '67100000-0000-4000-8000-000000000007'),
  4,
  'failed_attempts reached 4 after four invalid attempts'
);

-- Quinto intento: bloquea, y el bloqueo también queda commiteado.
select is(
  (select status from public.confirm_service_completion(
    '67100000-0000-4000-8000-000000000006', '67100000-0000-4000-8000-000000000002',
    '67100000-0000-4000-8000-000000000007', false, 'obs67fix-attempt-5'
  )),
  'locked',
  'the fifth wrong attempt locks the confirmation'
);
select is(
  (select status from public.service_confirmations
    where id = '67100000-0000-4000-8000-000000000007'),
  'locked',
  'the row is actually persisted as locked'
);
select is(
  (select confirmation_status from public.bookings
    where id = '67100000-0000-4000-8000-000000000006'),
  'blocked_by_case',
  'the booking reflects the lock too'
);

reset role;

select * from finish();
