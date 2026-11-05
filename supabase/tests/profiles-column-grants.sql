-- Grants por columna en profiles: authenticated solo actualiza las columnas
-- que la app y la web editan. Todo dentro de una transacción que se revierte:
-- puede correrse contra staging sin dejar filas.
begin;
select plan(12);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data) values
  ('7a000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'grants-user@example.test', '', now(), '{"full_name":"Grants User","phone":"+56900000099"}'),
  ('7a000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'grants-admin@example.test', '', now(), '{"full_name":"Grants Admin"}');
select is((select full_name from public.profiles where id = '7a000000-0000-4000-8000-000000000001'), 'Grants User', 'handle_new_user crea el perfil');
update public.profiles set is_admin = true where id = '7a000000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.sub', '7a000000-0000-4000-8000-000000000001', true);
select lives_ok($$update public.profiles set full_name = 'Nuevo', phone = '+56900000098', avatar_url = 'https://example.test/a.png', default_comuna_id = null, rut = null where id = '7a000000-0000-4000-8000-000000000001'$$, 'authenticated actualiza full_name, phone, avatar_url, default_comuna_id y rut');
select is((select full_name from public.profiles where id = '7a000000-0000-4000-8000-000000000001'), 'Nuevo', 'el cambio permitido se persiste');
select throws_ok($$update public.profiles set created_at = now() where id = '7a000000-0000-4000-8000-000000000001'$$, '42501', null, 'no puede escribir created_at');
select throws_ok($$update public.profiles set suspended_at = now() where id = '7a000000-0000-4000-8000-000000000001'$$, '42501', null, 'no puede escribir suspended_at');
select throws_ok($$update public.profiles set suspended_by = '7a000000-0000-4000-8000-000000000002' where id = '7a000000-0000-4000-8000-000000000001'$$, '42501', null, 'no puede escribir suspended_by');
select throws_ok($$update public.profiles set suspension_reason = 'x' where id = '7a000000-0000-4000-8000-000000000001'$$, '42501', null, 'no puede escribir suspension_reason');
select throws_ok($$update public.profiles set is_admin = false where id = '7a000000-0000-4000-8000-000000000001'$$, '42501', null, 'no puede escribir is_admin, ni con el mismo valor');
select throws_ok($$update public.profiles set is_provider = false where id = '7a000000-0000-4000-8000-000000000001'$$, '42501', null, 'no puede escribir is_provider, ni con el mismo valor');
select throws_ok($$update public.profiles set id = id where id = '7a000000-0000-4000-8000-000000000001'$$, '42501', null, 'no puede escribir id');

reset role;
set local role service_role;
select lives_ok($$select public.admin_user_suspend('7a000000-0000-4000-8000-000000000002', '7a000000-0000-4000-8000-000000000001', true, 'grants test', 'grants-suspend')$$, 'admin_user_suspend sigue funcionando');
select isnt((select suspended_at from public.profiles where id = '7a000000-0000-4000-8000-000000000001'), null, 'la suspensión se persiste');

select * from finish();
rollback;
