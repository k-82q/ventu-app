-- legal_documents: los borradores solo los ve el admin. anon necesita los
-- publicados (registro sin sesión, términos públicos de la web); las políticas
-- permisivas `using (true)` de anon/authenticated anulaban ese filtro.
-- Todo dentro de una transacción que se revierte.

begin;
select plan(4);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at)
values
  ('1d000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'legal-user@example.test', '', now()),
  ('1d000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'legal-admin@example.test', '', now())
on conflict (id) do nothing;
insert into public.profiles (id, full_name, is_provider)
values
  ('1d000000-0000-4000-8000-000000000001', 'Legal User Fixture', false),
  ('1d000000-0000-4000-8000-000000000002', 'Legal Admin Fixture', false)
on conflict (id) do nothing;
update public.profiles set is_admin = true where id = '1d000000-0000-4000-8000-000000000002';

-- Todo insert entra como borrador (sync_legal_document_hash); publicar es un update.
insert into public.legal_documents (slug, version, title, content)
values
  ('drafts-test-published', '1.0', 'Publicado', 'contenido publicado'),
  ('drafts-test-draft', '0.1', 'Borrador', 'contenido borrador');
update public.legal_documents set status = 'published'
where slug = 'drafts-test-published' and version = '1.0';

set local role anon;

select is(
  (select count(*)::integer from public.legal_documents where slug = 'drafts-test-draft'),
  0,
  'anon does not see drafts'
);
select is(
  (select count(*)::integer from public.legal_documents where slug = 'drafts-test-published'),
  1,
  'anon sees published documents'
);

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '1d000000-0000-4000-8000-000000000001', true);

select is(
  (select count(*)::integer from public.legal_documents where slug = 'drafts-test-draft'),
  0,
  'a non-admin authenticated user does not see drafts'
);

select set_config('request.jwt.claim.sub', '1d000000-0000-4000-8000-000000000002', true);

select is(
  (select count(*)::integer from public.legal_documents where slug = 'drafts-test-draft'),
  1,
  'an admin sees drafts'
);

reset role;

select * from finish();
rollback;
