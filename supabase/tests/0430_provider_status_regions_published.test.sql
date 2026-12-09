begin;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='transactional-scan-fixture-0430',configured_at=clock_timestamp()where singleton;

set local search_path=public,extensions;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='TEST/RFQ-AUTHORITY-0430',configured_at=clock_timestamp()where singleton;
select plan(12);

-- Audit 2026-12-07 behavioral proof: the provider-wide status follows every global restriction still
-- in force, only published services can be requested, and request versions carry an official region.
-- Fixture setup and effects roll back.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('f4300000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func430-client@example.invalid','',now(),'{}','{}',now(),now()),
 ('f4300000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func430-outsider@example.invalid','',now(),'{}','{}',now(),now());

insert into public.organizations(id,legal_name,display_name,status,created_by) values
 ('f4301000-0000-4000-8000-000000000001','Client rotation 155','Client rotation 155','ACTIVE','f4300000-0000-4000-8000-000000000001'),
 ('f4301000-0000-4000-8000-000000000002','Provider rotation A','Provider rotation A','ACTIVE','f4300000-0000-4000-8000-000000000001'),
 ('f4301000-0000-4000-8000-000000000003','Provider rotation B','Provider rotation B','ACTIVE','f4300000-0000-4000-8000-000000000001'),
 ('f4301000-0000-4000-8000-000000000004','Provider rotation C','Provider rotation C','ACTIVE','f4300000-0000-4000-8000-000000000001'),
 ('f4301000-0000-4000-8000-000000000005','Foreign tenant rotation 155','Foreign tenant rotation 155','ACTIVE','f4300000-0000-4000-8000-000000000002');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values
 ('f4302000-0000-4000-8000-000000000001','f4301000-0000-4000-8000-000000000001','f4300000-0000-4000-8000-000000000001','ACTIVE',now()),
 ('f4302000-0000-4000-8000-000000000002','f4301000-0000-4000-8000-000000000005','f4300000-0000-4000-8000-000000000002','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code) values
 ('f4302000-0000-4000-8000-000000000001','CLIENT_BUYER'),
 ('f4302000-0000-4000-8000-000000000002','CLIENT_BUYER');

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
 'f4301000-0000-4000-8000-000000000002'::uuid
]) provider_organization_id;

create temporary table request_fixture(sequence_number integer primary key,request_id uuid not null,request_version_id uuid not null);
insert into request_fixture values
 (1,'f4303000-0000-4000-8000-000000000001','f4303100-0000-4000-8000-000000000001'),
 (2,'f4303000-0000-4000-8000-000000000002','f4303100-0000-4000-8000-000000000002'),
 (3,'f4303000-0000-4000-8000-000000000003','f4303100-0000-4000-8000-000000000003');
grant select on provider_fixture,request_fixture to authenticated;

-- Load coherent qualification evidence while suppressing unrelated lifecycle
-- triggers. Checks remain active; the public commands below run with all guards.
set local session_replication_role=replica;
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by) values
 ('f4304100-0000-4000-8000-000000000001','REGION_430','region-430','f4301000-0000-4000-8000-000000000001','DRAFT','f4300000-0000-4000-8000-000000000001');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by) values
 ('f4304110-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','ROTATION_CAT','rotation-cat','DRAFT','f4300000-0000-4000-8000-000000000001');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by) values
 ('f4304120-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','f4304110-0000-4000-8000-000000000001','ROTATION_SUB','rotation-sub','DRAFT','f4300000-0000-4000-8000-000000000001');
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,created_by) values
 ('f4304000-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','f4304120-0000-4000-8000-000000000001','ROTATION_SERVICE','rotation-service','DRAFT','f4300000-0000-4000-8000-000000000001'),
 -- Own published and archived services, so the request guard does not depend on an imported catalogue.
 ('f4304000-0000-4000-8000-000000000002','f4304100-0000-4000-8000-000000000001','f4304120-0000-4000-8000-000000000001','REQUEST_430_PUBLISHED','request-430-published','PUBLISHED','f4300000-0000-4000-8000-000000000001'),
 ('f4304000-0000-4000-8000-000000000003','f4304100-0000-4000-8000-000000000001','f4304120-0000-4000-8000-000000000001','REQUEST_430_ARCHIVED','request-430-archived','ARCHIVED','f4300000-0000-4000-8000-000000000001');
