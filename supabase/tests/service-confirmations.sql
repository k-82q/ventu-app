-- OBS-53: service_confirmations — una activa por reserva, código solo como
-- hash, máquina de estados, y escritura restringida a service_role.

select no_plan();

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('53000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs53-client@example.test', '', now()),
  ('53000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs53-provider@example.test', '', now()),
  ('53000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs53-outsider@example.test', '', now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, is_provider)
values
  ('53000000-0000-4000-8000-000000000001', 'OBS53 Client', false),
  ('53000000-0000-4000-8000-000000000002', 'OBS53 Provider', true),
  ('53000000-0000-4000-8000-000000000003', 'OBS53 Outsider', false)
on conflict (id) do nothing;

insert into public.categories (id, slug, name)
values ('53000000-0000-4000-8000-000000000004', 'obs53-test', 'OBS53 Test')
on conflict (id) do nothing;

insert into public.services (id, provider_id, category_id, title, price_clp)
values ('53000000-0000-4000-8000-000000000005',
  '53000000-0000-4000-8000-000000000002',
  '53000000-0000-4000-8000-000000000004', 'OBS53 Test Service', 1000)
on conflict (id) do nothing;

insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values ('53000000-0000-4000-8000-000000000006',
  '53000000-0000-4000-8000-000000000005',
  '53000000-0000-4000-8000-000000000001',
  '53000000-0000-4000-8000-000000000002', '2031-01-01T00:00:00Z', 1000)
on conflict (id) do nothing;

-- ── Forma del esquema ────────────────────────────────────────────────────
select is(
  (select array_agg(enumlabel order by enumsortorder)
    from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'service_confirmation_status'),
  array['not_requested', 'pending', 'confirmed', 'expired', 'blocked_by_case', 'admin_resolved'],
  'service_confirmation_status tiene los seis estados del ticket'
);
select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'service_confirmations'
      and column_name in ('code', 'plain_code', 'otp_code')),
  0,
  'no existe ninguna columna de código en texto plano'
);

