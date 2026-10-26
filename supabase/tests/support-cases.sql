-- OBS-52: case_status de seis estados, payout_hold, y aislamiento RLS entre
-- participantes de reservas distintas.

begin;
select no_plan();

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('52000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'obs52-client@example.test', '', now()),
  ('52000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'obs52-provider@example.test', '', now()),
  ('52000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'obs52-outsider@example.test', '', now()),
  ('52000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'obs52-admin@example.test', '', now())
on conflict (id) do nothing;

insert into public.profiles (id, full_name, is_provider, is_admin)
values
  ('52000000-0000-4000-8000-000000000001', 'OBS52 Client', false, false),
  ('52000000-0000-4000-8000-000000000002', 'OBS52 Provider', true, false),
  ('52000000-0000-4000-8000-000000000003', 'OBS52 Outsider', false, false),
  ('52000000-0000-4000-8000-000000000004', 'OBS52 Admin', false, true)
on conflict (id) do update set is_admin = excluded.is_admin;
insert into public.provider_profiles (profile_id, trade, timezone)
values ('52000000-0000-4000-8000-000000000002', 'OBS52 Provider', 'America/Santiago')
on conflict (profile_id) do update
set trade = excluded.trade, timezone = excluded.timezone;

insert into public.categories (id, slug, name)
values ('52000000-0000-4000-8000-000000000005', 'obs52-test', 'OBS52 Test')
on conflict (id) do nothing;

insert into public.services (id, provider_id, category_id, title, price_clp)
values ('52000000-0000-4000-8000-000000000006',
  '52000000-0000-4000-8000-000000000002',
  '52000000-0000-4000-8000-000000000005', 'OBS52 Test Service', 1000)
on conflict (id) do nothing;
insert into public.availability (provider_id, weekday, start_time, end_time)
select '52000000-0000-4000-8000-000000000002', weekday::smallint, '00:00', '23:59'
from generate_series(0, 6) weekday
on conflict do nothing;

-- Caso A: se muta en la sección de máquina de estados.
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values ('52000000-0000-4000-8000-00000000000a',
  '52000000-0000-4000-8000-000000000006',
  '52000000-0000-4000-8000-000000000001',
  '52000000-0000-4000-8000-000000000002', '2031-01-01T00:00:00Z', 1000)
on conflict (id) do nothing;
insert into public.support_cases (id, booking_id, opened_by, status)
values ('52000000-0000-4000-8000-00000000000b',
  '52000000-0000-4000-8000-00000000000a',
  '52000000-0000-4000-8000-000000000001', 'open')
on conflict (id) do update set status = 'open', payout_hold = false;

-- Caso B: queda intacto, solo se lee en la sección de aislamiento RLS.
insert into public.bookings (id, service_id, client_id, provider_id, scheduled_at, amount_clp)
values ('52000000-0000-4000-8000-00000000000c',
  '52000000-0000-4000-8000-000000000006',
  '52000000-0000-4000-8000-000000000001',
  '52000000-0000-4000-8000-000000000002', '2031-01-02T00:00:00Z', 1000)
on conflict (id) do nothing;
insert into public.support_cases (id, booking_id, opened_by, status)
values ('52000000-0000-4000-8000-00000000000d',
  '52000000-0000-4000-8000-00000000000c',
  '52000000-0000-4000-8000-000000000001', 'open')
on conflict (id) do nothing;
insert into public.case_messages (id, case_id, author_id, body)
values ('52000000-0000-4000-8000-00000000000e',
  '52000000-0000-4000-8000-00000000000d',
  '52000000-0000-4000-8000-000000000001', 'Necesito ayuda con esta reserva')
on conflict (id) do nothing;
insert into public.case_attachments (id, case_id, message_id, storage_path)
values ('52000000-0000-4000-8000-00000000000f',
  '52000000-0000-4000-8000-00000000000d',
  '52000000-0000-4000-8000-00000000000e', 'obs52/evidencia.pdf')
on conflict (id) do nothing;

-- ── Forma del esquema ────────────────────────────────────────────────────
select is(
  (select array_agg(enumlabel order by enumsortorder)
    from pg_enum e join pg_type t on t.oid = e.enumtypid
    where t.typname = 'case_status'),
  array['open', 'awaiting_user', 'awaiting_provider', 'under_review', 'resolved', 'closed']::name[],
  'case_status tiene los seis estados, sin in_review'
);
select ok(
  (select column_default = 'false'
    from information_schema.columns
    where table_schema = 'public' and table_name = 'support_cases' and column_name = 'payout_hold'),
  'payout_hold existe y nace en false'
);

-- ── Máquina de estados (caso A, sin RLS: dueño del esquema) ─────────────
select lives_ok(
  $$update public.support_cases set status = 'awaiting_user'
    where id = '52000000-0000-4000-8000-00000000000b'$$,
  'open → awaiting_user es válida'
);
select lives_ok(
  $$update public.support_cases set status = 'under_review'
    where id = '52000000-0000-4000-8000-00000000000b'$$,
  'awaiting_user → under_review (lateral) es válida'
);
select lives_ok(
  $$update public.support_cases set status = 'resolved'
    where id = '52000000-0000-4000-8000-00000000000b'$$,
  'under_review → resolved es válida'
);
select throws_ok(
  $$update public.support_cases set status = 'awaiting_provider'
    where id = '52000000-0000-4000-8000-00000000000b'$$,
  null, null, 'resolved → awaiting_provider (retroceso) es inválida'
);
select lives_ok(
  $$update public.support_cases set status = 'closed'
    where id = '52000000-0000-4000-8000-00000000000b'$$,
  'resolved → closed es válida'
);
select throws_ok(
  $$update public.support_cases set status = 'open'
    where id = '52000000-0000-4000-8000-00000000000b'$$,
  null, null, 'closed es terminal'
);
select lives_ok(
  $$update public.support_cases set payout_hold = true
    where id = '52000000-0000-4000-8000-00000000000b'$$,
  'payout_hold se puede activar sin pasar por la máquina de status'
);

-- ── Aislamiento RLS (caso B) ─────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claim.sub', '52000000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select count(*) from public.support_cases where id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null, 'un outsider no puede leer casos directamente'
);
select throws_ok(
  $$select count(*) from public.case_messages where case_id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null, 'un outsider no puede leer mensajes directamente'
);
select throws_ok(
  $$select count(*) from public.case_attachments where case_id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null, 'un outsider no puede leer adjuntos directamente'
);
select throws_ok(
  $$update public.support_cases set status = 'awaiting_user'
    where id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null,
  'un outsider no puede mutar el status de un caso ajeno'
);

select set_config('request.jwt.claim.sub', '52000000-0000-4000-8000-000000000001', true);
select throws_ok(
  $$select count(*) from public.support_cases where id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null, 'el participante no lee casos sin la operación autorizada'
);
select throws_ok(
  $$select count(*) from public.case_attachments where case_id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null, 'el participante no lee adjuntos sin la operación autorizada'
);
select throws_ok(
  $$update public.support_cases set status = 'awaiting_user'
    where id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null,
  'un participante (no admin) no puede mutar el status del caso'
);

select set_config('request.jwt.claim.sub', '52000000-0000-4000-8000-000000000004', true);
select throws_ok(
  $$select count(*) from public.support_cases where id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null, 'el admin no lee casos directamente sin grant explícito'
);
select throws_ok(
  $$select count(*) from public.case_attachments where case_id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null, 'el admin no lee adjuntos directamente sin grant explícito'
);
select throws_ok(
  $$update public.support_cases set status = 'awaiting_provider'
    where id = '52000000-0000-4000-8000-00000000000d'$$,
  '42501', null,
  'el admin no muta el status sin grant explícito'
);
reset role;

delete from public.case_attachments where id = '52000000-0000-4000-8000-00000000000f';
delete from public.case_messages where id = '52000000-0000-4000-8000-00000000000e';
delete from public.support_cases where id in (
  '52000000-0000-4000-8000-00000000000b', '52000000-0000-4000-8000-00000000000d'
);
delete from public.bookings where id in (
  '52000000-0000-4000-8000-00000000000a', '52000000-0000-4000-8000-00000000000c'
);
delete from public.services where id = '52000000-0000-4000-8000-000000000006';
delete from public.categories where id = '52000000-0000-4000-8000-000000000005';
delete from public.profiles where id in (
  '52000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000002',
  '52000000-0000-4000-8000-000000000003', '52000000-0000-4000-8000-000000000004'
);
delete from auth.users where id in (
  '52000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000002',
  '52000000-0000-4000-8000-000000000003', '52000000-0000-4000-8000-000000000004'
);

select * from finish();
rollback;
