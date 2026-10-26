create extension if not exists dblink;

select no_plan();

select dblink_connect('obs33_setup', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_exec('obs33_setup', $fixture$
  set timezone = 'America/Santiago';
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
  values
    ('91000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs33-client@example.test', '', now()),
    ('92000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs33-provider@example.test', '', now())
  on conflict (id) do nothing;
  insert into public.profiles (id, full_name, is_provider)
  values
    ('91000000-0000-4000-8000-000000000001', 'OBS33 Client', false),
    ('92000000-0000-4000-8000-000000000002', 'OBS33 Provider', true)
  on conflict (id) do update set is_provider = excluded.is_provider;
  delete from public.provider_profiles where profile_id = '92000000-0000-4000-8000-000000000002';
  insert into public.provider_profiles (profile_id, trade, bio)
  values ('92000000-0000-4000-8000-000000000002', 'OBS33 Test Trade', 'OBS33 fixture')
  on conflict (profile_id) do nothing;
  do $provider_timezone$
  begin
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'provider_profiles' and column_name = 'timezone'
    ) then
      execute 'update public.provider_profiles set timezone = ''America/Santiago'' where profile_id = ''92000000-0000-4000-8000-000000000002''';
    end if;
  end
  $provider_timezone$;
  insert into public.categories (id, slug, name, is_active)
  values ('93000000-0000-4000-8000-000000000003', 'obs33-test', 'OBS33 Test', true)
  on conflict (id) do nothing;
  insert into public.services (id, provider_id, category_id, title, price_clp, is_active)
  values ('94000000-0000-4000-8000-000000000004', '92000000-0000-4000-8000-000000000002', '93000000-0000-4000-8000-000000000003', 'OBS33 Test Service', 1000, true)
  on conflict (id) do nothing;
  delete from public.availability where provider_id = '92000000-0000-4000-8000-000000000002';
  insert into public.availability (id, provider_id, weekday, start_time, end_time)
  values
    ('94500000-0000-4000-8000-000000000005', '92000000-0000-4000-8000-000000000002', 2, '09:00', '18:00'),
    ('94500000-0000-4000-8000-000000000006', '92000000-0000-4000-8000-000000000002', 3, '09:00', '18:00')
  on conflict (id) do update set weekday = excluded.weekday, start_time = excluded.start_time, end_time = excluded.end_time;
  delete from public.notifications where profile_id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002');
  delete from public.outbox_events where recipient_id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002') or type like 'obs33.%';
  delete from public.booking_events where booking_id in ('95000000-0000-4000-8000-000000000005', '95000000-0000-4000-8000-000000000006');
  delete from public.bookings where id in ('95000000-0000-4000-8000-000000000005', '95000000-0000-4000-8000-000000000006');
  insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
  values
    ('95000000-0000-4000-8000-000000000005', '94000000-0000-4000-8000-000000000004', '91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002', '2031-07-01T15:00:00-04:00', 1000),
    ('95000000-0000-4000-8000-000000000006', '94000000-0000-4000-8000-000000000004', '91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002', '2031-07-02T15:00:00-04:00', 1000);
$fixture$);

select dblink_exec('obs33_setup', $event$
  insert into public.booking_events (id, booking_id, type, actor_id, from_status, to_status)
  values ('96000000-0000-4000-8000-000000000006', '95000000-0000-4000-8000-000000000005', 'booking_status_changed', '92000000-0000-4000-8000-000000000002', 'requested', 'accepted');
$event$);

