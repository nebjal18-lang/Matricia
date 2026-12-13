begin;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='transactional-scan-fixture-0424',configured_at=clock_timestamp()where singleton;

set local search_path=public,extensions;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='TEST/RFQ-AUTHORITY-0424',configured_at=clock_timestamp()where singleton;
select plan(18);

-- RFQ-REGION-001 behavioral proof: a provider owner declares intervention regions
-- through public.declare_provider_regions (history in provider_region_versions,
-- projection in provider_match_profiles.region_codes). The real matching engine then
-- keeps the provider for a request inside a declared region and excludes it with
-- REGION_MISMATCH outside. Fixture setup and all effects are rolled back.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('f4240000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func424-client@example.invalid','',now(),'{}','{}',now(),now()),
 ('f4240000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func424-outsider@example.invalid','',now(),'{}','{}',now(),now());

insert into public.organizations(id,legal_name,display_name,status,created_by) values
 ('f4241000-0000-4000-8000-000000000001','Client rotation 155','Client rotation 155','ACTIVE','f4240000-0000-4000-8000-000000000001'),
 ('f4241000-0000-4000-8000-000000000002','Provider rotation A','Provider rotation A','ACTIVE','f4240000-0000-4000-8000-000000000001'),
 ('f4241000-0000-4000-8000-000000000003','Provider rotation B','Provider rotation B','ACTIVE','f4240000-0000-4000-8000-000000000001'),
 ('f4241000-0000-4000-8000-000000000004','Provider rotation C','Provider rotation C','ACTIVE','f4240000-0000-4000-8000-000000000001'),
 ('f4241000-0000-4000-8000-000000000005','Foreign tenant rotation 155','Foreign tenant rotation 155','ACTIVE','f4240000-0000-4000-8000-000000000002');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values
 ('f4242000-0000-4000-8000-000000000001','f4241000-0000-4000-8000-000000000001','f4240000-0000-4000-8000-000000000001','ACTIVE',now()),
 ('f4242000-0000-4000-8000-000000000002','f4241000-0000-4000-8000-000000000005','f4240000-0000-4000-8000-000000000002','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code) values
 ('f4242000-0000-4000-8000-000000000001','CLIENT_BUYER'),
 ('f4242000-0000-4000-8000-000000000002','CLIENT_BUYER');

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
 'f4241000-0000-4000-8000-000000000002'::uuid
]) provider_organization_id;

create temporary table request_fixture(sequence_number integer primary key,request_id uuid not null,request_version_id uuid not null);
insert into request_fixture values
 (1,'f4243000-0000-4000-8000-000000000001','f4243100-0000-4000-8000-000000000001'),
 (2,'f4243000-0000-4000-8000-000000000002','f4243100-0000-4000-8000-000000000002'),
 (3,'f4243000-0000-4000-8000-000000000003','f4243100-0000-4000-8000-000000000003');
grant select on provider_fixture,request_fixture to authenticated;

-- Load coherent qualification evidence while suppressing unrelated lifecycle
-- triggers. Checks remain active; the public commands below run with all guards.
set local session_replication_role=replica;
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by) values
 ('f4244100-0000-4000-8000-000000000001','REGION_424','region-424','f4241000-0000-4000-8000-000000000001','DRAFT','f4240000-0000-4000-8000-000000000001');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by) values
 ('f4244110-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','ROTATION_CAT','rotation-cat','DRAFT','f4240000-0000-4000-8000-000000000001');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by) values
 ('f4244120-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','f4244110-0000-4000-8000-000000000001','ROTATION_SUB','rotation-sub','DRAFT','f4240000-0000-4000-8000-000000000001');
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,created_by) values
 ('f4244000-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','f4244120-0000-4000-8000-000000000001','ROTATION_SERVICE','rotation-service','DRAFT','f4240000-0000-4000-8000-000000000001');
insert into public.catalog_releases(id,library_id,release_key,status,source_bundle_hash,created_by) values
 ('f4244200-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','ROTATION.155.V1','DRAFT',repeat('e',64),'f4240000-0000-4000-8000-000000000001');
insert into public.questionnaires(id,library_id,code,status,created_by) values
 ('f4244210-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','ROTATION_QUESTIONNAIRE','DRAFT','f4240000-0000-4000-8000-000000000001');
insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,change_reason,created_by) values
 ('f4244300-0000-4000-8000-000000000001','f4244210-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','f4244200-0000-4000-8000-000000000001',1,'DRAFT','Questionnaire rotation','استبيان التناوب','Questionnaire pour preuve de rotation','استبيان لإثبات التناوب','PROVIDER','1.0.0','ROTATION-V1',repeat('f',64),'Fixture rotation','f4240000-0000-4000-8000-000000000001');
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,partner_contract_status,partner_contract_expires_at,created_by)
select provider_organization_id,'VERIFIED','ACTIVE','Prestataire équivalent pour preuve de rotation',5,5,'SIGNED',now()+interval '1 year','f4240000-0000-4000-8000-000000000001' from provider_fixture;
insert into public.provider_match_profiles(provider_organization_id,company_verified,documents_valid,financial_status,quality_status,capacity_status,region_codes,partner_contract_signed)
select provider_organization_id,true,true,'OK','OK','AVAILABLE',array['ORIENTAL'],true from provider_fixture;
insert into public.provider_service_match_profiles(provider_organization_id,service_id,qualification_status,required_certifications_valid,service_fit_score,quality_score,historical_delay_score,experience_score,satisfaction_score)
select provider_organization_id,'f4244000-0000-4000-8000-000000000001','APPROVED',true,80,80,80,80,80 from provider_fixture;
insert into public.provider_company_decisions(provider_organization_id,decision_version,company_status,partner_contract_status,partner_contract_expires_at,reason,rule_version,decided_by,correlation_id)
select provider_organization_id,1,'VERIFIED','SIGNED',now()+interval '1 year','Validation équivalente','ROTATION-V1','f4240000-0000-4000-8000-000000000001',extensions.gen_random_uuid() from provider_fixture;
insert into public.provider_services(id,provider_organization_id,service_id,request_status,requested_by,requested_at)
select provider_service_id,provider_organization_id,'f4244000-0000-4000-8000-000000000001','DECIDED','f4240000-0000-4000-8000-000000000001',now() from provider_fixture;
insert into public.questionnaire_sessions(id,organization_id,actor_user_id,library_id,catalog_release_id,questionnaire_version_id,audience,locale,status,submitted_at,answer_manifest,answer_manifest_hash)
select questionnaire_session_id,provider_organization_id,'f4240000-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','f4244200-0000-4000-8000-000000000001','f4244300-0000-4000-8000-000000000001','PROVIDER','fr-MA','SUBMITTED',now(),'{}',repeat('1',64) from provider_fixture;
insert into public.provider_qualifications(id,provider_service_id,provider_organization_id,service_id)
select qualification_id,provider_service_id,provider_organization_id,'f4244000-0000-4000-8000-000000000001' from provider_fixture;
insert into public.provider_qualification_decisions(id,qualification_id,provider_organization_id,service_id,decision_version,status,questionnaire_version_id,questionnaire_session_id,score_basis_points,mandatory_checks,blocking_conditions,rationale,rule_version,effective_from,expires_at,decided_by,correlation_id)
select qualification_decision_id,qualification_id,provider_organization_id,'f4244000-0000-4000-8000-000000000001',1,'APPROVED','f4244300-0000-4000-8000-000000000001',questionnaire_session_id,8000,jsonb_build_array('IDENTITY'),'[]','Qualification équivalente','ROTATION-V1',now()-interval '1 day',now()+interval '1 year','f4240000-0000-4000-8000-000000000001',extensions.gen_random_uuid() from provider_fixture;
update public.provider_qualifications q set current_decision_id=f.qualification_decision_id from provider_fixture f where q.id=f.qualification_id;
insert into public.provider_capacity_versions(provider_organization_id,service_id,version_number,capacity_status,available_units,lead_time_days,effective_from,reason,declared_by)
select provider_organization_id,'f4244000-0000-4000-8000-000000000001',1,'AVAILABLE',5,2,now()-interval '1 day','Capacité équivalente','f4240000-0000-4000-8000-000000000001' from provider_fixture;

