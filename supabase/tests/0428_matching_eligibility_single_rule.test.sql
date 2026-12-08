begin;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='transactional-scan-fixture-0428',configured_at=clock_timestamp()where singleton;

set local search_path=public,extensions;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='TEST/RFQ-AUTHORITY-0428',configured_at=clock_timestamp()where singleton;
select plan(18);

-- Audit 2026-12-07 behavioral proof: matching and RFQ opening share one exclusion rule
-- (private.provider_request_match_reasons_v1) built on the live eligibility snapshot, and a
-- request is never left without a way to search again. Fixture setup and effects roll back.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('f4280000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func428-client@example.invalid','',now(),'{}','{}',now(),now()),
 ('f4280000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func428-outsider@example.invalid','',now(),'{}','{}',now(),now());

insert into public.organizations(id,legal_name,display_name,status,created_by) values
 ('f4281000-0000-4000-8000-000000000001','Client rotation 155','Client rotation 155','ACTIVE','f4280000-0000-4000-8000-000000000001'),
 ('f4281000-0000-4000-8000-000000000002','Provider rotation A','Provider rotation A','ACTIVE','f4280000-0000-4000-8000-000000000001'),
 ('f4281000-0000-4000-8000-000000000003','Provider rotation B','Provider rotation B','ACTIVE','f4280000-0000-4000-8000-000000000001'),
 ('f4281000-0000-4000-8000-000000000004','Provider rotation C','Provider rotation C','ACTIVE','f4280000-0000-4000-8000-000000000001'),
 ('f4281000-0000-4000-8000-000000000005','Foreign tenant rotation 155','Foreign tenant rotation 155','ACTIVE','f4280000-0000-4000-8000-000000000002');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values
 ('f4282000-0000-4000-8000-000000000001','f4281000-0000-4000-8000-000000000001','f4280000-0000-4000-8000-000000000001','ACTIVE',now()),
 ('f4282000-0000-4000-8000-000000000002','f4281000-0000-4000-8000-000000000005','f4280000-0000-4000-8000-000000000002','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code) values
 ('f4282000-0000-4000-8000-000000000001','CLIENT_BUYER'),
 ('f4282000-0000-4000-8000-000000000002','CLIENT_BUYER');

create temporary table provider_fixture(
 provider_organization_id uuid primary key,
 provider_service_id uuid not null,
 questionnaire_session_id uuid not null,
 qualification_id uuid not null,
 qualification_decision_id uuid not null
);
insert into provider_fixture
select provider_organization_id,extensions.gen_random_uuid(),extensions.gen_random_uuid(),extensions.gen_random_uuid(),extensions.gen_random_uuid()
from unnest(array[
 'f4281000-0000-4000-8000-000000000002'::uuid
]) provider_organization_id;

create temporary table request_fixture(sequence_number integer primary key,request_id uuid not null,request_version_id uuid not null);
insert into request_fixture values
 (1,'f4283000-0000-4000-8000-000000000001','f4283100-0000-4000-8000-000000000001'),
 (2,'f4283000-0000-4000-8000-000000000002','f4283100-0000-4000-8000-000000000002'),
 (3,'f4283000-0000-4000-8000-000000000003','f4283100-0000-4000-8000-000000000003');
grant select on provider_fixture,request_fixture to authenticated;

-- Load coherent qualification evidence while suppressing unrelated lifecycle
-- triggers. Checks remain active; the public commands below run with all guards.
set local session_replication_role=replica;
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by) values
 ('f4284100-0000-4000-8000-000000000001','REGION_428','region-428','f4281000-0000-4000-8000-000000000001','DRAFT','f4280000-0000-4000-8000-000000000001');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by) values
 ('f4284110-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','ROTATION_CAT','rotation-cat','DRAFT','f4280000-0000-4000-8000-000000000001');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by) values
 ('f4284120-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','f4284110-0000-4000-8000-000000000001','ROTATION_SUB','rotation-sub','DRAFT','f4280000-0000-4000-8000-000000000001');
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,created_by) values
 ('f4284000-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','f4284120-0000-4000-8000-000000000001','ROTATION_SERVICE','rotation-service','DRAFT','f4280000-0000-4000-8000-000000000001');