select is((select count(*)::int from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006'), 3, 'booking event enqueues one row per channel');
select is((select count(distinct recipient_id)::int from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006'), 1, 'counterparty is derived from booking and actor');
select is((select count(*)::int from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and recipient_id = '91000000-0000-4000-8000-000000000001'), 3, 'provider action notifies the client');

select dblink_exec('obs33_setup', 'begin');
select dblink_exec('obs33_setup', $rollback$
  insert into public.booking_events (id, booking_id, type, actor_id, from_status, to_status)
  values ('96000000-0000-4000-8000-000000000007', '95000000-0000-4000-8000-000000000006', 'booking_status_changed', '91000000-0000-4000-8000-000000000001', 'requested', 'cancelled');
$rollback$);
select dblink_exec('obs33_setup', 'rollback');
select is((select count(*)::int from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000007'), 0, 'rolling back source event also rolls back notifications');

select dblink_exec('obs33_setup', $preferred$
  insert into public.notification_prefs (profile_id, key, enabled)
  values ('92000000-0000-4000-8000-000000000002', 'booking_updates', false)
  on conflict (profile_id, key) do update set enabled = excluded.enabled;
  insert into public.booking_events (id, booking_id, type, actor_id, from_status, to_status)
  values ('96000000-0000-4000-8000-000000000008', '95000000-0000-4000-8000-000000000006', 'booking_status_changed', '91000000-0000-4000-8000-000000000001', 'requested', 'cancelled');
$preferred$);
select is((select count(*)::int from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000008'), 0, 'existing booking_updates preference disables booking notifications');

select dblink_exec('obs33_setup', $dedupe$
  insert into public.outbox_events (type, source_event_id, recipient_id, channel, template_key, dedupe_key, payload)
  select type, source_event_id, recipient_id, channel, template_key, dedupe_key, payload
  from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006'
  on conflict do nothing;
$dedupe$);
select is((select count(*)::int from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006'), 3, 'same source event recipient and channel cannot duplicate');

select dblink_connect('obs33_worker_a', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_connect('obs33_worker_b', 'host=db port=5432 dbname=postgres user=postgres password=postgres');
select dblink_exec('obs33_worker_a', 'begin');
create temporary table obs33_claim_a as
  select id, lease_token from dblink('obs33_worker_a', $$select id, lease_token from public.claim_outbox_events('97000000-0000-4000-8000-000000000001', 1, 120)$$)
  as t(id uuid, lease_token uuid);
create temporary table obs33_claim_b as
  select id, lease_token from dblink('obs33_worker_b', $$select id, lease_token from public.claim_outbox_events('97000000-0000-4000-8000-000000000002', 1, 120)$$)
  as t(id uuid, lease_token uuid);
select isnt((select id from obs33_claim_a), (select id from obs33_claim_b), 'competing workers do not claim the same row');
select dblink_exec('obs33_worker_a', 'commit');

select dblink_exec('obs33_setup', $$update public.outbox_events set lease_expires_at = now() - interval '1 second', available_at = now() - interval '1 second' where claimed_by = '97000000-0000-4000-8000-000000000001'; update public.outbox_events set available_at = now() + interval '1 hour' where status in ('pending', 'awaiting_receipt') and claimed_by is distinct from '97000000-0000-4000-8000-000000000001'$$);
select is(
  (select claimed from dblink('obs33_setup', $$select count(*)::int from public.claim_outbox_events('97000000-0000-4000-8000-000000000003', 1, 120)$$) as t(claimed int)),
  1,
  'expired lease is recoverable'
);
select is((select count(*)::int from public.outbox_events where claimed_by = '97000000-0000-4000-8000-000000000003' and id = (select id from obs33_claim_a)), 1, 'recovered lease belongs to the same event');
select is(
  (select value from dblink('obs33_setup', format($q$select public.ack_outbox_failure(%L::uuid, %L::uuid, 'STALE_LEASE', false)$q$, (select id from obs33_claim_a), (select lease_token from obs33_claim_a))) as t(value text)),
  'f',
  'old lease cannot ACK after recovery'
);

select dblink_exec('obs33_setup', $transient$
  do $block$
  declare v_id uuid; v_lease uuid;
  begin
    select id into v_id from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'email';
    update public.outbox_events set status = 'processing', attempts = 1, claimed_by = gen_random_uuid(), lease_token = gen_random_uuid(), lease_expires_at = now() + interval '2 minutes' where id = v_id returning lease_token into v_lease;
    perform public.ack_outbox_failure(v_id, v_lease, 'RESEND_UNAVAILABLE', false);
  end $block$;
$transient$);
select is((select status from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'email'), 'pending', 'transient error returns row to pending');
select ok((select available_at >= now() + interval '55 seconds' from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'email'), 'first retry backs off about 60 seconds');

select dblink_exec('obs33_setup', $max_attempts$
  do $block$
  declare v_id uuid; v_lease uuid;
  begin
    select id into v_id from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'email';
    update public.outbox_events set status = 'processing', attempts = 5, claimed_by = gen_random_uuid(), lease_token = gen_random_uuid(), lease_expires_at = now() + interval '2 minutes' where id = v_id returning lease_token into v_lease;
    perform public.ack_outbox_failure(v_id, v_lease, 'RESEND_UNAVAILABLE', false);
  end $block$;
$max_attempts$);
select is((select status from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'email'), 'failed', 'fifth failed attempt is terminal');

select dblink_exec('obs33_setup', $permanent$
  insert into public.device_push_tokens (id, profile_id, expo_token)
  values ('98000000-0000-4000-8000-000000000008', '91000000-0000-4000-8000-000000000001', 'ExponentPushToken[obs33-invalid]');
  do $block$
  declare v_id uuid; v_lease uuid;
  begin
    select id into v_id from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push';
    update public.outbox_events set status = 'processing', attempts = 1, claimed_by = gen_random_uuid(), lease_token = gen_random_uuid(), lease_expires_at = now() + interval '2 minutes' where id = v_id returning lease_token into v_lease;
    perform public.ack_outbox_failure(v_id, v_lease, 'PUSH_REJECTED', true, array['98000000-0000-4000-8000-000000000008'::uuid]);
  end $block$;
$permanent$);
select is((select status from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push'), 'failed', 'permanent error is terminal immediately');
select is((select count(*)::int from public.device_push_tokens where id = '98000000-0000-4000-8000-000000000008'), 0, 'invalid Expo token is removed for the event recipient');

select dblink_exec('obs33_setup', $in_app$
  do $block$
  declare v_id uuid; v_lease uuid;
  begin
    select id into v_id from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'in_app';
    update public.outbox_events set status = 'processing', attempts = 1, claimed_by = gen_random_uuid(), lease_token = gen_random_uuid(), lease_expires_at = now() + interval '2 minutes' where id = v_id returning lease_token into v_lease;
    perform public.ack_outbox_success(v_id, v_lease, null, null, false, 'Reserva aceptada', 'Tu reserva fue aceptada.', '/reserva/95000000-0000-4000-8000-000000000005', 'booking');
    perform public.ack_outbox_success(v_id, v_lease, null, null, false, 'Reserva aceptada', 'Tu reserva fue aceptada.', '/reserva/95000000-0000-4000-8000-000000000005', 'booking');
  end $block$;
$in_app$);
select is((select count(*)::int from public.notifications where outbox_event_id = (select id from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'in_app')), 1, 'in-app ACK persists exactly one notification');

select dblink_exec('obs33_setup', $$insert into public.outbox_events (type, payload) values ('obs33.legacy', '{}')$$);
select is((select status from public.outbox_events where type = 'obs33.legacy'), 'failed', 'legacy insert remains compatible and becomes observable terminal failure');
select is((select last_error_code from public.outbox_events where type = 'obs33.legacy'), 'LEGACY_MISSING_METADATA', 'legacy failure has controlled error code');

select ok((select terminal_failed >= 2 from public.outbox_metrics()), 'metrics count terminal failures');
select ok((select pending >= 0 and terminal_failed >= 0 from public.outbox_metrics()), 'metrics expose queue counters when no pending event remains');

select dblink_exec('obs33_setup', $receipt_retry$
  update public.outbox_events
  set status = 'processing', attempts = 2, claimed_by = gen_random_uuid(), lease_token = gen_random_uuid(),
      lease_expires_at = now() + interval '2 minutes', provider_message_id = 'ticket-rate-limited',
      provider_response = '{"tickets":[{"tokenId":"98000000-0000-4000-8000-000000000008","ticketId":"ticket-rate-limited"}]}'::jsonb
  where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push';
  do $block$
  declare v_id uuid; v_lease uuid;
  begin
    select id, lease_token into v_id, v_lease from public.outbox_events
    where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push';
    perform public.ack_outbox_failure(v_id, v_lease, 'PUSH_RECEIPT_RESEND', false, '{}', array['98000000-0000-4000-8000-000000000008'::uuid]);
  end $block$;
$receipt_retry$);
select is((select status from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push'), 'pending', 'rate-limited receipt schedules a new push send');
select is((select provider_response->'retryTokenIds' from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push'), '["98000000-0000-4000-8000-000000000008"]'::jsonb, 'rate-limited receipt stores only tokens to resend');

select dblink_exec('obs33_setup', $receipt_fifth$
  update public.outbox_events
  set status = 'awaiting_receipt', attempts = 5, receipt_attempts = 4,
      available_at = now() - interval '1 second', receipt_expires_at = now() + interval '1 hour',
      claimed_by = null, lease_token = null, lease_expires_at = null
  where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push';
$receipt_fifth$);
create temporary table obs33_receipt_claim as
  select id, lease_token, attempts
  from dblink('obs33_setup', $$select id, lease_token, attempts from public.claim_outbox_events('97000000-0000-4000-8000-000000000005', 1, 120)$$)
  as t(id uuid, lease_token uuid, attempts int);
select is((select count(*)::int from obs33_receipt_claim), 1, 'fifth send attempt still permits receipt polling');
select is((select attempts from obs33_receipt_claim), 5, 'receipt polling does not consume send attempts');
select dblink_exec('obs33_setup', format($q$update public.outbox_events set lease_expires_at = now() - interval '1 second' where id = %L::uuid$q$, (select id from obs33_receipt_claim)));
create temporary table obs33_receipt_reclaim as
  select id, lease_token, attempts
  from dblink('obs33_setup', $$select id, lease_token, attempts from public.claim_outbox_events('97000000-0000-4000-8000-000000000006', 1, 120)$$)
  as t(id uuid, lease_token uuid, attempts int);
select is((select count(*)::int from obs33_receipt_reclaim), 1, 'expired receipt lease is recovered instead of exhausted');
select is((select attempts from obs33_receipt_reclaim), 5, 'recovered receipt still does not increase send attempts');
select is((select acked from dblink('obs33_setup', format($q$select public.ack_outbox_success(%L::uuid, %L::uuid, 'ticket-1', null, false)$q$, (select id from obs33_receipt_reclaim), (select lease_token from obs33_receipt_reclaim))) as t(acked boolean)), true, 'receipt ACK returns true');
select is((select status from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push'), 'delivered', 'receipt polling can complete after fifth send attempt');

select dblink_exec('obs33_setup', $receipt_expired$
  update public.outbox_events
  set status = 'awaiting_receipt', attempts = 5, receipt_attempts = 11,
      available_at = now() - interval '1 second', receipt_expires_at = now() - interval '1 second',
      claimed_by = null, lease_token = null, lease_expires_at = null
  where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push';
$receipt_expired$);
select is((select claimed from dblink('obs33_setup', $$select count(*)::int from public.claim_outbox_events('97000000-0000-4000-8000-000000000006', 1, 120)$$) as t(claimed int)), 0, 'expired receipts are not polled forever');
select is((select last_error_code from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push'), 'PUSH_RECEIPT_EXPIRED', 'expired receipt is terminal and observable');
select dblink_exec('obs33_setup', $receipt_limit$
  update public.outbox_events
  set status = 'awaiting_receipt', receipt_attempts = 12,
      available_at = now() - interval '1 second', receipt_expires_at = now() + interval '1 hour',
      processed_at = null
  where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push';
$receipt_limit$);
select is((select claimed from dblink('obs33_setup', $$select count(*)::int from public.claim_outbox_events('97000000-0000-4000-8000-000000000007', 1, 120)$$) as t(claimed int)), 0, 'receipt poll limit prevents infinite retries');
select is((select last_error_code from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push'), 'PUSH_RECEIPT_POLL_LIMIT', 'receipt poll limit is terminal and observable');

select dblink_exec('obs33_setup', $send_exhausted$
  update public.outbox_events
  set status = 'pending', attempts = 5, available_at = now() - interval '1 second',
      processed_at = null, last_error_code = null
  where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'email';
$send_exhausted$);
select is((select claimed from dblink('obs33_setup', $$select count(*)::int from public.claim_outbox_events('97000000-0000-4000-8000-000000000008', 1, 120)$$) as t(claimed int)), 0, 'pending fifth send is not left unclaimable');
select is((select last_error_code from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'email'), 'ATTEMPTS_EXHAUSTED', 'pending fifth send becomes terminal and observable');

select dblink_exec('obs33_setup', $lease_cap$
  update public.outbox_events
  set status = 'processing', attempts = 5, claimed_by = gen_random_uuid(), lease_token = gen_random_uuid(), lease_expires_at = now() - interval '1 second'
  where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push';
$lease_cap$);
select is((select claimed from dblink('obs33_setup', $$select count(*)::int from public.claim_outbox_events('97000000-0000-4000-8000-000000000004', 1, 120)$$) as t(claimed int)), 0, 'expired fifth attempt is not reclaimed');
select is((select last_error_code from public.outbox_events where source_event_id = '96000000-0000-4000-8000-000000000006' and channel = 'push'), 'LEASE_EXHAUSTED', 'expired fifth attempt becomes terminal and observable');

set role authenticated;
select throws_ok(
  $$select count(*) from public.outbox_events$$,
  '42501', null, 'authenticated no puede leer directamente la cola interna'
);
select ok(not has_column_privilege('authenticated', 'public.notifications', 'outbox_event_id', 'UPDATE'), 'authenticated cannot rewrite internal delivery identity');
select ok(has_column_privilege('authenticated', 'public.notifications', 'read_at', 'UPDATE'), 'authenticated can still mark a notification read');
select throws_ok(
  $$select * from public.claim_outbox_events('97000000-0000-4000-8000-000000000004', 1, 120)$$,
  '42501', 'permission denied for function claim_outbox_events', 'authenticated cannot claim work'
);
reset role;

select dblink_disconnect('obs33_worker_a');
select dblink_disconnect('obs33_worker_b');
select dblink_exec('obs33_setup', $cleanup$
  delete from public.notifications where profile_id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002');
  delete from public.outbox_events where recipient_id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002') or type like 'obs33.%';
  delete from public.notification_prefs where profile_id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002');
  delete from public.availability where provider_id = '92000000-0000-4000-8000-000000000002';
  delete from public.provider_profiles where profile_id = '92000000-0000-4000-8000-000000000002';
  delete from public.booking_events where booking_id in ('95000000-0000-4000-8000-000000000005', '95000000-0000-4000-8000-000000000006');
  delete from public.bookings where id in ('95000000-0000-4000-8000-000000000005', '95000000-0000-4000-8000-000000000006');
  delete from public.services where id = '94000000-0000-4000-8000-000000000004';
  delete from public.categories where id = '93000000-0000-4000-8000-000000000003';
  delete from public.profiles where id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002');
  delete from auth.users where id in ('91000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002');
$cleanup$);
select dblink_disconnect('obs33_setup');

select * from finish();
