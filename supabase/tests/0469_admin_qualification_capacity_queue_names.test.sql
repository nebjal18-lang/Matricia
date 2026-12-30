-- Synthetic rollback-only read fixtures. No membership/organization RLS grant.
begin;
set local search_path=public,extensions;
select no_plan();
grant usage on schema extensions to authenticated;
set local session_replication_role=replica;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('a4690000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','queue469-provider@example.invalid','',now(),'{}','{}',now(),now()),
('a4690000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','queue469-reviewer@example.invalid','',now(),'{}','{}',now(),now()),
('a4690000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','queue469-finance@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('a4691000-0000-4000-8000-000000000001','TEST queue 469','Prestataire de recette 469','ACTIVE','a4690000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,status)values
('a4692000-0000-4000-8000-000000000001','a4691000-0000-4000-8000-000000000001','a4690000-0000-4000-8000-000000000001','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code)values('a4692000-0000-4000-8000-000000000001','PROVIDER_OWNER');
insert into public.platform_user_roles(user_id,role_code)values
('a4690000-0000-4000-8000-000000000002','COMPLIANCE_MANAGER'),('a4690000-0000-4000-8000-000000000003','FINANCE_MANAGER');
-- This service belongs to no published release: the reviewer cannot read its catalogue entry.
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,created_by)values
('a4696000-0000-4000-8000-000000000001','a4696000-0000-4000-8000-000000000002','a4696000-0000-4000-8000-000000000003','TEST_469_SERVICE','test-469-service','a4690000-0000-4000-8000-000000000001');
insert into public.provider_services(id,provider_organization_id,service_id,request_status,requested_by,requested_at)values
('a4693000-0000-4000-8000-000000000001','a4691000-0000-4000-8000-000000000001','a4696000-0000-4000-8000-000000000001','UNDER_REVIEW','a4690000-0000-4000-8000-000000000001',now());
insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by,created_at)values
('a4694000-0000-4000-8000-000000000001','a4691000-0000-4000-8000-000000000001','INSURANCE','TEST_469','a4690000-0000-4000-8000-000000000001',now());
insert into public.provider_document_versions(id,family_id,provider_organization_id,version_number,status,issuer_name,reference_number,issued_on,expires_on,storage_object_path,content_hash,change_reason,submitted_by,created_at)values
('a4695000-0000-4000-8000-000000000001','a4694000-0000-4000-8000-000000000001','a4691000-0000-4000-8000-000000000001',1,'UNDER_REVIEW','TEST','TEST-469',current_date-10,current_date+300,'a4691000-0000-4000-8000-000000000001/test-469.pdf',repeat('a',64),'TEST queue names','a4690000-0000-4000-8000-000000000001',now());
set local session_replication_role=origin;
create temporary table queue469(k text primary key,v jsonb);grant select,insert on queue469 to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a4690000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select is((select count(*)::integer from public.organizations),0,'the reviewer still cannot read raw organizations');
insert into queue469 values('capacite',public.get_admin_special_space_snapshot_v1('capacite','fr')),('qualification',public.get_admin_special_space_snapshot_v1('qualification','fr'));
select is((select r->>'title'from queue469 cross join lateral jsonb_array_elements(v->'rows')r where k='capacite'and r->>'id'='a4695000-0000-4000-8000-000000000001'),'Prestataire de recette 469 · TEST_469','the capacity queue shows the document with its company');
select is((select r->>'title'from queue469 cross join lateral jsonb_array_elements(v->'rows')r where k='qualification'and r->>'organizationId'='a4691000-0000-4000-8000-000000000001'),'Prestataire de recette 469','the qualification queue shows the service with its company');
select is((select r->'cells'->>1 from queue469 cross join lateral jsonb_array_elements(v->'rows')r where k='qualification'and r->>'organizationId'='a4691000-0000-4000-8000-000000000001'),'—','an unreadable catalogue entry keeps its row and does not reveal its code');
select is((select jsonb_array_length(v->'rows')from queue469 where k='qualification'),(select count(*)::integer from public.provider_services),'no readable service is missing from the queue');
select is((select jsonb_array_length(v->'rows')from queue469 where k='capacite'),(select count(*)::integer from public.provider_document_versions),'no readable document is missing from the queue');
select set_config('request.jwt.claims','{"sub":"a4690000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
select is(jsonb_array_length(public.get_admin_qualification_queue_snapshot_v1('fr')->'rows'),(select count(*)::integer from public.provider_services),'a finance reader sees only what row security allows');
select set_config('request.jwt.claims','{"sub":"a4690000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal1"}',true);
select throws_ok($$select public.get_admin_qualification_queue_snapshot_v1('fr')$$,'42501','ADMIN_EXPORT_SCOPE_DENIED','AAL1 cannot read the qualification queue');
select throws_ok($$select public.get_admin_capacite_queue_snapshot_v1('fr')$$,'42501','ADMIN_EXPORT_SCOPE_DENIED','AAL1 cannot read the capacity queue');
select set_config('request.jwt.claims','{"sub":"a4690000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.get_admin_qualification_queue_snapshot_v1('fr')$$,'42501','ADMIN_EXPORT_SCOPE_DENIED','a provider owner cannot read the platform queue');
select throws_ok($$select public.get_admin_capacite_queue_snapshot_v1('fr')$$,'42501','ADMIN_EXPORT_SCOPE_DENIED','a provider owner cannot read the platform documents');
reset role;
select ok(not(select bool_or(prosecdef) from pg_proc where oid in('public.get_admin_qualification_queue_snapshot_v1(text)'::regprocedure,'public.get_admin_capacite_queue_snapshot_v1(text)'::regprocedure)),'both queues keep the caller row security');
select ok(not has_function_privilege('anon','public.get_admin_qualification_queue_snapshot_v1(text)','EXECUTE')and not has_function_privilege('anon','public.get_admin_capacite_queue_snapshot_v1(text)','EXECUTE'),'anonymous role has no execution grant');
select *from finish();
rollback;
