create extension if not exists dblink;
select no_plan();

select dblink_exec('host=db port=5432 dbname=postgres user=postgres password=postgres', $fixture$
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at) values
    ('74000000-0000-4000-8000-000000000001','authenticated','authenticated','obs74-admin@example.test','',now()),
    ('74000000-0000-4000-8000-000000000002','authenticated','authenticated','obs74-client@example.test','',now()),
    ('74000000-0000-4000-8000-000000000003','authenticated','authenticated','obs74-other-admin@example.test','',now()) on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_admin) values
    ('74000000-0000-4000-8000-000000000001','OBS74 Admin',true),
    ('74000000-0000-4000-8000-000000000002','OBS74 Client',false),
    ('74000000-0000-4000-8000-000000000003','OBS74 Other Admin',true) on conflict (id) do update set is_admin=excluded.is_admin, suspended_at=null, suspended_by=null, suspension_reason=null;
  insert into public.categories (id, slug, name) values ('74000000-0000-4000-8000-000000000010','obs74-test','OBS74') on conflict (id) do nothing;
  insert into public.provider_profiles (profile_id, trade) values ('74000000-0000-4000-8000-000000000002','OBS74 provider') on conflict (profile_id) do nothing;
  insert into public.availability (id, provider_id, weekday, start_time, end_time) values ('74000000-0000-4000-8000-000000000015','74000000-0000-4000-8000-000000000002',1,'09:00','17:00') on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp) values ('74000000-0000-4000-8000-000000000011','74000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000010','OBS74 service',1000) on conflict (id) do update set title='OBS74 service', is_active=true;
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp) values ('74000000-0000-4000-8000-000000000012','74000000-0000-4000-8000-000000000011','74000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000002','2036-01-07 12:00:00-03',1000) on conflict (id) do update set scheduled_at='2036-01-07 12:00:00-03', status='requested', confirmation_status='not_requested';
  insert into public.support_cases (id, booking_id, opened_by, subject) values ('74000000-0000-4000-8000-000000000013','74000000-0000-4000-8000-000000000012','74000000-0000-4000-8000-000000000002','evidence') on conflict (id) do nothing;
  insert into public.case_attachments (id, case_id, storage_path) values ('74000000-0000-4000-8000-000000000014','74000000-0000-4000-8000-000000000013','staging/74000000-0000-4000-8000-000000000012/74000000-0000-4000-8000-000000000002/74000000-0000-4000-8000-000000000014') on conflict (id) do update set storage_path=excluded.storage_path;
  insert into storage.objects (id, bucket_id, name, owner, metadata, version)
    values ('74000000-0000-4000-8000-000000000014','case-attachments','staging/74000000-0000-4000-8000-000000000012/74000000-0000-4000-8000-000000000002/74000000-0000-4000-8000-000000000014','74000000-0000-4000-8000-000000000002','{"mimetype":"text/plain","size":100}','obs74-v1') on conflict (bucket_id, name) do update set version=excluded.version;
  insert into public.services (id, provider_id, category_id, title, price_clp) values ('74000000-0000-4000-8000-000000000016','74000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000010','OBS74 other service',1000) on conflict (id) do nothing;
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp) values ('74000000-0000-4000-8000-000000000017','74000000-0000-4000-8000-000000000016','74000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000002','2036-01-14 12:00:00-03',1000) on conflict (id) do nothing;
  insert into public.support_cases (id, booking_id, opened_by, subject) values ('74000000-0000-4000-8000-000000000018','74000000-0000-4000-8000-000000000017','74000000-0000-4000-8000-000000000002','other evidence') on conflict (id) do nothing;
  insert into public.case_attachments (id, case_id, storage_path) values ('74000000-0000-4000-8000-000000000019','74000000-0000-4000-8000-000000000018','staging/74000000-0000-4000-8000-000000000017/74000000-0000-4000-8000-000000000002/74000000-0000-4000-8000-000000000019') on conflict (id) do nothing;
  insert into storage.objects (id, bucket_id, name, owner, metadata, version)
    values ('74000000-0000-4000-8000-000000000019','case-attachments','staging/74000000-0000-4000-8000-000000000017/74000000-0000-4000-8000-000000000002/74000000-0000-4000-8000-000000000019','74000000-0000-4000-8000-000000000002','{"mimetype":"text/plain","size":100}','obs74-v1') on conflict (bucket_id, name) do update set version=excluded.version;
  insert into public.case_attachments (id, case_id, storage_path) values ('74000000-0000-4000-8000-000000000020','74000000-0000-4000-8000-000000000013','staging/../escape') on conflict (id) do nothing;
  insert into storage.objects (id, bucket_id, name, owner, metadata, version)
    values ('74000000-0000-4000-8000-000000000020','case-attachments','staging/../escape','74000000-0000-4000-8000-000000000002','{"mimetype":"text/plain","size":100}','obs74-v1') on conflict (bucket_id, name) do update set version=excluded.version;
  create or replace function public.obs74_try_update_service() returns integer language plpgsql as $fn$
  begin update public.services set title='bypass' where id='74000000-0000-4000-8000-000000000011'; return (select count(*)::int from public.services where id='74000000-0000-4000-8000-000000000011' and title='bypass'); end;
  $fn$;
  grant execute on function public.obs74_try_update_service() to authenticated;
  create or replace function public.obs74_try_suspend(p_suspended boolean, p_reason text, p_key text) returns text language plpgsql as $fn$
  begin return public.admin_user_suspend('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000002',p_suspended,p_reason,p_key)::text; exception when others then return sqlerrm; end;
  $fn$;
