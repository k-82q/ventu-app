create extension if not exists dblink;
select no_plan();

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('63000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs63-client@example.test', '', now()),
  ('63000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs63-provider@example.test', '', now()),
  ('63000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs63-outsider@example.test', '', now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, is_provider)
values
  ('63000000-0000-4000-8000-000000000001', 'OBS63 Client', false),
  ('63000000-0000-4000-8000-000000000002', 'OBS63 Provider', true),
  ('63000000-0000-4000-8000-000000000003', 'OBS63 Outsider', false)
on conflict (id) do nothing;
insert into public.provider_profiles (profile_id, timezone)
values ('63000000-0000-4000-8000-000000000002', 'America/Santiago')
on conflict (profile_id) do update set timezone = excluded.timezone;
insert into public.availability (provider_id, weekday, start_time, end_time)
values ('63000000-0000-4000-8000-000000000002', 4, '00:00', '23:59')
on conflict do nothing;

insert into public.categories (id, slug, name)
values ('63000000-0000-4000-8000-000000000004', 'obs63-test', 'OBS63 Test')
on conflict (id) do nothing;
insert into public.services (id, provider_id, category_id, title, price_clp)
values ('63000000-0000-4000-8000-000000000005', '63000000-0000-4000-8000-000000000002', '63000000-0000-4000-8000-000000000004', 'OBS63 Service', 1000)
on conflict (id) do nothing;
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, amount_clp)
values ('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000005', '63000000-0000-4000-8000-000000000001', '63000000-0000-4000-8000-000000000002', '2032-01-01T00:00:00Z', 'cancelled', 1000)
on conflict (id) do nothing;
insert into public.payments (id, booking_id, gross_amount, platform_fee, processor_fee, provider_net, idempotency_key, status)
values ('63000000-0000-4000-8000-000000000007', '63000000-0000-4000-8000-000000000006', 1000, 0, 0, 1000, 'obs63-payment-key', 'authorized_or_held')
on conflict (id) do nothing;

