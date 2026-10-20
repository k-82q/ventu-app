-- OBS-54 (alcance revisado por ADR-002, ver comentario en Jira del
-- 2026-10-12): bajo merchant-of-record + payout interno ya no hay OAuth
-- con el PSP. El criterio de aceptación completo es el flujo de datos
-- bancarios ya construido en un sprint anterior
-- (20261009000100_provider_bank_accounts.sql, src/api/maestro-bank.ts,
-- src/app/(app)/maestro/datos-bancarios.tsx) — pero no existía una prueba
-- pgTAP que lo cubriera específicamente. Esta prueba no agrega esquema
-- nuevo: solo verifica RLS y la ausencia de dato de tarjeta/token de PSP.

select plan(10);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('54000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs54-provider@example.test', '', now()),
  ('54000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs54-outsider@example.test', '', now()),
  ('54000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs54-admin@example.test', '', now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, is_provider, is_admin)
values
  ('54000000-0000-4000-8000-000000000001', 'OBS54 Provider', true, false),
  ('54000000-0000-4000-8000-000000000002', 'OBS54 Outsider', false, false),
  ('54000000-0000-4000-8000-000000000003', 'OBS54 Admin', false, true)
on conflict (id) do update set is_admin = excluded.is_admin;

insert into public.provider_profiles (profile_id)
values ('54000000-0000-4000-8000-000000000001')
on conflict (profile_id) do nothing;

-- ── No hay dato de tarjeta ni token de PSP (R-01 / criterio revisado) ─────
select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'provider_bank_accounts'
      and column_name in ('card_number', 'pan', 'cvv', 'psp_token', 'psp_customer_id')),
  0,
  'provider_bank_accounts no tiene columnas de tarjeta ni token de PSP'
);
select ok(
  not exists(
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'provider_payment_accounts'
  ),
  'no existe provider_payment_accounts (la subtarea de OAuth con el PSP se eliminó bajo ADR-002)'
);

-- ── Aislamiento RLS ────────────────────────────────────────────────────────
set role anon;
select is(
  (select count(*)::int from public.provider_bank_accounts),
  0,
  'anon no ve ningún dato bancario'
);
reset role;

set role authenticated;
select set_config('request.jwt.claim.sub', '54000000-0000-4000-8000-000000000001', false);

insert into public.provider_bank_accounts
  (provider_id, bank_name, account_type, account_number, holder_name, holder_rut)
values
  ('54000000-0000-4000-8000-000000000001', 'Banco de Chile', 'corriente', '00123456789', 'OBS54 Provider', '16.842.913-K');
select ok(
  (select count(*) = 1 from public.provider_bank_accounts
    where provider_id = '54000000-0000-4000-8000-000000000001'),
  'un proveedor autenticado puede dar de alta sus propios datos bancarios'
);

select ok(
  not has_column_privilege(
    'authenticated', 'public.provider_profiles', 'payout_ready', 'UPDATE'
  ),
  'un proveedor autenticado no puede modificar payout_ready directamente'
);
select throws_ok(
  $$update public.provider_profiles set payout_ready = true
      where profile_id = '54000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'payout_ready solo puede cambiarlo una operación confiable del backend'
);

select set_config('request.jwt.claim.sub', '54000000-0000-4000-8000-000000000002', false);
select is(
  (select count(*)::int from public.provider_bank_accounts
    where provider_id = '54000000-0000-4000-8000-000000000001'),
  0,
  'un outsider no ve los datos bancarios de otro proveedor'
);
select throws_ok(
  $$insert into public.provider_bank_accounts
      (provider_id, bank_name, account_type, account_number, holder_name, holder_rut)
    values
      ('54000000-0000-4000-8000-000000000001', 'Banco Estado', 'vista', '00000000000', 'Hacker', '11.111.111-1')$$,
  '42501', null,
  'un outsider no puede insertar/suplantar los datos bancarios de otro proveedor'
);
update public.provider_bank_accounts set bank_name = 'Hackeado'
  where provider_id = '54000000-0000-4000-8000-000000000001';
reset role;
select is(
  (select bank_name from public.provider_bank_accounts
    where provider_id = '54000000-0000-4000-8000-000000000001'),
  'Banco de Chile',
  'un outsider no puede modificar los datos bancarios de otro proveedor'
);

set role authenticated;
select set_config('request.jwt.claim.sub', '54000000-0000-4000-8000-000000000003', false);
select is(
  (select count(*)::int from public.provider_bank_accounts
    where provider_id = '54000000-0000-4000-8000-000000000001'),
  1,
  'un admin puede leer los datos bancarios de cualquier proveedor (R-06)'
);

reset role;

select * from finish();