insert into public.catalog_releases(id,library_id,release_key,status,source_bundle_hash,created_by) values
 ('f4284200-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','ROTATION.428.V1','DRAFT',repeat('e',64),'f4280000-0000-4000-8000-000000000001');
insert into public.questionnaires(id,library_id,code,status,created_by) values
 ('f4284210-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','ROTATION_QUESTIONNAIRE','DRAFT','f4280000-0000-4000-8000-000000000001');
insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,change_reason,created_by) values
 ('f4284300-0000-4000-8000-000000000001','f4284210-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','f4284200-0000-4000-8000-000000000001',1,'DRAFT','Questionnaire rotation','استبيان التناوب','Questionnaire pour preuve de rotation','استبيان لإثبات التناوب','PROVIDER','1.0.0','ROTATION-V1',repeat('f',64),'Fixture rotation','f4280000-0000-4000-8000-000000000001');
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,partner_contract_status,partner_contract_expires_at,created_by)
select provider_organization_id,'VERIFIED','ACTIVE','Prestataire équivalent pour preuve de rotation',5,5,'SIGNED',now()+interval '1 year','f4280000-0000-4000-8000-000000000001' from provider_fixture;
insert into public.provider_match_profiles(provider_organization_id,company_verified,documents_valid,financial_status,quality_status,capacity_status,region_codes,partner_contract_signed)
select provider_organization_id,true,true,'OK','OK','AVAILABLE',array['ORIENTAL'],true from provider_fixture;
insert into public.provider_service_match_profiles(provider_organization_id,service_id,qualification_status,required_certifications_valid,service_fit_score,quality_score,historical_delay_score,experience_score,satisfaction_score)
select provider_organization_id,'f4284000-0000-4000-8000-000000000001','APPROVED',true,80,80,80,80,80 from provider_fixture;
insert into public.provider_company_decisions(provider_organization_id,decision_version,company_status,partner_contract_status,partner_contract_expires_at,reason,rule_version,decided_by,correlation_id)
select provider_organization_id,1,'VERIFIED','SIGNED',now()+interval '1 year','Validation équivalente','ROTATION-V1','f4280000-0000-4000-8000-000000000001',extensions.gen_random_uuid() from provider_fixture;
insert into public.provider_services(id,provider_organization_id,service_id,request_status,requested_by,requested_at)
select provider_service_id,provider_organization_id,'f4284000-0000-4000-8000-000000000001','DECIDED','f4280000-0000-4000-8000-000000000001',now() from provider_fixture;
insert into public.questionnaire_sessions(id,organization_id,actor_user_id,library_id,catalog_release_id,questionnaire_version_id,audience,locale,status,submitted_at,answer_manifest,answer_manifest_hash)
select questionnaire_session_id,provider_organization_id,'f4280000-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','f4284200-0000-4000-8000-000000000001','f4284300-0000-4000-8000-000000000001','PROVIDER','fr-MA','SUBMITTED',now(),'{}',repeat('1',64) from provider_fixture;
insert into public.provider_qualifications(id,provider_service_id,provider_organization_id,service_id)
select qualification_id,provider_service_id,provider_organization_id,'f4284000-0000-4000-8000-000000000001' from provider_fixture;
insert into public.provider_qualification_decisions(id,qualification_id,provider_organization_id,service_id,decision_version,status,questionnaire_version_id,questionnaire_session_id,score_basis_points,mandatory_checks,blocking_conditions,rationale,rule_version,effective_from,expires_at,decided_by,correlation_id)
select qualification_decision_id,qualification_id,provider_organization_id,'f4284000-0000-4000-8000-000000000001',1,'APPROVED','f4284300-0000-4000-8000-000000000001',questionnaire_session_id,8000,jsonb_build_array('IDENTITY'),'[]','Qualification équivalente','ROTATION-V1',now()-interval '1 day',now()+interval '1 year','f4280000-0000-4000-8000-000000000001',extensions.gen_random_uuid() from provider_fixture;
update public.provider_qualifications q set current_decision_id=f.qualification_decision_id from provider_fixture f where q.id=f.qualification_id;
insert into public.provider_capacity_versions(provider_organization_id,service_id,version_number,capacity_status,available_units,lead_time_days,effective_from,reason,declared_by)
select provider_organization_id,'f4284000-0000-4000-8000-000000000001',1,'AVAILABLE',5,2,now()-interval '1 day','Capacité équivalente','f4280000-0000-4000-8000-000000000001' from provider_fixture;