insert into public.catalog_releases(id,library_id,release_key,status,source_bundle_hash,created_by) values
 ('f4304200-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','ROTATION.430.V1','DRAFT',repeat('e',64),'f4300000-0000-4000-8000-000000000001');
insert into public.questionnaires(id,library_id,code,status,created_by) values
 ('f4304210-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','ROTATION_QUESTIONNAIRE','DRAFT','f4300000-0000-4000-8000-000000000001');
insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,change_reason,created_by) values
 ('f4304300-0000-4000-8000-000000000001','f4304210-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','f4304200-0000-4000-8000-000000000001',1,'DRAFT','Questionnaire rotation','استبيان التناوب','Questionnaire pour preuve de rotation','استبيان لإثبات التناوب','PROVIDER','1.0.0','ROTATION-V1',repeat('f',64),'Fixture rotation','f4300000-0000-4000-8000-000000000001');
insert into public.provider_profiles(provider_organization_id,company_status,overall_status,activity_summary,team_size,years_experience,partner_contract_status,partner_contract_expires_at,created_by)
select provider_organization_id,'VERIFIED','ACTIVE','Prestataire équivalent pour preuve de rotation',5,5,'SIGNED',now()+interval '1 year','f4300000-0000-4000-8000-000000000001' from provider_fixture;
insert into public.provider_match_profiles(provider_organization_id,company_verified,documents_valid,financial_status,quality_status,capacity_status,region_codes,partner_contract_signed)
select provider_organization_id,true,true,'OK','OK','AVAILABLE',array['ORIENTAL'],true from provider_fixture;
insert into public.provider_service_match_profiles(provider_organization_id,service_id,qualification_status,required_certifications_valid,service_fit_score,quality_score,historical_delay_score,experience_score,satisfaction_score)
select provider_organization_id,'f4304000-0000-4000-8000-000000000001','APPROVED',true,80,80,80,80,80 from provider_fixture;
insert into public.provider_company_decisions(provider_organization_id,decision_version,company_status,partner_contract_status,partner_contract_expires_at,reason,rule_version,decided_by,correlation_id)
select provider_organization_id,1,'VERIFIED','SIGNED',now()+interval '1 year','Validation équivalente','ROTATION-V1','f4300000-0000-4000-8000-000000000001',extensions.gen_random_uuid() from provider_fixture;
insert into public.provider_services(id,provider_organization_id,service_id,request_status,requested_by,requested_at)
select provider_service_id,provider_organization_id,'f4304000-0000-4000-8000-000000000001','DECIDED','f4300000-0000-4000-8000-000000000001',now() from provider_fixture;
insert into public.questionnaire_sessions(id,organization_id,actor_user_id,library_id,catalog_release_id,questionnaire_version_id,audience,locale,status,submitted_at,answer_manifest,answer_manifest_hash)
select questionnaire_session_id,provider_organization_id,'f4300000-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','f4304200-0000-4000-8000-000000000001','f4304300-0000-4000-8000-000000000001','PROVIDER','fr-MA','SUBMITTED',now(),'{}',repeat('1',64) from provider_fixture;
insert into public.provider_qualifications(id,provider_service_id,provider_organization_id,service_id)
select qualification_id,provider_service_id,provider_organization_id,'f4304000-0000-4000-8000-000000000001' from provider_fixture;
insert into public.provider_qualification_decisions(id,qualification_id,provider_organization_id,service_id,decision_version,status,questionnaire_version_id,questionnaire_session_id,score_basis_points,mandatory_checks,blocking_conditions,rationale,rule_version,effective_from,expires_at,decided_by,correlation_id)
select qualification_decision_id,qualification_id,provider_organization_id,'f4304000-0000-4000-8000-000000000001',1,'APPROVED','f4304300-0000-4000-8000-000000000001',questionnaire_session_id,8000,jsonb_build_array('IDENTITY'),'[]','Qualification équivalente','ROTATION-V1',now()-interval '1 day',now()+interval '1 year','f4300000-0000-4000-8000-000000000001',extensions.gen_random_uuid() from provider_fixture;
update public.provider_qualifications q set current_decision_id=f.qualification_decision_id from provider_fixture f where q.id=f.qualification_id;
insert into public.provider_capacity_versions(provider_organization_id,service_id,version_number,capacity_status,available_units,lead_time_days,effective_from,reason,declared_by)
select provider_organization_id,'f4304000-0000-4000-8000-000000000001',1,'AVAILABLE',5,2,now()-interval '1 day','Capacité équivalente','f4300000-0000-4000-8000-000000000001' from provider_fixture;