$fixture$);

set role service_role;
select is((select public from storage.buckets where id='case-attachments'), false, 'case evidence bucket is private');
select throws_ok($$select public.admin_user_suspend('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000002',null,'null boolean','obs74-null-user')$$, null, 'INVALID_INPUT', 'user suspension rejects NULL boolean');
select throws_ok($$select public.admin_service_active('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000011',null,'null boolean',array['74000000-0000-4000-8000-000000000014']::uuid[],'obs74-null-service')$$, null, 'INVALID_INPUT', 'service moderation rejects NULL boolean');
select is((public.admin_user_suspend('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000003',true,'bad target','obs74-admin-target')->>'errorCode'), 'ADMIN_TARGET_PROTECTED', 'admin accounts cannot be suspended');
select is((select count(*)::int from public.admin_moderation_audit_events where target_profile_id='74000000-0000-4000-8000-000000000003' and event_type='user_suspend_denied_admin'), 1, 'admin denial is durable');
select lives_ok($$select public.admin_user_suspend('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000002',true,'policy breach','obs74-client-suspend')$$, 'client suspension succeeds');
select is((select suspended_at is not null from public.profiles where id='74000000-0000-4000-8000-000000000002'), true, 'suspension is persisted');
select is((select count(*)::int from public.admin_moderation_audit_events where target_profile_id='74000000-0000-4000-8000-000000000002' and event_type='user_suspended'), 1, 'suspension is audited');
set role authenticated;
select set_config('request.jwt.claim.sub', '74000000-0000-4000-8000-000000000002', false);
select is(public.obs74_try_update_service(), 0, 'suspended provider cannot mutate service through RLS');
reset role;
select lives_ok($$select public.admin_user_suspend('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000002',true,'policy breach','obs74-client-suspend')$$, 'same command is idempotent');
select throws_ok($$select public.admin_user_suspend('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000002',false,'different payload','obs74-client-suspend')$$, null, 'IDEMPOTENCY_MISMATCH', 'different payload cannot reuse a key');
select throws_ok($$select public.admin_service_active('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000011',false,'policy',array['74000000-0000-4000-8000-000000000099']::uuid[],'obs74-service-bad-evidence')$$, null, 'EVIDENCE_NOT_FOUND', 'external or unknown evidence is rejected');
select throws_ok($$select public.admin_service_active('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000011',false,'policy',array['74000000-0000-4000-8000-000000000019']::uuid[],'obs74-service-foreign-evidence')$$, null, 'EVIDENCE_NOT_FOUND', 'evidence from another service is rejected');
select throws_ok($$select public.admin_service_active('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000011',false,'policy',array['74000000-0000-4000-8000-000000000020']::uuid[],'obs74-service-path-evidence')$$, null, 'EVIDENCE_NOT_FOUND', 'manipulated evidence paths are rejected');
select lives_ok($$select public.admin_service_active('74000000-0000-4000-8000-000000000001','74000000-0000-4000-8000-000000000011',false,'policy',array['74000000-0000-4000-8000-000000000014']::uuid[],'obs74-service-off')$$, 'service moderation accepts private case evidence');
select is((select is_active from public.services where id='74000000-0000-4000-8000-000000000011'), false, 'service is deactivated without touching bookings');
select is((select status::text from public.bookings where id='74000000-0000-4000-8000-000000000012'), 'requested', 'service moderation does not cancel existing bookings');
select is((public.admin_service_active('74000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000011',true,'policy',array['74000000-0000-4000-8000-000000000014']::uuid[],'obs74-service-on')->>'errorCode'), 'NOT_ADMIN', 'non-admin cannot moderate');
select is((public.admin_user_suspend('74000000-0000-4000-8000-000000000002','74000000-0000-4000-8000-000000000003',true,'unauthorized attempt','obs74-non-admin-suspend')->>'errorCode'), 'NOT_ADMIN', 'non-admin cannot suspend users');
select is((select suspended_at is not null from public.profiles where id='74000000-0000-4000-8000-000000000003'), false, 'non-admin suspension attempt does not modify target');
select is((select count(*)::int from public.admin_moderation_audit_events where event_type='user_suspend_denied_non_admin'), 1, 'non-admin suspension denial is durable exactly once');
select dblink_connect('obs74_race_a', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_connect('obs74_race_b', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs74_race_a', $$select public.obs74_try_suspend(false,'race-a','obs74-race')$$);
select dblink_send_query('obs74_race_b', $$select public.obs74_try_suspend(true,'race-b','obs74-race')$$);
create temporary table obs74_race_results (connection_name text primary key, value text not null);
insert into obs74_race_results select 'a', value from dblink_get_result('obs74_race_a') as t(value text);
insert into obs74_race_results select 'b', value from dblink_get_result('obs74_race_b') as t(value text);
select is((select count(*)::int from obs74_race_results where value like '%targetId%'), 1, 'exactly one concurrent request succeeds');
select is((select count(*)::int from obs74_race_results where value like '%IDEMPOTENCY_MISMATCH%'), 1, 'the other concurrent request rejects the payload mismatch');
select ok((select count(*) from public.admin_moderation_idempotency where actor_id='74000000-0000-4000-8000-000000000001' and command='admin-user-suspend' and idempotency_key='obs74-race') = 1, 'concurrent requests create one idempotency row');
select dblink_disconnect('obs74_race_a');
select dblink_disconnect('obs74_race_b');
reset role;
select * from finish();