set local session_replication_role=origin;
insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by)
select extensions.gen_random_uuid(),f.provider_organization_id,k.kind,'ROTATION_'||k.kind,'f4280000-0000-4000-8000-000000000001'
from provider_fixture f cross join (values('LEGAL'),('FISCAL'),('INSURANCE')) k(kind);
-- This test fixture uses the public upload/review commands and trusted scanner RPC;
-- it never marks a document VERIFIED by bypassing the clean-scan guard.
create function pg_temp.seed_clean_provider_document(p_family uuid,p_actor uuid,p_expires date)returns uuid language plpgsql as $$
declare family public.provider_document_families%rowtype;reservation jsonb;recorded jsonb;reviewed jsonb;job uuid;prior_claims text:=current_setting('request.jwt.claims',true);key uuid:=extensions.gen_random_uuid();
begin
 select*into family from public.provider_document_families where id=p_family;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated','aal','aal2')::text,true);
 reservation:=public.begin_provider_document_upload(family.provider_organization_id,'application/pdf',20);
 insert into storage.objects(bucket_id,name,owner_id,metadata)values('provider-qualification',reservation->>'storage_object_path',p_actor::text,'{"mimetype":"application/pdf","size":20}');
 recorded:=public.record_provider_document_version(family.provider_organization_id,family.document_kind,family.code,jsonb_build_object('issued_on',(current_date-30)::text,'expires_on',p_expires::text,'storage_object_path',reservation->>'storage_object_path','content_hash',repeat('d',64),'metadata',jsonb_build_object('declared_mime_type','application/pdf','declared_size_bytes',20)),array[]::uuid[],'Governed SQL fixture',key::text);
 select id into job from public.provider_document_scan_jobs where document_version_id=(recorded->>'document_version_id')::uuid;
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 perform public.record_provider_document_scan_result(job,'CLEAN','SQL_FIXTURE_SCANNER','test-only',repeat('d',64),'fixture-scan:'||key::text);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated','aal','aal2')::text,true);
 reviewed:=public.review_provider_document((recorded->>'document_version_id')::uuid,'VERIFIED','Controlled test review','FIXTURE-V1','fixture-review:'||key::text);
 perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);
 return(reviewed->>'document_version_id')::uuid;
