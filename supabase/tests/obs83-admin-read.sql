select plan(5);

-- Administrative financial tables remain service-role-only. The Edge Functions
-- authenticate the JWT and check profiles.is_admin before using that role.
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', false);

select throws_ok($$select * from public.payment_audit_events limit 1$$, '42501', null, 'authenticated cannot read payment audit events directly');
select throws_ok($$select * from public.payment_refunds limit 1$$, '42501', null, 'authenticated cannot read refund operations directly');
select throws_ok($$select * from public.support_case_resolutions limit 1$$, '42501', null, 'authenticated cannot read case resolutions directly');
select throws_ok($$select * from public.support_case_audit_events limit 1$$, '42501', null, 'authenticated cannot read case audit events directly');
select throws_ok($$select raw from public.payments limit 1$$, '42501', null, 'authenticated cannot read PSP raw payloads');

reset role;
select * from finish();