set local session_replication_role=origin;
insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by)
select extensions.gen_random_uuid(),f.provider_organization_id,k.kind,'ROTATION_'||k.kind,'f4240000-0000-4000-8000-000000000001'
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
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values('f4249000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','f4249000-0000-4000-8000-000000000001@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('f4249000-0000-4000-8000-000000000001','SUPER_ADMIN');
select pg_temp.seed_clean_provider_document(d.id,'f4249000-0000-4000-8000-000000000001',current_date+365)from public.provider_document_families d where d.provider_organization_id in(select provider_organization_id from provider_fixture);
create temporary sequence fixture_identity_seq;
create function pg_temp.revalidate_fixture_provider(p_org uuid,p_actor uuid)returns void language plpgsql as $$
declare snapshot jsonb;prior text:=current_setting('request.jwt.claims',true);seq text:=lpad(nextval('fixture_identity_seq')::text,9,'0');begin
 insert into public.organization_identifiers(organization_id,identifier_type,normalized_value,verification_status)values(p_org,'ICE','997155'||seq,'PENDING'),(p_org,'IF','99915501','PENDING'),(p_org,'RC','TEST-155-'||seq,'PENDING');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated','aal','aal2')::text,true);
 snapshot:=public.get_provider_identity_review_context_v1(p_org);
 perform public.revalidate_provider_identity_v1(p_org,(snapshot->>'organization_row_version')::integer,(snapshot->>'profile_row_version')::integer,snapshot->>'identity_hash',(snapshot->>'company_decision_id')::uuid,'Explicit synthetic identity review in transactional fixture',extensions.gen_random_uuid());
 perform set_config('request.jwt.claims',coalesce(prior,''),true);
exception when others then perform set_config('request.jwt.claims',coalesce(prior,''),true);raise;end$$;
select pg_temp.revalidate_fixture_provider(provider_organization_id,'f4249000-0000-4000-8000-000000000001')from provider_fixture;


set local session_replication_role=replica;
insert into public.service_requests(id,client_organization_id,library_id,service_id,questionnaire_version_id,current_version_id,status,created_by)
select request_id,'f4241000-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001','f4244000-0000-4000-8000-000000000001','f4244300-0000-4000-8000-000000000001',request_version_id,'READY','f4240000-0000-4000-8000-000000000001' from request_fixture;
insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by)
select request_version_id,request_id,'f4241000-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001',1,'Demande régionale numéro '||sequence_number,'NORMAL','MAD',jsonb_build_object('region_code',case sequence_number when 2 then 'SOUSS_MASSA' else 'CASABLANCA_SETTAT' end),true,repeat('a',64),repeat('b',64),'Fixture rotation',repeat(sequence_number::text,64),'f4240000-0000-4000-8000-000000000001' from request_fixture;
set local session_replication_role=origin;


-- Declared historical Client publication source; fiscal approvals below use
-- real commands and never update a rate or reviewed mapping directly.
set local session_replication_role=replica;
insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,sort_order,change_reason,content_hash,created_by,published_at,primary_subcategory_id,code,slug)values('f4244010-0000-4000-8000-000000000001','f4244000-0000-4000-8000-000000000001','f4244100-0000-4000-8000-000000000001',1,'PUBLISHED','Service publié REGION424','خدمة منشورة REGION424','Précondition de recette locale','شرط اختبار محلي','Référence publiée historique de recette locale','مرجع منشور تاريخي للاختبار المحلي','CONSULTING','mission','مهمة',1,'Précondition historique publiée',repeat('a',64),'f4240000-0000-4000-8000-000000000001',now()-interval'1 day','f4244120-0000-4000-8000-000000000001','REGION424_PUBLISHED','rotation155-published');
update public.catalog_services set status='PUBLISHED',current_published_version_id='f4244010-0000-4000-8000-000000000001'where id='f4244000-0000-4000-8000-000000000001';
insert into public.catalog_releases(id,library_id,release_key,status,source_bundle_hash,snapshot_hash,published_at,effective_from,created_by)values('f4244200-0000-4000-8000-000000000002','f4244100-0000-4000-8000-000000000001','REGION424.CLIENT.V1','PUBLISHED',repeat('a',64),repeat('a',64),now()-interval'1 day',now()-interval'1 day','f4240000-0000-4000-8000-000000000001');
insert into public.questionnaires(id,library_id,code,status,current_published_version_id,created_by)values('f4244210-0000-4000-8000-000000000002','f4244100-0000-4000-8000-000000000001','REGION424_CLIENT','PUBLISHED','f4244300-0000-4000-8000-000000000002','f4240000-0000-4000-8000-000000000001');
insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,translation_review_status,translation_reviewer_user_id,translation_reviewed_at,translation_review_proof_hash,translation_review_version,change_reason,created_by,published_at)values('f4244300-0000-4000-8000-000000000002','f4244210-0000-4000-8000-000000000002','f4244100-0000-4000-8000-000000000001','f4244200-0000-4000-8000-000000000002',1,'PUBLISHED','Questionnaire Client publié REGION424','استبيان العميل المنشور REGION424','Référence historique publiée de recette','مرجع تاريخي منشور للاختبار','CLIENT','2.0.0','REGION424_CLIENT',repeat('b',64),'APPROVED','f4249000-0000-4000-8000-000000000001',now()-interval'1 day',repeat('b',64),1,'Précondition historique Client publiée','f4240000-0000-4000-8000-000000000001',now()-interval'1 day');
insert into public.catalog_release_items(release_id,library_id,object_type,object_id,version_id,content_hash,sort_order)values('f4244200-0000-4000-8000-000000000002','f4244100-0000-4000-8000-000000000001','SERVICE','f4244000-0000-4000-8000-000000000001','f4244010-0000-4000-8000-000000000001',repeat('a',64),1);
set local session_replication_role=origin;
update public.service_requests set questionnaire_version_id='f4244300-0000-4000-8000-000000000002'where id in(select request_id from request_fixture);

