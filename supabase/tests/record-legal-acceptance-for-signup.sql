-- OBS-96: record_legal_acceptance_for_signup — solo service_role, resuelve
-- el actor explícito (no auth.uid()) porque corre durante el alta, sin
-- sesión. Rechaza versiones no publicadas, igual que record_legal_acceptance.

select no_plan();
select set_config('obs96.prefix', 'obs96-' || txid_current()::text || '-', false);

select ok(
  not has_function_privilege('anon', 'public.record_legal_acceptance_for_signup(uuid, text, text, text)', 'execute')
    and not has_function_privilege('authenticated', 'public.record_legal_acceptance_for_signup(uuid, text, text, text)', 'execute'),
  'only service_role can call record_legal_acceptance_for_signup'
);
select ok(
  has_function_privilege('service_role', 'public.record_legal_acceptance_for_signup(uuid, text, text, text)', 'execute'),
  'service_role can call it'
);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values ('96000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs96@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values ('96000000-0000-4000-8000-000000000001', 'OBS96 Fixture', false)
on conflict (id) do nothing;

set local role service_role;

select throws_ok(
  format(
    $$select public.record_legal_acceptance_for_signup(%L, 'obs96-missing-doc', '1.0', 'signup')$$,
    '96000000-0000-4000-8000-000000000001'
  ),
  'P0001', 'LEGAL_VERSION_STALE', 'a document that is not published is rejected'
);
select throws_ok(
  $$select public.record_legal_acceptance_for_signup(null, 'terms', '1.0', 'signup')$$,
  'P0001', 'USER_ID_REQUIRED', 'a null user_id is rejected — this RPC never derives auth.uid()'
);

reset role;

select * from finish();
