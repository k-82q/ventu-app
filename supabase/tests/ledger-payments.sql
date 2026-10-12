-- OBS-50: payments reconciliable (gross/platform/processor/net), idempotencia
-- por booking_id + idempotency_key, y DTO limitado por columnas en RLS.

create extension if not exists dblink;

select no_plan();

select ok(
  (select relrowsecurity from pg_class where oid = 'public.payments'::regclass),
  'payments has RLS enabled'
);

-- ── DTO por columnas: authenticated ve montos y estado, no datos del PSP ───
select ok(
  has_column_privilege('authenticated', 'public.payments', 'gross_amount', 'SELECT')
    and has_column_privilege('authenticated', 'public.payments', 'platform_fee', 'SELECT')
    and has_column_privilege('authenticated', 'public.payments', 'processor_fee', 'SELECT')
    and has_column_privilege('authenticated', 'public.payments', 'provider_net', 'SELECT')
    and has_column_privilege('authenticated', 'public.payments', 'status', 'SELECT'),
  'authenticated can read reconciled amounts and status'
);
select ok(
  not has_column_privilege('authenticated', 'public.payments', 'psp_reference', 'SELECT')
    and not has_column_privilege('authenticated', 'public.payments', 'idempotency_key', 'SELECT')
    and not has_column_privilege('authenticated', 'public.payments', 'raw', 'SELECT')
    and not has_column_privilege('authenticated', 'public.payments', 'psp', 'SELECT'),
  'authenticated cannot read PSP-sensitive columns'
);
select ok(
  not has_table_privilege('authenticated', 'public.payments', 'INSERT')
    and not has_table_privilege('authenticated', 'public.payments', 'UPDATE')
    and not has_table_privilege('authenticated', 'public.payments', 'DELETE'),
  'authenticated cannot mutate payments directly (R-02)'
);
select ok(
  not has_table_privilege('anon', 'public.payments', 'SELECT')
    and not has_table_privilege('anon', 'public.payments', 'INSERT')
    and not has_table_privilege('anon', 'public.payments', 'UPDATE')
    and not has_table_privilege('anon', 'public.payments', 'DELETE'),
  'anon has no access to payments'
);
select ok(
  has_table_privilege('service_role', 'public.payments', 'SELECT')
    and has_table_privilege('service_role', 'public.payments', 'INSERT')
    and has_table_privilege('service_role', 'public.payments', 'UPDATE'),
  'service_role can write payments'
);

-- ── Fixtures ────────────────────────────────────────────────────────────────
select dblink_connect('obs50_setup', format('dbname=%I user=%I', current_database(), current_user));

select dblink_exec('obs50_setup', $fixture$
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values
    ('80000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs50-client@example.test', '', now()),
    ('80000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs50-provider@example.test', '', now()),
    ('80000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs50-outsider@example.test', '', now())
  on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_provider)
  values
    ('80000000-0000-4000-8000-000000000001', 'OBS50 Client', false),
    ('80000000-0000-4000-8000-000000000002', 'OBS50 Provider', true),
    ('80000000-0000-4000-8000-000000000003', 'OBS50 Outsider', false)
  on conflict (id) do update set is_provider = excluded.is_provider;
  insert into public.provider_profiles (profile_id, trade, timezone)
  values ('80000000-0000-4000-8000-000000000002', 'OBS50 Provider', 'America/Santiago')
  on conflict (profile_id) do update set timezone = excluded.timezone;
  insert into public.categories (id, slug, name)
  values ('80000000-0000-4000-8000-000000000004', 'obs50-test', 'OBS50 Test')
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp)
  values ('80000000-0000-4000-8000-000000000005',
    '80000000-0000-4000-8000-000000000002',
    '80000000-0000-4000-8000-000000000004', 'OBS50 Test Service', 10000)
  on conflict (id) do nothing;
  delete from public.payments where booking_id in (
    '80000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000007');
  delete from public.bookings where id in (
    '80000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000007');
  delete from public.availability where provider_id = '80000000-0000-4000-8000-000000000002';
  insert into public.availability (provider_id, weekday, start_time, end_time)
  select '80000000-0000-4000-8000-000000000002', weekday, '00:00', '23:59'
  from generate_series(0, 6) weekday;
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
  values
    ('80000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000005',
      '80000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000002',
      '2031-02-01T15:00:00Z', 10000),
    ('80000000-0000-4000-8000-000000000007', '80000000-0000-4000-8000-000000000005',
      '80000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000002',
      '2031-02-02T15:00:00Z', 10000);
  create or replace function public.obs50_try_read_psp_reference(p_payment_id uuid)
  returns text language plpgsql as $try$
  declare
    v_value text;
  begin
    select psp_reference into v_value from public.payments where id = p_payment_id;
    return coalesce(v_value, '(null)');
  exception when others then
    return sqlstate || ':' || sqlerrm;
  end;
  $try$;
$fixture$);

