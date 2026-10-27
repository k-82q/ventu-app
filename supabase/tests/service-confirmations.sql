-- OBS-53: service_confirmations — una activa por reserva, código solo como
-- hash (sin sal separada: el pepper vive en la Edge Function), máquina de
-- estados acotada y escritura restringida a service_role.

select no_plan();
select set_config('obs53.prefix', 'obs53-' || txid_current()::text || '-', false);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.service_confirmations'::regclass),
  'service_confirmations has RLS enabled'
);
select ok(
  not has_table_privilege('anon', 'public.service_confirmations', 'SELECT')
    and not has_table_privilege('anon', 'public.service_confirmations', 'INSERT'),
  'anon has no access to service_confirmations'
);
select ok(
  not has_table_privilege('authenticated', 'public.service_confirmations', 'SELECT')
    and not has_table_privilege('authenticated', 'public.service_confirmations', 'INSERT')
    and not has_table_privilege('authenticated', 'public.service_confirmations', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.service_confirmations', 'DELETE'),
  'authenticated has no direct access — only confirm-completion/request-completion read the code'
);
select ok(
  has_table_privilege('service_role', 'public.service_confirmations', 'INSERT')
    and has_table_privilege('service_role', 'public.service_confirmations', 'SELECT')
    and has_column_privilege('service_role', 'public.service_confirmations', 'code_hash', 'SELECT')
    and has_column_privilege('service_role', 'public.service_confirmations', 'status', 'UPDATE'),
  'service_role can write and read the full row, including the hash'
);
select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'service_confirmations'
      and column_name in ('code', 'plain_code', 'otp_code', 'code_salt')),
  0,
  'no plain-text code column, and no separate salt column'
);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('53000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs53-client@example.test', '', now()),
  ('53000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs53-provider@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values
  ('53000000-0000-4000-8000-000000000001', 'OBS53 Client', false),
  ('53000000-0000-4000-8000-000000000002', 'OBS53 Provider', true)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('53000000-0000-4000-8000-000000000002', 'OBS53 Provider', 'America/Santiago')
on conflict (profile_id) do update
set trade = excluded.trade, timezone = excluded.timezone;
insert into public.categories (id, slug, name)
values ('53000000-0000-4000-8000-000000000004', 'obs53-test', 'OBS53 Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('53000000-0000-4000-8000-000000000005',
  '53000000-0000-4000-8000-000000000002',
  '53000000-0000-4000-8000-000000000004', 'OBS53 Test Service', 1000)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '53000000-0000-4000-8000-000000000002', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values ('53000000-0000-4000-8000-000000000006',
  '53000000-0000-4000-8000-000000000005',
  '53000000-0000-4000-8000-000000000001',
  '53000000-0000-4000-8000-000000000002', '2031-01-01T00:00:00Z', 1000)
on conflict (id) do nothing;

set local role service_role;

select throws_ok(
  format(
    $$insert into public.service_confirmations (booking_id, code_hash, requested_by, expires_at)
      values (%L, 'not-a-hash', %L, now() + interval '30 minutes')$$,
    '53000000-0000-4000-8000-000000000006', '53000000-0000-4000-8000-000000000002'
  ),
  '23514', null, 'a hash that is not hex-64 is rejected'
);
select throws_ok(
  $$insert into public.service_confirmations (booking_id)
    values ('53000000-0000-4000-8000-000000000006')$$,
  '23502', null, 'code_hash, requested_by and expires_at are not nullable'
);

insert into public.service_confirmations (id, booking_id, code_hash, requested_by, expires_at)
values (
  '53000000-0000-4000-8000-000000000007', '53000000-0000-4000-8000-000000000006',
  repeat('a', 64), '53000000-0000-4000-8000-000000000002', now() + interval '30 minutes'
);
select is(
  (select status from public.service_confirmations where id = '53000000-0000-4000-8000-000000000007'),
  'pending',
  'a new confirmation starts pending'
);

select throws_ok(
  format(
    $$insert into public.service_confirmations (booking_id, code_hash, requested_by, expires_at)
      values (%L, %L, %L, now() + interval '30 minutes')$$,
    '53000000-0000-4000-8000-000000000006', repeat('b', 64), '53000000-0000-4000-8000-000000000002'
  ),
  '23505', null, 'a second pending confirmation for the same booking is rejected'
);

-- ── Máquina de estados ────────────────────────────────────────────────────
select lives_ok(
  $$update public.service_confirmations set status = 'pending'
    where id = '53000000-0000-4000-8000-000000000007'$$,
  'pending → pending without an actual status change is a no-op'
);
select throws_ok(
  format(
    $$update public.service_confirmations
      set id = %L where id = %L$$,
    gen_random_uuid(), '53000000-0000-4000-8000-000000000007'
  ),
  null, null, 'identity columns are immutable'
);
select lives_ok(
  format(
    $$update public.service_confirmations
      set status = 'confirmed', confirmed_by = %L, confirmed_at = now()
      where id = %L$$,
    '53000000-0000-4000-8000-000000000001', '53000000-0000-4000-8000-000000000007'
  ),
  'pending → confirmed with the actor is valid'
);
select throws_ok(
  $$update public.service_confirmations set status = 'pending'
    where id = '53000000-0000-4000-8000-000000000007'$$,
  null, null, 'confirmed is terminal'
);
select throws_ok(
  $$delete from public.service_confirmations
    where id = '53000000-0000-4000-8000-000000000007'$$,
  null, null, 'service_confirmations is append-only'
);

-- Resuelta la anterior, se puede abrir un nuevo intento para la misma reserva.
select lives_ok(
  format(
    $$insert into public.service_confirmations (booking_id, code_hash, requested_by, expires_at)
      values (%L, %L, %L, now() + interval '30 minutes')$$,
    '53000000-0000-4000-8000-000000000006', repeat('c', 64), '53000000-0000-4000-8000-000000000002'
  ),
  'once the previous confirmation is resolved, a new pending one is valid'
);

reset role;

-- Sin limpieza manual: service_confirmations es append-only (el trigger
-- bloquea cualquier DELETE, incluso para dueños de fila), igual que
-- payment_events (OBS-51). El prefijo con txid_current() evita colisiones
-- entre corridas sin depender de borrar filas al final.

select * from finish();