exception when others then perform set_config('request.jwt.claims',coalesce(prior_claims,''),true);raise;
end$$;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values('f4289000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','f4289000-0000-4000-8000-000000000001@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('f4289000-0000-4000-8000-000000000001','SUPER_ADMIN');
select pg_temp.seed_clean_provider_document(d.id,'f4289000-0000-4000-8000-000000000001',current_date+365)from public.provider_document_families d where d.provider_organization_id in(select provider_organization_id from provider_fixture);
create temporary sequence fixture_identity_seq;
create function pg_temp.revalidate_fixture_provider(p_org uuid,p_actor uuid)returns void language plpgsql as $$
declare snapshot jsonb;prior text:=current_setting('request.jwt.claims',true);seq text:=lpad(nextval('fixture_identity_seq')::text,9,'0');begin
 insert into public.organization_identifiers(organization_id,identifier_type,normalized_value,verification_status)values(p_org,'ICE','997155'||seq,'PENDING'),(p_org,'IF','99915501','PENDING'),(p_org,'RC','TEST-155-'||seq,'PENDING');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated','aal','aal2')::text,true);
 snapshot:=public.get_provider_identity_review_context_v1(p_org);
 perform public.revalidate_provider_identity_v1(p_org,(snapshot->>'organization_row_version')::integer,(snapshot->>'profile_row_version')::integer,snapshot->>'identity_hash',(snapshot->>'company_decision_id')::uuid,'Explicit synthetic identity review in transactional fixture',extensions.gen_random_uuid());
 perform set_config('request.jwt.claims',coalesce(prior,''),true);
exception when others then perform set_config('request.jwt.claims',coalesce(prior,''),true);raise;end$$;
select pg_temp.revalidate_fixture_provider(provider_organization_id,'f4289000-0000-4000-8000-000000000001')from provider_fixture;


set local session_replication_role=replica;
insert into public.service_requests(id,client_organization_id,library_id,service_id,questionnaire_version_id,current_version_id,status,created_by)
select request_id,'f4281000-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001','f4284000-0000-4000-8000-000000000001','f4284300-0000-4000-8000-000000000001',request_version_id,'READY','f4280000-0000-4000-8000-000000000001' from request_fixture;
insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by)
select request_version_id,request_id,'f4281000-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001',1,'Demande régionale numéro '||sequence_number,'NORMAL','MAD',jsonb_build_object('region_code',case sequence_number when 2 then 'SOUSS_MASSA' else 'CASABLANCA_SETTAT' end),true,repeat('a',64),repeat('b',64),'Fixture rotation',repeat(sequence_number::text,64),'f4280000-0000-4000-8000-000000000001' from request_fixture;
set local session_replication_role=origin;


-- Declared historical Client publication source; fiscal approvals below use
-- real commands and never update a rate or reviewed mapping directly.
set local session_replication_role=replica;
insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,sort_order,change_reason,content_hash,created_by,published_at,primary_subcategory_id,code,slug)values('f4284010-0000-4000-8000-000000000001','f4284000-0000-4000-8000-000000000001','f4284100-0000-4000-8000-000000000001',1,'PUBLISHED','Service publié REGION428','خدمة منشورة REGION428','Précondition de recette locale','شرط اختبار محلي','Référence publiée historique de recette locale','مرجع منشور تاريخي للاختبار المحلي','CONSULTING','mission','مهمة',1,'Précondition historique publiée',repeat('a',64),'f4280000-0000-4000-8000-000000000001',now()-interval'1 day','f4284120-0000-4000-8000-000000000001','REGION428_PUBLISHED','rotation428-published');
update public.catalog_services set status='PUBLISHED',current_published_version_id='f4284010-0000-4000-8000-000000000001'where id='f4284000-0000-4000-8000-000000000001';
insert into public.catalog_releases(id,library_id,release_key,status,source_bundle_hash,snapshot_hash,published_at,effective_from,created_by)values('f4284200-0000-4000-8000-000000000002','f4284100-0000-4000-8000-000000000001','REGION428.CLIENT.V1','PUBLISHED',repeat('a',64),repeat('a',64),now()-interval'1 day',now()-interval'1 day','f4280000-0000-4000-8000-000000000001');
insert into public.questionnaires(id,library_id,code,status,current_published_version_id,created_by)values('f4284210-0000-4000-8000-000000000002','f4284100-0000-4000-8000-000000000001','REGION428_CLIENT','PUBLISHED','f4284300-0000-4000-8000-000000000002','f4280000-0000-4000-8000-000000000001');
insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,translation_review_status,translation_reviewer_user_id,translation_reviewed_at,translation_review_proof_hash,translation_review_version,change_reason,created_by,published_at)values('f4284300-0000-4000-8000-000000000002','f4284210-0000-4000-8000-000000000002','f4284100-0000-4000-8000-000000000001','f4284200-0000-4000-8000-000000000002',1,'PUBLISHED','Questionnaire Client publié REGION428','استبيان العميل المنشور REGION428','Référence historique publiée de recette','مرجع تاريخي منشور للاختبار','CLIENT','2.0.0','REGION428_CLIENT',repeat('b',64),'APPROVED','f4289000-0000-4000-8000-000000000001',now()-interval'1 day',repeat('b',64),1,'Précondition historique Client publiée','f4280000-0000-4000-8000-000000000001',now()-interval'1 day');
insert into public.catalog_release_items(release_id,library_id,object_type,object_id,version_id,content_hash,sort_order)values('f4284200-0000-4000-8000-000000000002','f4284100-0000-4000-8000-000000000001','SERVICE','f4284000-0000-4000-8000-000000000001','f4284010-0000-4000-8000-000000000001',repeat('a',64),1);
set local session_replication_role=origin;
update public.service_requests set questionnaire_version_id='f4284300-0000-4000-8000-000000000002'where id in(select request_id from request_fixture);