set local session_replication_role=origin;
insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by)
select extensions.gen_random_uuid(),f.provider_organization_id,k.kind,'ROTATION_'||k.kind,'f4300000-0000-4000-8000-000000000001'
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
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values('f4309000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','f4309000-0000-4000-8000-000000000001@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('f4309000-0000-4000-8000-000000000001','SUPER_ADMIN');
select pg_temp.seed_clean_provider_document(d.id,'f4309000-0000-4000-8000-000000000001',current_date+365)from public.provider_document_families d where d.provider_organization_id in(select provider_organization_id from provider_fixture);
create temporary sequence fixture_identity_seq;
create function pg_temp.revalidate_fixture_provider(p_org uuid,p_actor uuid)returns void language plpgsql as $$
declare snapshot jsonb;prior text:=current_setting('request.jwt.claims',true);seq text:=lpad(nextval('fixture_identity_seq')::text,9,'0');begin
 insert into public.organization_identifiers(organization_id,identifier_type,normalized_value,verification_status)values(p_org,'ICE','997155'||seq,'PENDING'),(p_org,'IF','99915501','PENDING'),(p_org,'RC','TEST-155-'||seq,'PENDING');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated','aal','aal2')::text,true);
 snapshot:=public.get_provider_identity_review_context_v1(p_org);
 perform public.revalidate_provider_identity_v1(p_org,(snapshot->>'organization_row_version')::integer,(snapshot->>'profile_row_version')::integer,snapshot->>'identity_hash',(snapshot->>'company_decision_id')::uuid,'Explicit synthetic identity review in transactional fixture',extensions.gen_random_uuid());
 perform set_config('request.jwt.claims',coalesce(prior,''),true);
exception when others then perform set_config('request.jwt.claims',coalesce(prior,''),true);raise;end$$;
select pg_temp.revalidate_fixture_provider(provider_organization_id,'f4309000-0000-4000-8000-000000000001')from provider_fixture;


set local session_replication_role=replica;
insert into public.service_requests(id,client_organization_id,library_id,service_id,questionnaire_version_id,current_version_id,status,created_by)
select request_id,'f4301000-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001','f4304000-0000-4000-8000-000000000001','f4304300-0000-4000-8000-000000000001',request_version_id,'READY','f4300000-0000-4000-8000-000000000001' from request_fixture;
insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by)
select request_version_id,request_id,'f4301000-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001',1,'Demande régionale numéro '||sequence_number,'NORMAL','MAD',jsonb_build_object('region_code',case sequence_number when 2 then 'SOUSS_MASSA' else 'CASABLANCA_SETTAT' end),true,repeat('a',64),repeat('b',64),'Fixture rotation',repeat(sequence_number::text,64),'f4300000-0000-4000-8000-000000000001' from request_fixture;
set local session_replication_role=origin;


