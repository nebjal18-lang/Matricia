-- A service's four-eyes review carries every non-archived link of the service:
-- the SECONDARY link moves DRAFT -> IN_REVIEW -> APPROVED with the PRIMARY one
-- (20261206173000_catalog_secondary_link_review_v1).
begin;set local search_path=public,extensions;select plan(8);grant usage on schema extensions to authenticated;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values('a1730000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','secondary-link-a@example.invalid','',now(),'{}','{}',now(),now());
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values('a1730000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','secondary-link-b@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values('b1730000-0000-4000-8000-000000000001','SecondaryLink SARL','SecondaryLink','ACTIVE','a1730000-0000-4000-8000-000000000001');
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by)values('f1730000-0000-4000-8000-000000000001','SECONDARY173','secondary173','b1730000-0000-4000-8000-000000000001','DRAFT','a1730000-0000-4000-8000-000000000001');
insert into public.platform_user_roles(user_id,role_code)values('a1730000-0000-4000-8000-000000000001','MATRICIA_ADMIN'),('a1730000-0000-4000-8000-000000000002','MATRICIA_ADMIN');
create temporary table secondary_results(kind text primary key,value jsonb);grant select,insert on secondary_results to authenticated;

select set_config('request.jwt.claims','{"sub":"a1730000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);set local role authenticated;
insert into secondary_results values('CAT',public.create_catalog_category('f1730000-0000-4000-8000-000000000001','SECONDARY173_CAT','secondary173-cat','Catégorie','فئة','Description catégorie','وصف الفئة','category',1,'{}',false,'Création catégorie','secondary173-cat'));
insert into secondary_results values('SUB1',public.create_catalog_subcategory((select(value->>'category_id')::uuid from secondary_results where kind='CAT'),'SECONDARY173_SUB1','secondary173-sub1','Sous-catégorie principale','فئة فرعية رئيسية','Description','وصف','subcategory',1,'{}',false,'Création sous-catégorie','secondary173-sub1'));
insert into secondary_results values('SUB2',public.create_catalog_subcategory((select(value->>'category_id')::uuid from secondary_results where kind='CAT'),'SECONDARY173_SUB2','secondary173-sub2','Sous-catégorie secondaire','فئة فرعية ثانوية','Description','وصف','subcategory',2,'{}',false,'Création sous-catégorie','secondary173-sub2'));
insert into secondary_results values('SERVICE',public.create_catalog_service('f1730000-0000-4000-8000-000000000001',(select(value->>'subcategory_id')::uuid from secondary_results where kind='SUB1'),'SECONDARY173_SERVICE','secondary173-service','Service','خدمة','Description courte','وصف قصير','Description complète détaillée','وصف كامل مفصل','ADVISORY','unité','وحدة',false,false,false,false,true,false,'MAD',1,'{"schema_version":1}','{"schema_version":1}',false,'Création service','secondary173-service'));
reset role;

-- Fixture: the same service is also listed in a second subcategory (SECONDARY link, DRAFT).
insert into public.catalog_service_subcategory_links(id,service_id,subcategory_id,library_id,link_type,created_by)
values('d1730000-0000-4000-8000-000000000001',(select(value->>'service_id')::uuid from secondary_results where kind='SERVICE'),(select(value->>'subcategory_id')::uuid from secondary_results where kind='SUB2'),'f1730000-0000-4000-8000-000000000001','SECONDARY','a1730000-0000-4000-8000-000000000001');
insert into public.catalog_service_subcategory_link_versions(id,link_id,library_id,version,change_reason,content_hash,created_by,service_id,subcategory_id,link_type)
values('d1730000-0000-4000-8000-000000000002','d1730000-0000-4000-8000-000000000001','f1730000-0000-4000-8000-000000000001',1,'Lien secondaire de recette',repeat('b',64),'a1730000-0000-4000-8000-000000000001',(select(value->>'service_id')::uuid from secondary_results where kind='SERVICE'),(select(value->>'subcategory_id')::uuid from secondary_results where kind='SUB2'),'SECONDARY');
update public.catalog_service_subcategory_links set current_version_id='d1730000-0000-4000-8000-000000000002' where id='d1730000-0000-4000-8000-000000000001';
create temporary view secondary_link_states as
  select l.link_type, l.status link_status, v.status version_status from public.catalog_service_subcategory_links l join public.catalog_service_subcategory_link_versions v on v.id=l.current_version_id
   where l.service_id=(select(value->>'service_id')::uuid from secondary_results where kind='SERVICE');
grant select on secondary_link_states to authenticated;

select results_eq($$select link_type, version_status from secondary_link_states order by link_type$$,$$values ('PRIMARY'::text,'DRAFT'::text), ('SECONDARY','DRAFT')$$,'both links start in DRAFT');

select set_config('request.jwt.claims','{"sub":"a1730000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);set local role authenticated;
insert into secondary_results values('SERVICE_SUB',public.submit_franchise_catalog_service((select(value->>'service_id')::uuid from secondary_results where kind='SERVICE'),(select(value->>'version_id')::uuid from secondary_results where kind='SERVICE'),1,1,'secondary173-service-submit'));
reset role;
select results_eq($$select link_type, link_status, version_status from secondary_link_states order by link_type$$,$$values ('PRIMARY'::text,'IN_REVIEW'::text,'IN_REVIEW'::text), ('SECONDARY','IN_REVIEW','IN_REVIEW')$$,'submitting the service puts the SECONDARY link in review with the PRIMARY one');

select set_config('request.jwt.claims','{"sub":"a1730000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);set local role authenticated;
select throws_ok($$select public.decide_catalog_editorial_review((select id from public.catalog_change_requests where target_type='SERVICE' and target_version_id=(select(value->>'version_id')::uuid from secondary_results where kind='SERVICE')),'APPROVE','Auto-approbation refusée',1,true,'secondary173-self')$$,'42501',null,'the submitter cannot approve the service and its links');
reset role;
select results_eq($$select count(*)::int from secondary_link_states where version_status='IN_REVIEW'$$,$$values (2)$$,'a refused self-approval leaves both links in review');

select set_config('request.jwt.claims','{"sub":"a1730000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);set local role authenticated;
select lives_ok($$select public.decide_catalog_editorial_review((select id from public.catalog_change_requests where target_type='SERVICE' and target_version_id=(select(value->>'version_id')::uuid from secondary_results where kind='SERVICE')),'APPROVE','Revue indépendante du service et de ses liens',1,true,'secondary173-approve')$$,'an independent reviewer approves the service');
reset role;
select results_eq($$select link_type, link_status, version_status from secondary_link_states order by link_type$$,$$values ('PRIMARY'::text,'APPROVED'::text,'APPROVED'::text), ('SECONDARY','APPROVED','APPROVED')$$,'the approval carries the SECONDARY link with the PRIMARY one');
select is((select status from public.catalog_service_versions where id=(select(value->>'version_id')::uuid from secondary_results where kind='SERVICE')),'APPROVED','service version approved');
select ok(exists(select 1 from public.catalog_editorial_review_snapshots s join public.catalog_change_requests c on c.id=s.change_request_id where c.target_type='SERVICE' and c.target_version_id=(select(value->>'version_id')::uuid from secondary_results where kind='SERVICE') and s.reviewed_by='a1730000-0000-4000-8000-000000000002'),'the independent decision is recorded');
select * from finish();
rollback;
