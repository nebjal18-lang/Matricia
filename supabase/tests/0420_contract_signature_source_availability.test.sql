begin;
set local search_path=public,private,extensions;
select plan(6);
grant usage on schema extensions to authenticated;
grant execute on all functions in schema extensions to authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('fb420000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','source-availability-client@example.invalid','',now(),'{}','{}',now(),now()),
 ('fb420000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','source-availability-stranger@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by) values
 ('fb420100-0000-4000-8000-000000000001','Client disponibilité source','Client disponibilité source','ACTIVE','fb420000-0000-4000-8000-000000000001'),
 ('fb420100-0000-4000-8000-000000000002','Prestataire disponibilité source','Prestataire disponibilité source','ACTIVE','fb420000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,status) values
 ('fb420200-0000-4000-8000-000000000001','fb420100-0000-4000-8000-000000000001','fb420000-0000-4000-8000-000000000001','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code) values('fb420200-0000-4000-8000-000000000001','CLIENT_OWNER');

-- A legacy version written directly, without the selected-quote draft chain: not canonical.
set local session_replication_role='replica';
insert into public.contracts(id,client_organization_id,provider_organization_id,status,current_version,created_by)
values('fb420300-0000-4000-8000-000000000001','fb420100-0000-4000-8000-000000000001','fb420100-0000-4000-8000-000000000002','ACTIVE',1,'fb420000-0000-4000-8000-000000000001');
insert into public.contract_versions(id,contract_id,version,selected_quote_version_id,request_snapshot,quote_snapshot,clauses,price_minor,currency,commission_rule_snapshot,content_hash,change_reason,created_by)
values('fb420400-0000-4000-8000-000000000001','fb420300-0000-4000-8000-000000000001',1,gen_random_uuid(),'{}','{}','{}',100000,'MAD','{}',repeat('a',64),'Version héritée de test','fb420000-0000-4000-8000-000000000001');
set local session_replication_role='origin';

select ok(not has_function_privilege('anon','public.contract_signature_source_availability_v1(uuid[])','execute'),'anon cannot read source availability');
select ok(has_function_privilege('authenticated','public.contract_signature_source_availability_v1(uuid[])','execute'),'authenticated can read source availability');

set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub','fb420000-0000-4000-8000-000000000001','role','authenticated')::text,true);
select is((select count(*)::int||':'||bool_and(not available)::text from public.contract_signature_source_availability_v1(array['fb420400-0000-4000-8000-000000000001'::uuid,'fb420400-0000-4000-8000-000000000001'::uuid])),'1:true','a party sees a non-canonical version once, as unavailable');
select is((select count(*)::int from public.contract_signature_source_availability_v1(array[gen_random_uuid()])),0,'unknown ids return nothing');
select is((select count(*)::int from public.contract_signature_source_availability_v1(null)),0,'null input returns nothing');

select set_config('request.jwt.claims',jsonb_build_object('sub','fb420000-0000-4000-8000-000000000002','role','authenticated')::text,true);
select is((select count(*)::int from public.contract_signature_source_availability_v1(array['fb420400-0000-4000-8000-000000000001'::uuid])),0,'a non-party learns nothing about the version');
reset role;

select * from finish();
rollback;
