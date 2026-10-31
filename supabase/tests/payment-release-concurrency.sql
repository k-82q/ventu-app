-- OBS-84: concurrent preparation requests share one OBS-75 intent.

create extension if not exists dblink;
select no_plan();

select dblink_connect('obs84_release_setup', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_exec('obs84_release_setup', $seed$
do $fixture$
begin
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values ('84000000-0000-4000-8000-000000000021', 'authenticated', 'authenticated', 'obs84-race-admin@example.test', '', now())
    , ('84000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs84-race-provider@example.test', '', now())
    , ('84000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs84-race-client@example.test', '', now())
  on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_admin)
  values
    ('84000000-0000-4000-8000-000000000021', 'OBS84 Race Admin', true),
    ('84000000-0000-4000-8000-000000000002', 'OBS84 Race Provider', false),
    ('84000000-0000-4000-8000-000000000003', 'OBS84 Race Client', false)
  on conflict (id) do update set is_admin = excluded.is_admin;
  insert into public.provider_profiles (profile_id, trade, timezone)
  values ('84000000-0000-4000-8000-000000000002', 'OBS84 Provider', 'America/Santiago')
  on conflict (profile_id) do nothing;
  insert into public.categories (id, slug, name)
  values ('84000000-0000-4000-8000-000000000025', 'obs84-race-test', 'OBS84 Race Test')
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp)
  values ('84000000-0000-4000-8000-000000000026', '84000000-0000-4000-8000-000000000002', '84000000-0000-4000-8000-000000000025', 'OBS84 Race Service', 44000)
  on conflict (id) do nothing;
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, payment_status, confirmation_status, amount_clp)
  values ('84000000-0000-4000-8000-000000000027', '84000000-0000-4000-8000-000000000026', '84000000-0000-4000-8000-000000000003', '84000000-0000-4000-8000-000000000002', '2032-01-01T00:00:00Z', 'completed', 'paid', 'confirmed', 44000)
  on conflict (id) do nothing;
  insert into public.payments (id, booking_id, psp, status, gross_amount, platform_fee, processor_fee, provider_net, psp_reference, idempotency_key, raw)
  values ('84000000-0000-4000-8000-000000000028', '84000000-0000-4000-8000-000000000027', 'webpay', 'paid', 44000, 0, 0, 44000, 'obs84-race-order', 'obs84-race-payment', '{}')
  on conflict (id) do nothing;
  insert into public.service_confirmations (id, booking_id, code_hash, requested_by, confirmed_by, confirmed_at, expires_at, status)
  values ('84000000-0000-4000-8000-000000000029', '84000000-0000-4000-8000-000000000027', repeat('d', 64), '84000000-0000-4000-8000-000000000003', '84000000-0000-4000-8000-000000000003', now(), now() + interval '1 day', 'confirmed')
  on conflict (id) do nothing;
  insert into public.provider_obligations (id, payment_id, provider_id, gross_amount_clp, platform_fee_clp, processor_fee_clp, provider_net_clp, status, payout_hold)
  values ('84000000-0000-4000-8000-000000000030', '84000000-0000-4000-8000-000000000028', '84000000-0000-4000-8000-000000000002', 44000, 0, 0, 44000, 'held', true)
  on conflict (payment_id) do update set status = 'held', payout_hold = true;
end
$fixture$;
$seed$);
select dblink_disconnect('obs84_release_setup');

select dblink_connect('obs84_release_a', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_connect('obs84_release_b', 'host=db dbname=postgres user=postgres password=postgres');
select dblink_send_query('obs84_release_a', $$select * from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000027', '84000000-0000-4000-8000-000000000028',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000021', 'obs84-race-a')$$);
select dblink_send_query('obs84_release_b', $$select * from public.prepare_payment_release(
  '84000000-0000-4000-8000-000000000027', '84000000-0000-4000-8000-000000000028',
  '84000000-0000-4000-8000-000000000002', 44000,
  '84000000-0000-4000-8000-000000000021', 'obs84-race-b')$$);
create temp table obs84_release_race_results (intent_id uuid, status text, decision text);
insert into obs84_release_race_results
select intent_id, status::text, decision from dblink_get_result('obs84_release_a')
  as t(intent_id uuid, status public.manual_release_status, amount_clp bigint, decision text, denial_code text);
insert into obs84_release_race_results
select intent_id, status::text, decision from dblink_get_result('obs84_release_b')
  as t(intent_id uuid, status public.manual_release_status, amount_clp bigint, decision text, denial_code text);
select is((select count(*)::int from obs84_release_race_results where decision = 'prepared'), 2, 'both concurrent preparations complete');
select is((select count(*)::int from public.payout_release_intents where booking_id = '84000000-0000-4000-8000-000000000027'), 1, 'concurrent preparations create one intent');
select is((select count(distinct intent_id)::int from obs84_release_race_results), 1, 'concurrent preparations return the same intent');
select is((select status::text from public.payments where id = '84000000-0000-4000-8000-000000000028'), 'paid', 'concurrency test does not release payment');
select is((select count(*)::int from public.payouts where provider_id = '84000000-0000-4000-8000-000000000002'), 0, 'concurrency test creates no payout');
select dblink_disconnect('obs84_release_a');
select dblink_disconnect('obs84_release_b');

select * from finish();