-- Declared historical Client publication source; fiscal approvals below use
-- real commands and never update a rate or reviewed mapping directly.
set local session_replication_role=replica;
insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,sort_order,change_reason,content_hash,created_by,published_at,primary_subcategory_id,code,slug)values('f4304010-0000-4000-8000-000000000001','f4304000-0000-4000-8000-000000000001','f4304100-0000-4000-8000-000000000001',1,'PUBLISHED','Service publié REGION430','خدمة منشورة REGION430','Précondition de recette locale','شرط اختبار محلي','Référence publiée historique de recette locale','مرجع منشور تاريخي للاختبار المحلي','CONSULTING','mission','مهمة',1,'Précondition historique publiée',repeat('a',64),'f4300000-0000-4000-8000-000000000001',now()-interval'1 day','f4304120-0000-4000-8000-000000000001','REGION430_PUBLISHED','rotation430-published');
update public.catalog_services set status='PUBLISHED',current_published_version_id='f4304010-0000-4000-8000-000000000001'where id='f4304000-0000-4000-8000-000000000001';
insert into public.catalog_releases(id,library_id,release_key,status,source_bundle_hash,snapshot_hash,published_at,effective_from,created_by)values('f4304200-0000-4000-8000-000000000002','f4304100-0000-4000-8000-000000000001','REGION430.CLIENT.V1','PUBLISHED',repeat('a',64),repeat('a',64),now()-interval'1 day',now()-interval'1 day','f4300000-0000-4000-8000-000000000001');
insert into public.questionnaires(id,library_id,code,status,current_published_version_id,created_by)values('f4304210-0000-4000-8000-000000000002','f4304100-0000-4000-8000-000000000001','REGION430_CLIENT','PUBLISHED','f4304300-0000-4000-8000-000000000002','f4300000-0000-4000-8000-000000000001');
insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,translation_review_status,translation_reviewer_user_id,translation_reviewed_at,translation_review_proof_hash,translation_review_version,change_reason,created_by,published_at)values('f4304300-0000-4000-8000-000000000002','f4304210-0000-4000-8000-000000000002','f4304100-0000-4000-8000-000000000001','f4304200-0000-4000-8000-000000000002',1,'PUBLISHED','Questionnaire Client publié REGION430','استبيان العميل المنشور REGION430','Référence historique publiée de recette','مرجع تاريخي منشور للاختبار','CLIENT','2.0.0','REGION430_CLIENT',repeat('b',64),'APPROVED','f4309000-0000-4000-8000-000000000001',now()-interval'1 day',repeat('b',64),1,'Précondition historique Client publiée','f4300000-0000-4000-8000-000000000001',now()-interval'1 day');
insert into public.catalog_release_items(release_id,library_id,object_type,object_id,version_id,content_hash,sort_order)values('f4304200-0000-4000-8000-000000000002','f4304100-0000-4000-8000-000000000001','SERVICE','f4304000-0000-4000-8000-000000000001','f4304010-0000-4000-8000-000000000001',repeat('a',64),1);
set local session_replication_role=origin;
update public.service_requests set questionnaire_version_id='f4304300-0000-4000-8000-000000000002'where id in(select request_id from request_fixture);

