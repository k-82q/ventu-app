create extension if not exists dblink;
select no_plan();

select dblink_connect(
  'obs86_setup',
  'host=db port=5432 dbname=postgres user=postgres password=postgres'
);

select dblink_exec('obs86_setup', $fixture$
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values
    ('86000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs86-client@example.test', '', now()),
    ('86000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs86-provider@example.test', '', now()),
    ('86000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs86-outsider@example.test', '', now())
  on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_provider)
  values
    ('86000000-0000-4000-8000-000000000001', 'OBS86 Client', false),
    ('86000000-0000-4000-8000-000000000002', 'OBS86 Provider', true),
    ('86000000-0000-4000-8000-000000000003', 'OBS86 Outsider', false)
  on conflict (id) do nothing;
  insert into public.provider_profiles (profile_id, trade)
  values ('86000000-0000-4000-8000-000000000002', 'OBS86 Provider')
  on conflict (profile_id) do nothing;
  insert into public.categories (id, slug, name)
  values ('86000000-0000-4000-8000-000000000004', 'obs86-test', 'OBS86 Test')
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp)
  values ('86000000-0000-4000-8000-000000000005', '86000000-0000-4000-8000-000000000002', '86000000-0000-4000-8000-000000000004', 'OBS86 Service', 1000)
  on conflict (id) do nothing;
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, status, confirmation_status, amount_clp)
  values
    ('86000000-0000-4000-8000-000000000006', '86000000-0000-4000-8000-000000000005', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', '2036-01-01T00:00:00Z', 'completed', 'pending', 1000),
    ('86000000-0000-4000-8000-000000000007', '86000000-0000-4000-8000-000000000005', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', '2036-01-02T00:00:00Z', 'completed', 'confirmed', 1000),
    ('86000000-0000-4000-8000-000000000008', '86000000-0000-4000-8000-000000000005', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', '2036-01-03T00:00:00Z', 'completed', 'confirmed', 1000),
    ('86000000-0000-4000-8000-000000000009', '86000000-0000-4000-8000-000000000005', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', '2036-01-04T00:00:00Z', 'completed', 'confirmed', 1000),
    ('86000000-0000-4000-8000-000000000010', '86000000-0000-4000-8000-000000000005', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', '2036-01-05T00:00:00Z', 'completed', 'confirmed', 1000),
    ('86000000-0000-4000-8000-000000000011', '86000000-0000-4000-8000-000000000005', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', '2036-01-06T00:00:00Z', 'completed', 'confirmed', 1000)
  on conflict (id) do update set confirmation_status = excluded.confirmation_status;
  create or replace function public.obs86_try_review(
    p_booking_id uuid, p_review_id uuid, p_client_id uuid, p_provider_id uuid, p_rating smallint
  ) returns text language plpgsql as $try$
  begin
    insert into public.reviews (id, booking_id, client_id, provider_id, rating)
    values (p_review_id, p_booking_id, p_client_id, p_provider_id, p_rating);
    return 'OK';
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
  grant execute on function public.obs86_try_review(uuid, uuid, uuid, uuid, smallint) to authenticated;
$fixture$);

set role authenticated;
select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000001', false);

select throws_ok(
  $$insert into public.reviews (booking_id, client_id, provider_id, rating)
    values ('86000000-0000-4000-8000-000000000006', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', 5)$$,
  '42501', 'REVIEW_NOT_ALLOWED', 'completed without confirmed status is rejected'
);
select throws_ok(
  $$insert into public.reviews (booking_id, client_id, provider_id, rating)
    values ('86000000-0000-4000-8000-000000000007', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000003', 5)$$,
  '42501', 'REVIEW_NOT_ALLOWED', 'provider spoofing is rejected'
);
select lives_ok(
  $$insert into public.reviews (booking_id, client_id, provider_id, rating, comment)
    values ('86000000-0000-4000-8000-000000000009', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', 5, 'valid')$$,
  'confirmed booking accepts the real client review'
);
select is((select rating_count from public.provider_profiles where profile_id = '86000000-0000-4000-8000-000000000002'), 1, 'valid review updates rating count');
select is((select avg_rating from public.provider_profiles where profile_id = '86000000-0000-4000-8000-000000000002'), 5.00::numeric, 'valid review updates average rating');
select throws_ok(
  $$insert into public.reviews (booking_id, client_id, provider_id, rating)
    values ('86000000-0000-4000-8000-000000000009', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', 4)$$,
  '23505', null, 'second review for one booking is rejected by unique booking id'
);
select throws_ok(
  $$insert into public.reviews (booking_id, client_id, provider_id, rating)
    values ('86000000-0000-4000-8000-000000000008', '86000000-0000-4000-8000-000000000003', '86000000-0000-4000-8000-000000000002', 4)$$,
  '42501', null, 'non-owner actor is rejected by RLS'
);
select throws_ok(
  $$insert into public.reviews (booking_id, client_id, provider_id, rating, comment)
    values ('86000000-0000-4000-8000-000000000011', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', 4, repeat('x', 501))$$,
  '23514', null, 'new comments are limited to 500 characters'
);
select throws_ok($$update public.reviews set rating = 1 where booking_id = '86000000-0000-4000-8000-000000000009'$$, '42501', null, 'authenticated cannot update reviews');
select throws_ok($$delete from public.reviews where booking_id = '86000000-0000-4000-8000-000000000009'$$, '42501', null, 'authenticated cannot delete reviews');
reset role;

reset request.jwt.claim.sub;
set role service_role;
select ok(current_user = 'service_role', 'service_role test runs under service_role');
select ok(auth.uid() is null, 'service_role test has no authenticated user');
select throws_ok(
  $$insert into public.reviews (booking_id, client_id, provider_id, rating)
    values ('86000000-0000-4000-8000-000000000008', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', 4)$$,
  '42501', 'REVIEW_NOT_ALLOWED', 'service role without an actor cannot bypass the trigger'
);
reset role;

select dblink_connect('obs86_race_a', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_connect('obs86_race_b', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_exec('obs86_race_a', 'set role authenticated');
select dblink_exec('obs86_race_b', 'set role authenticated');
select value from dblink(
  'obs86_race_a',
  $$select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000001', false)$$
) as t(value text);
select value from dblink(
  'obs86_race_b',
  $$select set_config('request.jwt.claim.sub', '86000000-0000-4000-8000-000000000001', false)$$
) as t(value text);
select dblink_send_query('obs86_race_a', $$select public.obs86_try_review('86000000-0000-4000-8000-000000000010', '86000000-0000-4000-8000-000000000012', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', 4::smallint)$$);
select dblink_send_query('obs86_race_b', $$select public.obs86_try_review('86000000-0000-4000-8000-000000000010', '86000000-0000-4000-8000-000000000013', '86000000-0000-4000-8000-000000000001', '86000000-0000-4000-8000-000000000002', 4::smallint)$$);
create temporary table obs86_race_results(value text);
insert into obs86_race_results(value)
  select value from dblink_get_result('obs86_race_a') as t(value text);
insert into obs86_race_results(value)
  select value from dblink_get_result('obs86_race_b') as t(value text);
select is((select count(*)::int from obs86_race_results where value = 'OK'), 1, 'concurrent reviews have one winner');
select is((select count(*)::int from obs86_race_results where value like '23505:%'), 1, 'concurrent reviews have one unique conflict');
select is((select count(*)::int from public.reviews where booking_id = '86000000-0000-4000-8000-000000000010'), 1, 'concurrent reviews persist exactly one row');

select dblink_disconnect('obs86_race_a');
select dblink_disconnect('obs86_race_b');
select dblink_exec('obs86_setup', $cleanup$
  drop function if exists public.obs86_try_review(uuid, uuid, uuid, uuid, smallint);
  delete from public.reviews where booking_id in (
    '86000000-0000-4000-8000-000000000009',
    '86000000-0000-4000-8000-000000000010'
  );
  delete from public.bookings where id between '86000000-0000-4000-8000-000000000006'::uuid and '86000000-0000-4000-8000-000000000011'::uuid;
  delete from public.services where id = '86000000-0000-4000-8000-000000000005';
  delete from public.categories where id = '86000000-0000-4000-8000-000000000004';
  delete from public.profiles where id in (
    '86000000-0000-4000-8000-000000000001',
    '86000000-0000-4000-8000-000000000002',
    '86000000-0000-4000-8000-000000000003'
  );
  delete from auth.users where id in (
    '86000000-0000-4000-8000-000000000001',
    '86000000-0000-4000-8000-000000000002',
    '86000000-0000-4000-8000-000000000003'
  );
$cleanup$);
select dblink_disconnect('obs86_setup');

select * from finish();