-- Provider owner who declares regions through the public command.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('f4240000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func424-provider-owner@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values
 ('f4242000-0000-4000-8000-000000000003','f4241000-0000-4000-8000-000000000002','f4240000-0000-4000-8000-000000000003','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code) values
 ('f4242000-0000-4000-8000-000000000003','PROVIDER_OWNER');
create temporary table region_results(kind text primary key,value jsonb);
grant select,insert on region_results to authenticated;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4240000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
insert into region_results values('DECLARE',public.declare_provider_regions('f4241000-0000-4000-8000-000000000002',array['casablanca_settat',' RABAT_SALE_KENITRA '],'Zones d’intervention déclarées','func424-declare-1'));
insert into region_results values('DECLARE_REPLAY',public.declare_provider_regions('f4241000-0000-4000-8000-000000000002',array['casablanca_settat',' RABAT_SALE_KENITRA '],'Zones d’intervention déclarées','func424-declare-1'));
reset role;

select is((select value->>'outcome' from region_results where kind='DECLARE'),'PROVIDER_REGIONS_DECLARED','provider owner declares regions through the public command');
select is((select value from region_results where kind='DECLARE_REPLAY'),(select value from region_results where kind='DECLARE'),'idempotent replay returns the same declaration');
select is((select region_codes from public.provider_region_versions where provider_organization_id='f4241000-0000-4000-8000-000000000002'),array['CASABLANCA_SETTAT','RABAT_SALE_KENITRA']::text[],'one normalized history version is recorded');
select is((select region_codes from public.provider_match_profiles where provider_organization_id='f4241000-0000-4000-8000-000000000002'),array['CASABLANCA_SETTAT','RABAT_SALE_KENITRA']::text[],'matching profile projects the declared regions');
select throws_ok($$set local role authenticated;select set_config('request.jwt.claims','{"sub":"f4240000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);select public.declare_provider_regions('f4241000-0000-4000-8000-000000000002',array['ATLANTIDE'],'Région inconnue','func424-declare-bad')$$,'22023','INVALID_PROVIDER_REGIONS','an unknown region code is rejected');
reset role;
select throws_ok($$set local role authenticated;select set_config('request.jwt.claims','{"sub":"f4240000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);select public.declare_provider_regions('f4241000-0000-4000-8000-000000000002',array['ORIENTAL'],'Tentative étrangère','func424-declare-foreign')$$,'42501','PROVIDER_SCOPE_DENIED','another organization cannot declare regions for this provider');
reset role;

create temporary table region_matching(kind text primary key,value jsonb);
grant select,insert on region_matching to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4240000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into region_matching values('IN_REGION',public.run_service_request_matching('f4243000-0000-4000-8000-000000000001','MATCH-V1',1,'func424-match-in','f4249000-0000-4000-8000-000000000011'));
insert into region_matching values('OUT_REGION',public.run_service_request_matching('f4243000-0000-4000-8000-000000000002','MATCH-V1',1,'func424-match-out','f4249000-0000-4000-8000-000000000012'));
reset role;

select is((select value->>'outcome' from region_matching where kind='IN_REGION'),'MATCHING_COMPLETED','the in-region request completes matching with the provider');
select ok((select value->>'outcome' in('NO_MATCHING_PROVIDER','NO_PROVIDER_AVAILABLE') from region_matching where kind='OUT_REGION'),'the out-of-region request reports that no provider matches');
select is((select eligible from public.matching_candidates where matching_run_id=(select (value->>'matching_run_id')::uuid from region_matching where kind='IN_REGION') and provider_organization_id='f4241000-0000-4000-8000-000000000002'),true,'a request in a declared region finds the provider');
select is((select exclusion_reasons from public.matching_candidates where matching_run_id=(select (value->>'matching_run_id')::uuid from region_matching where kind='IN_REGION') and provider_organization_id='f4241000-0000-4000-8000-000000000002'),'{}'::text[],'the in-region candidate has no exclusion reason');
select is((select eligible from public.matching_candidates where matching_run_id=(select (value->>'matching_run_id')::uuid from region_matching where kind='OUT_REGION') and provider_organization_id='f4241000-0000-4000-8000-000000000002'),false,'a request outside the declared regions does not find the provider');
select ok((select 'REGION_MISMATCH'=any(exclusion_reasons) from public.matching_candidates where matching_run_id=(select (value->>'matching_run_id')::uuid from region_matching where kind='OUT_REGION') and provider_organization_id='f4241000-0000-4000-8000-000000000002'),'the out-of-region exclusion is explained as REGION_MISMATCH');
select ok((select exclusion_reasons=array['REGION_MISMATCH']::text[] from public.matching_candidates where matching_run_id=(select (value->>'matching_run_id')::uuid from region_matching where kind='OUT_REGION') and provider_organization_id='f4241000-0000-4000-8000-000000000002'),'region is the only reason the provider is excluded');
select is((select count(*) from public.audit_events where action='provider.regions.declared' and organization_id='f4241000-0000-4000-8000-000000000002'),1::bigint,'the declaration is audited once');
select is((select count(*) from public.event_outbox where event_type='ProviderRegionsDeclaredV1' and organization_id='f4241000-0000-4000-8000-000000000002'),1::bigint,'the declaration emits one outbox event');

-- One-click availability: the dashboard declares FULL through the governed capacity
-- command; a new request in a declared region then excludes the provider.
create temporary table capacity_results(kind text primary key,value jsonb);
grant select,insert on capacity_results to authenticated;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4240000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
insert into capacity_results values('FULL',public.declare_provider_capacity('f4241000-0000-4000-8000-000000000002',null,'FULL',0,2,'Changement rapide de disponibilité depuis l’accueil','f4249000-0000-4000-8000-0000000000c1'));
-- The capacity version takes effect at its declaration time; matching reads it as of the next request.
-- matricia:test-request-boundary
select set_config('request.jwt.claims','{"sub":"f4240000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into capacity_results values('MATCH_FULL',public.run_service_request_matching('f4243000-0000-4000-8000-000000000003','MATCH-V1',1,'func424-match-full','f4249000-0000-4000-8000-000000000013'));
reset role;
select is((select value->>'capacity_status' from capacity_results where kind='FULL'),'FULL','the provider declares itself full through the capacity command');
select is((select capacity_status from public.provider_match_profiles where provider_organization_id='f4241000-0000-4000-8000-000000000002'),'FULL','the matching profile reflects the full status');
select ok((select not eligible and 'CAPACITY_UNAVAILABLE'=any(exclusion_reasons) and not ('REGION_MISMATCH'=any(exclusion_reasons)) from public.matching_candidates where matching_run_id=(select (value->>'matching_run_id')::uuid from capacity_results where kind='MATCH_FULL') and provider_organization_id='f4241000-0000-4000-8000-000000000002'),'a full provider in a declared region no longer receives new requests');

select * from finish();
rollback;