-- Provider owner who declares regions through the public command.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
 ('f4300000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','func430-provider-owner@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) values
 ('f4302000-0000-4000-8000-000000000003','f4301000-0000-4000-8000-000000000002','f4300000-0000-4000-8000-000000000003','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code) values
 ('f4302000-0000-4000-8000-000000000003','PROVIDER_OWNER');

create temporary table results(kind text primary key,value jsonb);
grant select,insert on results to authenticated;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4309000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('SUSPEND',public.decide_provider_restriction('f4301000-0000-4000-8000-000000000002',null,'SUSPENSION','IMPOSED','Décision de restriction de recette','[{"type":"TEST","id":"430"}]'::jsonb,'AUDIT-430','func430-suspend'));
insert into results values('FIN_IMPOSE',public.decide_provider_restriction('f4301000-0000-4000-8000-000000000002',null,'FINANCIAL','IMPOSED','Décision de restriction de recette','[{"type":"TEST","id":"430"}]'::jsonb,'AUDIT-430','func430-fin_impose'));
reset role;
select is((select overall_status from public.provider_profiles where provider_organization_id='f4301000-0000-4000-8000-000000000002'),'SUSPENDED','a financial restriction does not downgrade an active suspension');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4309000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('FIN_LIFT',public.decide_provider_restriction('f4301000-0000-4000-8000-000000000002',null,'FINANCIAL','LIFTED','Décision de restriction de recette','[{"type":"TEST","id":"430"}]'::jsonb,'AUDIT-430','func430-fin_lift'));
reset role;
select is((select overall_status from public.provider_profiles where provider_organization_id='f4301000-0000-4000-8000-000000000002'),'SUSPENDED','lifting the financial restriction keeps the suspension in force');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4309000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('FIN_AGAIN',public.decide_provider_restriction('f4301000-0000-4000-8000-000000000002',null,'FINANCIAL','IMPOSED','Décision de restriction de recette','[{"type":"TEST","id":"430"}]'::jsonb,'AUDIT-430','func430-fin_again'));
insert into results values('SUSPEND_LIFT',public.decide_provider_restriction('f4301000-0000-4000-8000-000000000002',null,'SUSPENSION','LIFTED','Décision de restriction de recette','[{"type":"TEST","id":"430"}]'::jsonb,'AUDIT-430','func430-suspend_lift'));
reset role;
select is((select overall_status from public.provider_profiles where provider_organization_id='f4301000-0000-4000-8000-000000000002'),'FINANCIAL_RESTRICTED','lifting the suspension reveals the financial restriction still in force');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4309000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
insert into results values('FIN_LIFT_AGAIN',public.decide_provider_restriction('f4301000-0000-4000-8000-000000000002',null,'FINANCIAL','LIFTED','Décision de restriction de recette','[{"type":"TEST","id":"430"}]'::jsonb,'AUDIT-430','func430-fin_lift_again'));
reset role;
select is((select overall_status from public.provider_profiles where provider_organization_id='f4301000-0000-4000-8000-000000000002'),'QUALIFICATION_IN_PROGRESS','with no global restriction left the provider returns to qualification');

set local session_replication_role=replica;
update public.provider_profiles set overall_status='ACTIVE' where provider_organization_id='f4301000-0000-4000-8000-000000000002';
set local session_replication_role=origin;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"f4300000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);
insert into results values('REQUEST',public.request_provider_service('f4301000-0000-4000-8000-000000000002','f4304000-0000-4000-8000-000000000002'::uuid,'func430-request',gen_random_uuid()));
reset role;
select is((select value->>'outcome' from results where kind='REQUEST'),'PROVIDER_SERVICE_REQUESTED','a published service can be requested');
select is((select overall_status from public.provider_profiles where provider_organization_id='f4301000-0000-4000-8000-000000000002'),'ACTIVE','requesting another service keeps an active provider active');
select throws_ok($$set local role authenticated;select set_config('request.jwt.claims','{"sub":"f4300000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}',true);select public.request_provider_service('f4301000-0000-4000-8000-000000000002','f4304000-0000-4000-8000-000000000003'::uuid,'func430-archived',gen_random_uuid())$$,'22023','SERVICE_NOT_AVAILABLE','an archived service cannot be requested');
reset role;
select ok(pg_get_functiondef('public.request_provider_service(uuid,uuid,text,uuid)'::regprocedure) like '%s.status=''PUBLISHED''%','only published services pass the request guard');

-- Request versions carry an official region code or none.
create temporary table region_probe as select * from public.service_request_versions where request_id='f4303000-0000-4000-8000-000000000001' order by version_number desc limit 1;
update region_probe set id=gen_random_uuid(),version_number=version_number+100,required_quote_data=jsonb_set(required_quote_data,'{region_code}','"CASABLANCA"');
select throws_ok($$insert into public.service_request_versions select * from region_probe$$,'22023','INVALID_REQUEST_REGION','a region outside the official list is refused');
update region_probe set required_quote_data=jsonb_set(required_quote_data,'{region_code}','"CASABLANCA_SETTAT"');
select lives_ok($$insert into public.service_request_versions select * from region_probe$$,'an official region is accepted');
update region_probe set id=gen_random_uuid(),version_number=version_number+1,required_quote_data=required_quote_data-'region_code';
select lives_ok($$insert into public.service_request_versions select * from region_probe$$,'a version without region stays possible until the information is completed');
select ok(not has_function_privilege('authenticated','private.guard_service_request_region_v1()','execute'),'the region guard is not callable by end users');

select * from finish();
rollback;
