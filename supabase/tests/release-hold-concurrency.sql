-- OBS-75: two sessions may request the same release, but only one intent exists.
-- supabase test db runs this file in a rollback transaction. Fixtures therefore
-- live in a committed dblink session so the concurrent sessions can see them.
create extension if not exists dblink;
select no_plan();

select dblink_connect('obs75_release_setup', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_exec('obs75_release_setup', $seed$
do $fixture$
begin
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values
    ('75000000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', 'obs75-race-client@example.test', '', now()),
    ('75000000-0000-4000-8000-000000000012', 'authenticated', 'authenticated', 'obs75-race-provider@example.test', '', now())
  on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_provider, is_admin)
  values
    ('75000000-0000-4000-8000-000000000011', 'OBS75 Race Admin', false, true),
    ('75000000-0000-4000-8000-000000000012', 'OBS75 Race Provider', true, false)
  on conflict (id) do update set is_provider = excluded.is_provider, is_admin = excluded.is_admin;
  insert into public.provider_profiles (profile_id, trade, timezone)
  values ('75000000-0000-4000-8000-000000000012', 'OBS75 Race Provider', 'America/Santiago')
  on conflict (profile_id) do nothing;
  insert into public.categories (id, slug, name)
  values ('75000000-0000-4000-8000-000000000014', 'obs75-race-test', 'OBS75 Race Test')
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp)
  values ('75000000-0000-4000-8000-000000000015', '75000000-0000-4000-8000-000000000012', '75000000-0000-4000-8000-000000000014', 'OBS75 Race Service', 1000)
  on conflict (id) do nothing;
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
  values ('75000000-0000-4000-8000-000000000011', '75000000-0000-4000-8000-000000000015', '75000000-0000-4000-8000-000000000011', '75000000-0000-4000-8000-000000000012', '2032-01-01T00:00:00Z', 'completed', 'paid', 'confirmed', 1000)
  on conflict (id) do nothing;
  insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
  values ('75000000-0000-4000-8000-000000000016', '75000000-0000-4000-8000-000000000011', 'webpay', 'paid', 1000, 0, 0, 1000, 'obs75-race-order', 'obs75-race-payment', '{}')
  on conflict (id) do nothing;
  insert into public.service_confirmations (id, booking_id, code_hash, requested_by, confirmed_by, confirmed_at, expires_at, status)
  values ('75000000-0000-4000-8000-000000000018', '75000000-0000-4000-8000-000000000011', repeat('b', 64), '75000000-0000-4000-8000-000000000011', '75000000-0000-4000-8000-000000000011', now(), now() + interval '1 day', 'confirmed')
  on conflict (id) do nothing;
end
$fixture$;
$seed$);
select dblink_disconnect('obs75_release_setup');

select dblink_connect('obs75_release_a', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_connect('obs75_release_b', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs75_release_a', $$select * from public.create_manual_release_intent('75000000-0000-4000-8000-000000000011', '75000000-0000-4000-8000-000000000011', 'race-a')$$);
select dblink_send_query('obs75_release_b', $$select * from public.create_manual_release_intent('75000000-0000-4000-8000-000000000011', '75000000-0000-4000-8000-000000000011', 'race-b')$$);
create temp table obs75_release_race_results (intent_id uuid, status text);
insert into obs75_release_race_results (intent_id, status)
select intent_id, status from dblink_get_result('obs75_release_a') as t(intent_id uuid, status text, amount_clp bigint);
insert into obs75_release_race_results (intent_id, status)
select intent_id, status from dblink_get_result('obs75_release_b') as t(intent_id uuid, status text, amount_clp bigint);
select is((select count(*)::int from obs75_release_race_results where status = 'manual_pending'), 2, 'both concurrent requests complete');
select is((select count(*)::int from public.payout_release_intents where booking_id = '75000000-0000-4000-8000-000000000011'), 1, 'concurrent requests create one release intent');
select is((select count(distinct intent_id)::int from obs75_release_race_results), 1, 'concurrent requests return the same intent');
select dblink_disconnect('obs75_release_a');
select dblink_disconnect('obs75_release_b');
-- Do not delete the fixture graph here: payout_release_audit_events and
-- service_confirmations are append-only by design. CI resets/stops this
-- disposable Supabase instance after the suite, so cleanup cannot weaken or
-- bypass either financial trigger.
select * from finish();
