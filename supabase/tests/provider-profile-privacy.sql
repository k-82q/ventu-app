-- OBS-79: public provider profile data must not expose financial onboarding.

select plan(14);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('61000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs79-privacy-a@example.test', '', now()),
  ('61000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs79-privacy-b@example.test', '', now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, is_provider)
values
  ('61000000-0000-4000-8000-000000000001', 'OBS79 Privacy A', true),
  ('61000000-0000-4000-8000-000000000002', 'OBS79 Privacy B', true)
on conflict (id) do update set is_provider = excluded.is_provider;

insert into public.provider_profiles (profile_id, trade, onboarding_status, payout_ready)
values
  ('61000000-0000-4000-8000-000000000001', 'Trade A', 'started', false),
  ('61000000-0000-4000-8000-000000000002', 'Trade B', 'complete', true)
on conflict (profile_id) do update
set trade = excluded.trade,
    onboarding_status = excluded.onboarding_status,
    payout_ready = excluded.payout_ready;

select ok(
  has_function_privilege('authenticated', 'public.get_my_provider_onboarding()', 'EXECUTE')
    and not has_function_privilege('anon', 'public.get_my_provider_onboarding()', 'EXECUTE'),
  'solo authenticated puede ejecutar la RPC privada de onboarding'
);
select ok(
  has_column_privilege('anon', 'public.provider_profiles', 'trade', 'SELECT')
    and has_column_privilege('authenticated', 'public.provider_profiles', 'trade', 'SELECT')
    and not has_column_privilege('anon', 'public.provider_profiles', 'onboarding_status', 'SELECT')
    and not has_column_privilege('authenticated', 'public.provider_profiles', 'payout_ready', 'SELECT'),
  'los grants exponen catálogo, no onboarding financiero'
);

set role authenticated;
select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', false);
select is(
  (select onboarding_status from public.get_my_provider_onboarding()),
  'started'::public.onboarding_status,
  'A lee su propio onboarding'
);
select is(
  (select payout_ready from public.get_my_provider_onboarding()),
  false,
  'A lee su propio payout_ready'
);
select is(
  (select count(*)::int from public.provider_profiles
    where profile_id in (
      '61000000-0000-4000-8000-000000000001',
      '61000000-0000-4000-8000-000000000002'
    )),
  2,
  'A conserva acceso a las filas públicas del catálogo'
);
select throws_ok(
  $$select onboarding_status, payout_ready from public.provider_profiles$$,
  '42501', null,
  'A no puede leer columnas privadas directamente'
);
select throws_ok(
  $$select * from public.get_my_provider_onboarding('61000000-0000-4000-8000-000000000002')$$,
  '42883', null,
  'la RPC no acepta un provider_id proporcionado por el cliente'
);
select throws_ok(
  $$update public.provider_profiles set payout_ready = true
      where profile_id = '61000000-0000-4000-8000-000000000001'$$,
  '42501', null,
  'A no puede marcar payout_ready desde el cliente'
);

select set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000002', false);
select is(
  (select onboarding_status from public.get_my_provider_onboarding()),
  'complete'::public.onboarding_status,
  'B lee su propio onboarding'
);
select throws_ok(
  $$select onboarding_status, payout_ready from public.provider_profiles$$,
  '42501', null,
  'B no puede leer columnas privadas directamente'
);
reset role;

set role anon;
select set_config('request.jwt.claim.sub', '', false);
select is(
  (select count(*)::int from public.provider_profiles
    where profile_id in (
      '61000000-0000-4000-8000-000000000001',
      '61000000-0000-4000-8000-000000000002'
    )),
  2,
  'anon conserva el catálogo público'
);
select throws_ok(
  $$select onboarding_status, payout_ready from public.provider_profiles$$,
  '42501', null,
  'anon no puede leer onboarding financiero'
);
select throws_ok(
  $$select * from public.get_my_provider_onboarding()$$,
  '42501', null,
  'anon no puede ejecutar la RPC privada'
);
reset role;

select ok(
  has_column_privilege('service_role', 'public.provider_profiles', 'payout_ready', 'UPDATE'),
  'el backend confiable conserva capacidad de actualizar payout_ready'
);