select lives_ok($$select * from public.request_case_evidence_staging('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'image/png', 100, 'staging-key')$$, 'request staging is available to a participant');
insert into public.case_evidence_staging (id, booking_id, owner_id, storage_path, mime, size, expires_at)
values
  ('63000000-0000-4000-8000-000000000008', '63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'staging/63000000-0000-4000-8000-000000000006/63000000-0000-4000-8000-000000000001/63000000-0000-4000-8000-000000000008', 'image/png', 100, now() + interval '10 minutes'),
  ('63000000-0000-4000-8000-000000000009', '63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'staging/63000000-0000-4000-8000-000000000006/63000000-0000-4000-8000-000000000001/63000000-0000-4000-8000-000000000009', 'image/png', 100, now() + interval '10 minutes')
on conflict (id) do nothing;
insert into storage.objects (id, bucket_id, name, owner, metadata, version)
values
  ('63000000-0000-4000-8000-000000000008', 'case-attachments', 'staging/63000000-0000-4000-8000-000000000006/63000000-0000-4000-8000-000000000001/63000000-0000-4000-8000-000000000008', '63000000-0000-4000-8000-000000000001', '{"mimetype":"image/png","size":100}', 'obs63-v1')
on conflict (id) do nothing;

select throws_ok($$select * from public.request_case_evidence_staging('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000003', 'image/png', 100, 'outsider-staging-key')$$, 'P0001', 'BOOKING_FORBIDDEN', 'a non-participant cannot request staging');
select throws_ok($$select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000003', 'quality', 'ajeno', '{}', 'outsider-key')$$, 'P0001', 'BOOKING_FORBIDDEN', 'a non-participant cannot create a case');

set role authenticated;
select set_config('request.jwt.claim.sub', '63000000-0000-4000-8000-000000000001', false);
select throws_ok($$insert into public.support_cases (booking_id, opened_by, category, description) values ('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'quality', 'bypass')$$, '42501', null, 'participant cannot insert a case directly');
select throws_ok($$insert into public.case_messages (case_id, author_id, body) values ('63000000-0000-4000-8000-000000000008', '63000000-0000-4000-8000-000000000001', 'bypass')$$, '42501', null, 'participant cannot insert a message directly');
reset role;

select throws_ok($$select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'quality', 'falla de evidencia', array['63000000-0000-4000-8000-000000000009']::uuid[], 'rollback-key')$$, 'P0001', 'STAGING_INVALID', 'missing storage object rolls back the create');
select is((select count(*)::int from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006'), 0, 'failed evidence validation creates no case');
select is((select status from public.case_evidence_staging where id = '63000000-0000-4000-8000-000000000009'), 'staging', 'failed evidence validation leaves staging reusable');

select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'quality', 'La reparación quedó incompleta.', array['63000000-0000-4000-8000-000000000008']::uuid[], 'create-key');
select is((select count(*)::int from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006'), 1, 'participant creates one case');
select is((select payout_hold from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006'), true, 'hold derives from category and active payment');
select is((select status from public.case_evidence_staging where id = '63000000-0000-4000-8000-000000000008'), 'consumed', 'staging is consumed atomically');
select is((select count(*)::int from public.case_attachments where case_id = (select id from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006')), 1, 'attachment is associated with the case');
select is((select count(*)::int from public.booking_events where booking_id = '63000000-0000-4000-8000-000000000006' and type = 'support_case_opened'), 1, 'audit event is recorded');
select is((select count(*)::int from public.outbox_events where type = 'support_case.notification'), 1, 'outbox event is recorded');
select is((select count(*)::int from public.read_support_case((select id from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006'), '63000000-0000-4000-8000-000000000001')), 1, 'participant can read the case');
select throws_ok($$select * from public.read_support_case((select id from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006'), '63000000-0000-4000-8000-000000000003')$$, 'P0001', 'CASE_FORBIDDEN', 'outsider cannot read the case');
set role authenticated;
select throws_ok($$update public.support_cases set description = 'bypass' where booking_id = '63000000-0000-4000-8000-000000000006'$$, '42501', null, 'participant cannot update a case directly');
select throws_ok($$delete from public.case_attachments where case_id = (select id from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006')$$, '42501', null, 'participant cannot delete an attachment directly');
reset role;
select lives_ok($$select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'quality', 'La reparación quedó incompleta.', array['63000000-0000-4000-8000-000000000008']::uuid[], 'create-key')$$, 'same request is idempotent');
select throws_ok($$select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'quality', 'cuerpo distinto', array['63000000-0000-4000-8000-000000000008']::uuid[], 'create-key')$$, 'P0001', 'CASE_IDEMPOTENCY_MISMATCH', 'same key with another body is rejected');
select is((select count(*)::int from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006'), 1, 'failed retry does not create another case');

select throws_ok($$select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'security', 'staging reutilizado', array['63000000-0000-4000-8000-000000000008']::uuid[], 'reuse-key')$$, 'P0001', 'STAGING_INVALID', 'consumed evidence cannot be reused');
insert into public.case_evidence_staging (id, booking_id, owner_id, storage_path, mime, size, expires_at)
values ('63000000-0000-4000-8000-00000000000a', '63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'staging/expired-63063', 'image/png', 100, now() - interval '1 minute');
select is((select count(*)::int from public.cleanup_case_evidence_staging() where path = 'staging/expired-63063'), 1, 'cleanup returns and removes only expired unassociated staging');
select is((select count(*)::int from public.case_evidence_staging where id = '63000000-0000-4000-8000-00000000000a'), 0, 'expired staging metadata is removed');

insert into public.case_evidence_staging (id, booking_id, owner_id, storage_path, mime, size, expires_at)
values ('63000000-0000-4000-8000-00000000000b', '63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'staging/race-63063', 'image/png', 100, now() + interval '10 minutes');
insert into storage.objects (id, bucket_id, name, owner, metadata, version)
values ('63000000-0000-4000-8000-00000000000b', 'case-attachments', 'staging/race-63063', '63000000-0000-4000-8000-000000000001', '{"mimetype":"image/png","size":100}', 'obs63-race-v1')
on conflict (id) do nothing;
select dblink_connect('obs63_race_a', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_connect('obs63_race_b', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs63_race_a', $$select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'security', 'race A', array['63000000-0000-4000-8000-00000000000b']::uuid[], 'race-a')$$);
select dblink_send_query('obs63_race_b', $$select * from public.create_support_case('63000000-0000-4000-8000-000000000006', '63000000-0000-4000-8000-000000000001', 'security', 'race B', array['63000000-0000-4000-8000-00000000000b']::uuid[], 'race-b')$$);
select lives_ok($$do $do$ begin begin perform 1 from dblink_get_result('obs63_race_a') as t(case_id uuid, status text, payout_hold boolean); exception when others then null; end; end $do$ $$, 'first concurrent association completes or loses the race safely');
select lives_ok($$do $do$ begin begin perform 1 from dblink_get_result('obs63_race_b') as t(case_id uuid, status text, payout_hold boolean); exception when others then null; end; end $do$ $$, 'second concurrent association completes or loses the race safely');
select dblink_disconnect('obs63_race_a');
select dblink_disconnect('obs63_race_b');
select is((select count(*)::int from public.case_attachments where storage_path = 'staging/race-63063'), 1, 'concurrent association consumes evidence once');

delete from public.case_attachments where case_id in (select id from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006');
delete from public.case_messages where case_id in (select id from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006');
delete from public.support_cases where booking_id = '63000000-0000-4000-8000-000000000006';
delete from public.case_evidence_staging where booking_id = '63000000-0000-4000-8000-000000000006';
delete from public.outbox_events where type = 'support_case.notification';
delete from public.booking_events where booking_id = '63000000-0000-4000-8000-000000000006';
delete from public.idempotency_keys where endpoint = 'support-case-create';
delete from public.idempotency_keys where profile_id in ('63000000-0000-4000-8000-000000000001', '63000000-0000-4000-8000-000000000002', '63000000-0000-4000-8000-000000000003');
delete from public.payments where booking_id = '63000000-0000-4000-8000-000000000006';
delete from public.bookings where id = '63000000-0000-4000-8000-000000000006';
delete from public.services where id = '63000000-0000-4000-8000-000000000005';
delete from public.categories where id = '63000000-0000-4000-8000-000000000004';
delete from public.availability where provider_id = '63000000-0000-4000-8000-000000000002';
delete from public.provider_profiles where profile_id = '63000000-0000-4000-8000-000000000002';
delete from public.profiles where id in ('63000000-0000-4000-8000-000000000001', '63000000-0000-4000-8000-000000000002', '63000000-0000-4000-8000-000000000003');
delete from auth.users where id in ('63000000-0000-4000-8000-000000000001', '63000000-0000-4000-8000-000000000002', '63000000-0000-4000-8000-000000000003');

select * from finish();