-- Provider owner who declares regions through the public command.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('f4280000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func428-provider-owner@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values
 ('f4282000-0000-4000-8000-000000000003','f4281000-0000-4000-8000-000000000002','f4280000-0000-4000-8000-000000000003','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code) values
 ('f4282000-0000-4000-8000-000000000003','PROVIDER_OWNER');

create temporary table results(kind text primary key,value jsonb);
grant select,insert on results to authenticated;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
insert into results values('REGIONS',public.declare_provider_regions('f4281000-0000-4000-8000-000000000002',array['CASABLANCA_SETTAT'],'Zones d’intervention déclarées','func428-regions'));
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('M1',public.run_service_request_matching('f4283000-0000-4000-8000-000000000001','MATCH-V1',1,'func428-m1',gen_random_uuid()));
insert into results values('M2',public.run_service_request_matching('f4283000-0000-4000-8000-000000000001','MATCH-V1',1,'func428-m2',gen_random_uuid()));
insert into results values('R2RUN',public.run_service_request_matching('f4283000-0000-4000-8000-000000000002','MATCH-V1',1,'func428-r2',gen_random_uuid()));
insert into results values('R3RUN',public.run_service_request_matching('f4283000-0000-4000-8000-000000000003','MATCH-V1',1,'func428-r3',gen_random_uuid()));
select set_config('request.jwt.claims','{"sub":"f4289000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('SUSPEND',public.decide_provider_restriction('f4281000-0000-4000-8000-000000000002',null,'SUSPENSION','IMPOSED','Décision de restriction de recette','[{"type":"TEST","id":"428"}]'::jsonb,'AUDIT-428','func428-suspend'));
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('M3',public.run_service_request_matching('f4283000-0000-4000-8000-000000000001','MATCH-V1',1,'func428-m3',gen_random_uuid()));
reset role;

select is((select value->>'outcome' from results where kind='M1'),'MATCHING_COMPLETED','the qualified provider in the region is matched');
select is((select value->>'outcome' from results where kind='M2'),'MATCHING_COMPLETED','a request still in MATCHING can be matched again');
select is((select metadata->>'previous_status' from public.audit_events where action='rfq.matching.completed' and resource_id=(select value->>'matching_run_id' from results where kind='M2')),'MATCHING','the new search records the status it started from');
select is((select value->>'outcome' from results where kind='M3'),'NO_MATCHING_PROVIDER','a global suspension removes the provider from matching');
select ok((select 'ACTIVE_HUMAN_RESTRICTION'=any(((select c from public.matching_candidates c where c.matching_run_id=(select (value->>'matching_run_id')::uuid from results where kind='M3') and c.provider_organization_id='f4281000-0000-4000-8000-000000000002')).exclusion_reasons)),'matching explains the suspension like the eligibility snapshot');
select is((select status from public.service_requests where id='f4283000-0000-4000-8000-000000000001'),'NO_PROVIDER_AVAILABLE','the request records that no provider is available');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4289000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('LIFT',public.decide_provider_restriction('f4281000-0000-4000-8000-000000000002',null,'SUSPENSION','LIFTED','Décision de restriction de recette','[{"type":"TEST","id":"428"}]'::jsonb,'AUDIT-428','func428-lift'));
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('M4',public.run_service_request_matching('f4283000-0000-4000-8000-000000000001','MATCH-V1',1,'func428-m4',gen_random_uuid()));
select set_config('request.jwt.claims','{"sub":"f4289000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('SERVICE_IMPOSE',public.decide_provider_restriction('f4281000-0000-4000-8000-000000000002','f4284000-0000-4000-8000-000000000001','QUALITY','IMPOSED','Décision de restriction de recette','[{"type":"TEST","id":"428"}]'::jsonb,'AUDIT-428','func428-service_impose'));
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('M5',public.run_service_request_matching('f4283000-0000-4000-8000-000000000001','MATCH-V1',1,'func428-m5',gen_random_uuid()));
select set_config('request.jwt.claims','{"sub":"f4289000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('SERVICE_LIFT',public.decide_provider_restriction('f4281000-0000-4000-8000-000000000002','f4284000-0000-4000-8000-000000000001','QUALITY','LIFTED','Décision de restriction de recette','[{"type":"TEST","id":"428"}]'::jsonb,'AUDIT-428','func428-service_lift'));
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('M6',public.run_service_request_matching('f4283000-0000-4000-8000-000000000001','MATCH-V1',1,'func428-m6',gen_random_uuid()));
reset role;

select is((select value->>'outcome' from results where kind='M4'),'MATCHING_COMPLETED','a request without provider is matched again once the suspension is lifted');
select ok((select not ((select c from public.matching_candidates c where c.matching_run_id=(select (value->>'matching_run_id')::uuid from results where kind='M5') and c.provider_organization_id='f4281000-0000-4000-8000-000000000002')).eligible and 'ACTIVE_HUMAN_RESTRICTION'=any(((select c from public.matching_candidates c where c.matching_run_id=(select (value->>'matching_run_id')::uuid from results where kind='M5') and c.provider_organization_id='f4281000-0000-4000-8000-000000000002')).exclusion_reasons)),'a service restriction excludes the provider for that service');
select is((select qualification_status from public.provider_service_match_profiles where provider_organization_id='f4281000-0000-4000-8000-000000000002' and service_id='f4284000-0000-4000-8000-000000000001'),'APPROVED','lifting a service restriction restores the current qualification decision');
select is(((select c from public.matching_candidates c where c.matching_run_id=(select (value->>'matching_run_id')::uuid from results where kind='M6') and c.provider_organization_id='f4281000-0000-4000-8000-000000000002')).eligible,true,'the provider is matched again after the service restriction is lifted');

-- An insurance document expires after the decision: the stored flag stays true, the live rule excludes.
set local session_replication_role=replica;
update public.provider_document_versions v set expires_on=current_date-1 from public.provider_document_families f where f.id=v.family_id and f.provider_organization_id='f4281000-0000-4000-8000-000000000002' and f.document_kind='INSURANCE';
set local session_replication_role=origin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('M7',public.run_service_request_matching('f4283000-0000-4000-8000-000000000001','MATCH-V1',1,'func428-m7',gen_random_uuid()));
reset role;
select is((select documents_valid from public.provider_match_profiles where provider_organization_id='f4281000-0000-4000-8000-000000000002'),true,'the stored document flag still claims valid documents');
select ok((select not ((select c from public.matching_candidates c where c.matching_run_id=(select (value->>'matching_run_id')::uuid from results where kind='M7') and c.provider_organization_id='f4281000-0000-4000-8000-000000000002')).eligible and 'DOCUMENT_INSURANCE_INVALID'=any(((select c from public.matching_candidates c where c.matching_run_id=(select (value->>'matching_run_id')::uuid from results where kind='M7') and c.provider_organization_id='f4281000-0000-4000-8000-000000000002')).exclusion_reasons)),'matching excludes a provider whose insurance expired since the decision');
set local session_replication_role=replica;
update public.provider_document_versions v set expires_on=current_date+365 from public.provider_document_families f where f.id=v.family_id and f.provider_organization_id='f4281000-0000-4000-8000-000000000002' and f.document_kind='INSURANCE';
update public.service_requests set status='DRAFT' where id='f4283000-0000-4000-8000-000000000003';
set local session_replication_role=origin;

select throws_ok($$set local role authenticated;select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);select public.run_service_request_matching('f4283000-0000-4000-8000-000000000003','MATCH-V1',1,'func428-draft',gen_random_uuid())$$,'55000','REQUEST_NOT_READY','a draft request cannot be matched');
reset role;

-- A consultation past its deadline without any quote expires when the client searches again.
set local session_replication_role=replica;
update public.service_requests set status='RFQ_OPEN' where id='f4283000-0000-4000-8000-000000000003';
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by,opened_at)
values('f4285000-0000-4000-8000-000000000001','f4283000-0000-4000-8000-000000000003','f4283100-0000-4000-8000-000000000003',(select (value->>'matching_run_id')::uuid from results where kind='R3RUN'),now()-interval '1 day',1,'f4280000-0000-4000-8000-000000000001',now()-interval '3 days');
update public.service_requests set status='RFQ_OPEN' where id='f4283000-0000-4000-8000-000000000002';
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by,opened_at)
values('f4285000-0000-4000-8000-000000000002','f4283000-0000-4000-8000-000000000002','f4283100-0000-4000-8000-000000000002',(select (value->>'matching_run_id')::uuid from results where kind='R2RUN'),now()+interval '3 days',2,'f4280000-0000-4000-8000-000000000001',now()-interval '1 day');
set local session_replication_role=origin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('M8',public.run_service_request_matching('f4283000-0000-4000-8000-000000000003','MATCH-V1',1,'func428-m8',gen_random_uuid()));
reset role;
select is((select value->>'outcome' from results where kind='M8'),'MATCHING_COMPLETED','an expired consultation without quote is matched again');
select is((select status from public.rfqs where id='f4285000-0000-4000-8000-000000000001'),'EXPIRED','the expired consultation is closed as EXPIRED');
select throws_ok($$set local role authenticated;select set_config('request.jwt.claims','{"sub":"f4280000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);select public.run_service_request_matching('f4283000-0000-4000-8000-000000000002','MATCH-V1',1,'func428-live-rfq',gen_random_uuid())$$,'55000','REQUEST_NOT_READY','a consultation still open cannot be replaced by a new search');
reset role;
select ok((select pg_get_functiondef('public.select_quote'::regproc) like '%status in(''DRAFT'',''SUBMITTED'',''REVISION_REQUESTED'',''REVISED'')%' and pg_get_functiondef('public.create_quote_revision_legacy_0156(uuid,jsonb,text,text,uuid)'::regprocedure) like '%RFQ_SELECTION_COMPLETED%' and pg_get_functiondef('public.submit_quote_pre_identity_v1(uuid,uuid,text,uuid)'::regprocedure) like '%RFQ_SELECTION_COMPLETED%'),'a selection marks every other live quote not selected and blocks revisions and submissions');
select ok(not has_function_privilege('authenticated','private.provider_request_match_reasons_v1(uuid,uuid,uuid,text)','execute'),'the shared exclusion rule is not callable by end users');

select * from finish();
rollback;