-- ── Privilegios: escritura solo de service_role ──────────────────────────
select ok(
  not has_table_privilege('authenticated', 'public.service_confirmations', 'INSERT')
    and not has_table_privilege('authenticated', 'public.service_confirmations', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.service_confirmations', 'DELETE'),
  'authenticated no puede escribir en service_confirmations'
);
select ok(
  not has_table_privilege('anon', 'public.service_confirmations', 'SELECT')
    and not has_table_privilege('anon', 'public.service_confirmations', 'INSERT'),
  'anon no tiene acceso a service_confirmations'
);
select ok(
  has_column_privilege('authenticated', 'public.service_confirmations', 'status', 'SELECT')
    and has_column_privilege('authenticated', 'public.service_confirmations', 'expires_at', 'SELECT'),
  'authenticated puede leer el estado y la expiración'
);
select ok(
  not has_column_privilege('authenticated', 'public.service_confirmations', 'code_hash', 'SELECT')
    and not has_column_privilege('authenticated', 'public.service_confirmations', 'code_salt', 'SELECT'),
  'authenticated nunca puede leer el hash ni la sal del código'
);
select ok(
  has_table_privilege('service_role', 'public.service_confirmations', 'INSERT')
    and has_table_privilege('service_role', 'public.service_confirmations', 'UPDATE')
    and has_column_privilege('service_role', 'public.service_confirmations', 'code_hash', 'SELECT'),
  'service_role puede escribir y leer el hash completo'
);

-- ── Validaciones de columnas (como service_role, dueño del flujo OTP) ────
set local role service_role;

select throws_ok(
  $$insert into public.service_confirmations (booking_id, status, code_hash, code_salt)
    values ('53000000-0000-4000-8000-000000000006', 'pending', 'not-a-hash', 'salt')$$,
  '23514', null, 'un hash que no es hex-64 es rechazado'
);
select throws_ok(
  $$insert into public.service_confirmations (booking_id, status)
    values ('53000000-0000-4000-8000-000000000006', 'pending')$$,
  '23514', null, 'pending sin code_hash/code_salt es rechazado'
);

-- ── Como mucho una confirmación activa por reserva ───────────────────────
insert into public.service_confirmations (id, booking_id)
values ('53000000-0000-4000-8000-000000000007', '53000000-0000-4000-8000-000000000006');
select throws_ok(
  $$insert into public.service_confirmations (booking_id)
    values ('53000000-0000-4000-8000-000000000006')$$,
  '23505', null, 'una segunda confirmación activa para la misma reserva es rechazada'
);

-- ── Máquina de estados ────────────────────────────────────────────────────
select throws_ok(
  format(
    $$update public.service_confirmations set status = 'confirmed'
      where id = %L$$, '53000000-0000-4000-8000-000000000007'
  ),
  null, null, 'not_requested → confirmed (salta pending) es inválida'
);
select lives_ok(
  format(
    $$update public.service_confirmations
      set status = 'pending', code_hash = repeat('a', 64), code_salt = 'obs53-salt',
          expires_at = now() + interval '10 minutes', requested_by = %L
      where id = %L$$,
    '53000000-0000-4000-8000-000000000001', '53000000-0000-4000-8000-000000000007'
  ),
  'not_requested → pending con hash es válida'
);
select throws_ok(
  format(
    $$update public.service_confirmations set status = 'confirmed'
      where id = %L$$, '53000000-0000-4000-8000-000000000007'
  ),
  '23514', null, 'confirmed sin confirmed_by/confirmed_at es rechazada aunque la transición sea válida'
);
select lives_ok(
  format(
    $$update public.service_confirmations
      set status = 'confirmed', confirmed_by = %L, confirmed_at = now()
      where id = %L$$,
    '53000000-0000-4000-8000-000000000001', '53000000-0000-4000-8000-000000000007'
  ),
  'pending → confirmed con el actor completo es válida'
);
select throws_ok(
  format(
    $$update public.service_confirmations set status = 'pending'
      where id = %L$$, '53000000-0000-4000-8000-000000000007'
  ),
  null, null, 'confirmed es terminal'
);

-- La reserva ya no tiene confirmación activa: se puede abrir un nuevo intento.
select lives_ok(
  $$insert into public.service_confirmations (booking_id)
    values ('53000000-0000-4000-8000-000000000006')$$,
  'tras resolver la anterior, una nueva confirmación activa es válida'
);

reset role;

-- ── RLS: participantes ven su estado, un outsider no ve nada ────────────
set local role authenticated;
select set_config('request.jwt.claim.sub', '53000000-0000-4000-8000-000000000001', true);
select is(
  (select status from public.service_confirmations
    where id = '53000000-0000-4000-8000-000000000007'),
  'confirmed',
  'el cliente participante puede leer el estado de su confirmación'
);

select set_config('request.jwt.claim.sub', '53000000-0000-4000-8000-000000000003', true);
select is(
  (select count(*)::int from public.service_confirmations
    where booking_id = '53000000-0000-4000-8000-000000000006'),
  0,
  'un outsider no ve confirmaciones de una reserva ajena'
);
select throws_ok(
  $$insert into public.service_confirmations (booking_id)
    values ('53000000-0000-4000-8000-000000000006')$$,
  '42501', null, 'authenticated no puede crear confirmaciones directamente'
);
reset role;

delete from public.service_confirmations where booking_id = '53000000-0000-4000-8000-000000000006';
delete from public.bookings where id = '53000000-0000-4000-8000-000000000006';
delete from public.services where id = '53000000-0000-4000-8000-000000000005';
delete from public.categories where id = '53000000-0000-4000-8000-000000000004';
delete from public.profiles where id in (
  '53000000-0000-4000-8000-000000000001', '53000000-0000-4000-8000-000000000002',
  '53000000-0000-4000-8000-000000000003'
);
delete from auth.users where id in (
  '53000000-0000-4000-8000-000000000001', '53000000-0000-4000-8000-000000000002',
  '53000000-0000-4000-8000-000000000003'
);

select * from finish();