-- ── Montos reconciliables ────────────────────────────────────────────────────
select throws_ok(
  $$insert into public.payments (booking_id, idempotency_key, gross_amount, platform_fee, processor_fee, provider_net)
    values ('80000000-0000-4000-8000-000000000006', 'obs50-bad-reconcile', 10000, 1000, 200, 9000)$$,
  '23514', null, 'provider_net must equal gross minus fees'
);
select throws_ok(
  $$insert into public.payments (booking_id, idempotency_key, gross_amount, platform_fee, processor_fee, provider_net)
    values ('80000000-0000-4000-8000-000000000006', 'obs50-negative-fee', 10000, -1, 0, 10001)$$,
  '23514', null, 'negative platform_fee is rejected'
);

insert into public.payments (id, booking_id, idempotency_key, gross_amount, platform_fee, processor_fee, provider_net)
values ('80000000-0000-4000-8000-000000000008', '80000000-0000-4000-8000-000000000006',
  'obs50-pay-1', 10000, 800, 200, 9000);

select is(
  (select status::text from public.payments where id = '80000000-0000-4000-8000-000000000008'),
  'not_started',
  'status defaults to not_started'
);

update public.payments set status = 'disputed' where id = '80000000-0000-4000-8000-000000000008';
select is(
  (select status::text from public.payments where id = '80000000-0000-4000-8000-000000000008'),
  'disputed',
  'disputed is a valid ledger status'
);

-- ── Idempotencia: única por (booking_id, idempotency_key) ──────────────────
select throws_ok(
  $$insert into public.payments (booking_id, idempotency_key, gross_amount, platform_fee, processor_fee, provider_net)
    values ('80000000-0000-4000-8000-000000000006', 'obs50-pay-1', 10000, 800, 200, 9000)$$,
  '23505', null, 'same booking cannot reuse an idempotency key'
);

insert into public.payments (id, booking_id, idempotency_key, gross_amount, platform_fee, processor_fee, provider_net)
values ('80000000-0000-4000-8000-000000000009', '80000000-0000-4000-8000-000000000006',
  'obs50-pay-2', 10000, 800, 200, 9000);
select is(
  (select count(*)::int from public.payments where booking_id = '80000000-0000-4000-8000-000000000006'),
  2,
  'a different idempotency key opens a second payment attempt for the same booking'
);

insert into public.payments (booking_id, idempotency_key, gross_amount, platform_fee, processor_fee, provider_net)
values ('80000000-0000-4000-8000-000000000007', 'obs50-pay-1', 10000, 800, 200, 9000);
select ok(
  (select count(*)::int from public.payments where idempotency_key = 'obs50-pay-1') = 2,
  'the same idempotency key is fine across different bookings'
);

-- ── RLS de fila: participante ve, ajeno no ─────────────────────────────────
select dblink_connect('obs50_rls_client', format('dbname=%I user=%I', current_database(), current_user));
select dblink_exec('obs50_rls_client', 'set role authenticated');
select dblink_exec('obs50_rls_client', $$select set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000001', false)$$);
select is(
  (select value from dblink('obs50_rls_client', $$select count(*)::text from public.payments where id = '80000000-0000-4000-8000-000000000008'$$) as t(value text)),
  '1',
  'the client of the booking can see its payment row'
);
select like(
  (select value from dblink('obs50_rls_client', $$select public.obs50_try_read_psp_reference('80000000-0000-4000-8000-000000000008')$$) as t(value text)),
  '42501:%',
  'the client cannot read the psp_reference column even on its own row'
);

select dblink_connect('obs50_rls_outsider', format('dbname=%I user=%I', current_database(), current_user));
select dblink_exec('obs50_rls_outsider', 'set role authenticated');
select dblink_exec('obs50_rls_outsider', $$select set_config('request.jwt.claim.sub', '80000000-0000-4000-8000-000000000003', false)$$);
select is(
  (select value from dblink('obs50_rls_outsider', $$select count(*)::text from public.payments where id = '80000000-0000-4000-8000-000000000008'$$) as t(value text)),
  '0',
  'an outsider sees no rows for a booking it is not part of'
);

select dblink_disconnect('obs50_rls_client');
select dblink_disconnect('obs50_rls_outsider');

select dblink_exec('obs50_setup', $cleanup$
  drop function if exists public.obs50_try_read_psp_reference(uuid);
  delete from public.payments where booking_id in (
    '80000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000007');
  delete from public.bookings where id in (
    '80000000-0000-4000-8000-000000000006', '80000000-0000-4000-8000-000000000007');
  delete from public.availability where provider_id = '80000000-0000-4000-8000-000000000002';
  delete from public.services where id = '80000000-0000-4000-8000-000000000005';
  delete from public.categories where id = '80000000-0000-4000-8000-000000000004';
  delete from public.provider_profiles where profile_id = '80000000-0000-4000-8000-000000000002';
  delete from public.profiles where id in (
    '80000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000003');
  delete from auth.users where id in (
    '80000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000002', '80000000-0000-4000-8000-000000000003');
$cleanup$);
select dblink_disconnect('obs50_setup');

select * from finish();
