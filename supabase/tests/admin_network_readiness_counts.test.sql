begin;
set local search_path=public,extensions;
select plan(12);
grant usage on schema extensions to authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('a1000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','readiness-admin@example.invalid','',now(),'{}','{}',now(),now()),
('a1000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','readiness-outsider@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('a1000000-0000-4000-8000-000000000001','SUPER_ADMIN');

-- 60 clients réels : dépasse la page de supervision (50).
insert into public.organizations(id,legal_name,display_name,status,created_by)
select ('b1000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'Atelier Nord '||n||' SARL','Atelier Nord '||n,'ACTIVE','a1000000-0000-4000-8000-000000000001'
from generate_series(1,60)n;
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('b2000000-0000-4000-8000-000000000001','Franchise Casablanca SARL','Franchise Casablanca','ACTIVE','a1000000-0000-4000-8000-000000000001'),
('b2000000-0000-4000-8000-000000000002','Franchise Rabat SARL','Franchise Rabat','PENDING','a1000000-0000-4000-8000-000000000001'),
('b2000000-0000-4000-8000-000000000003','Maintenance Atlas SARL','Maintenance Atlas','ACTIVE','a1000000-0000-4000-8000-000000000001'),
('b2000000-0000-4000-8000-000000000004','Client archivé SARL','Client archivé','ARCHIVED','a1000000-0000-4000-8000-000000000001'),
('b2000000-0000-4000-8000-000000000005','Client suspendu SARL','Client suspendu','SUSPENDED','a1000000-0000-4000-8000-000000000001'),
('b2000000-0000-4000-8000-000000000006','Test local client','Test local client','ACTIVE','a1000000-0000-4000-8000-000000000001'),
('b2000000-0000-4000-8000-000000000007','Démo fournisseur SARL','Démo fournisseur','ACTIVE','a1000000-0000-4000-8000-000000000001');
insert into public.organization_administration_profiles(organization_id,role_codes,updated_by)
select id,array['CLIENT'],'a1000000-0000-4000-8000-000000000001'::uuid from public.organizations where id::text like 'b1000000-%'
union all select 'b2000000-0000-4000-8000-000000000001'::uuid,array['FRANCHISE'],'a1000000-0000-4000-8000-000000000001'::uuid
union all select 'b2000000-0000-4000-8000-000000000002'::uuid,array['FRANCHISE'],'a1000000-0000-4000-8000-000000000001'::uuid
union all select 'b2000000-0000-4000-8000-000000000003'::uuid,array['PROVIDER'],'a1000000-0000-4000-8000-000000000001'::uuid
union all select 'b2000000-0000-4000-8000-000000000004'::uuid,array['CLIENT'],'a1000000-0000-4000-8000-000000000001'::uuid
union all select 'b2000000-0000-4000-8000-000000000005'::uuid,array['CLIENT'],'a1000000-0000-4000-8000-000000000001'::uuid
union all select 'b2000000-0000-4000-8000-000000000006'::uuid,array['CLIENT'],'a1000000-0000-4000-8000-000000000001'::uuid
union all select 'b2000000-0000-4000-8000-000000000007'::uuid,array['PROVIDER'],'a1000000-0000-4000-8000-000000000001'::uuid;

-- Base hors jeu de test : la base locale peut déjà contenir des organisations.
create temporary table readiness_before on commit drop as
select count(*)filter(where 'FRANCHISE'=any(r)and o.status='ACTIVE')franchises,count(*)filter(where 'CLIENT'=any(r))clients,count(*)filter(where 'PROVIDER'=any(r))providers
from public.organizations o cross join lateral(select private.administration_organization_roles_v1(o.id)r)x
where o.status in('PENDING','ACTIVE')and not private.organization_is_fixture_name_v1(o.display_name,o.legal_name)
and o.id::text not like 'b1000000-%' and o.id::text not like 'b2000000-%';
grant select on readiness_before to authenticated;

select ok(private.organization_is_fixture_name_v1('Test local client',''),'test name is a fixture');
select ok(private.organization_is_fixture_name_v1('Démo fournisseur',''),'demo name is a fixture');
select ok(private.organization_is_fixture_name_v1('P05 E2E',''),'phase lab name is a fixture');
select ok(not private.organization_is_fixture_name_v1('Atelier Nord 12','Atelier Nord 12 SARL'),'real name is not a fixture');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok('select public.get_admin_network_readiness_counts_v1()','42501',null,'non-platform user is denied');
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}',true);
select throws_ok('select public.get_admin_network_readiness_counts_v1()','42501',null,'platform admin without AAL2 is denied');
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);

select is((public.get_admin_network_readiness_counts_v1()->>'clients')::bigint,(select clients from readiness_before)+60,'all 60 real clients are counted, archived/suspended/fixtures excluded');
select is((public.get_admin_network_readiness_counts_v1()->>'providers')::bigint,(select providers from readiness_before)+1,'demo provider is excluded');
select is((public.get_admin_network_readiness_counts_v1()->>'active_franchises')::bigint,(select franchises from readiness_before)+1,'pending franchise is not active');
select ok(public.get_admin_network_readiness_counts_v1() ?& array['verified_clients','verified_providers'],'verified counters are returned');
reset role;

select ok(not has_function_privilege('anon','public.get_admin_network_readiness_counts_v1()','execute'),'anonymous cannot execute');
select ok(not has_function_privilege('authenticated','private.organization_is_fixture_name_v1(text,text)','execute'),'fixture helper is private');
select * from finish();
rollback;
