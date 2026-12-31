begin;
select plan(10);
set local statement_timeout = '30s';
set local search_path = pg_catalog, public, extensions;

create temp table fx on commit drop as
select extensions.gen_random_uuid() as owner_a, extensions.gen_random_uuid() as reviewer, extensions.gen_random_uuid() as auditor,
       extensions.gen_random_uuid() as session_owner, extensions.gen_random_uuid() as session_reviewer, extensions.gen_random_uuid() as session_auditor,
       extensions.gen_random_uuid() as org_a, extensions.gen_random_uuid() as membership_a, extensions.gen_random_uuid() as compliance_case,
       extensions.gen_random_uuid() as policy_id, extensions.gen_random_uuid() as clean_doc, extensions.gen_random_uuid() as waiting_doc,
       extensions.gen_random_uuid() as scan_id;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
select x.id,'00000000-0000-0000-0000-000000000000'::uuid,'authenticated','authenticated','doc0471-'||x.id||'@example.invalid','',now(),'{}','{}',now(),now()
from fx, lateral (values (fx.owner_a),(fx.reviewer),(fx.auditor)) x(id);
insert into auth.sessions(id,user_id,created_at,updated_at,aal,not_after)
select x.sid,x.uid,now(),now(),x.aal::auth.aal_level,now()+interval '1 hour'
from fx, lateral (values (fx.session_owner,fx.owner_a,'aal1'),(fx.session_reviewer,fx.reviewer,'aal2'),(fx.session_auditor,fx.auditor,'aal2')) x(sid,uid,aal);
insert into public.organizations(id,legal_name,display_name,status,created_by) select org_a,'DOC0471 Tenant','DOC0471 Tenant','ACTIVE',owner_a from fx;
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at) select membership_a,org_a,owner_a,'ACTIVE',now() from fx;
insert into public.organization_member_roles(membership_id,role_code,granted_by) select membership_a,'CLIENT_OWNER',owner_a from fx;
insert into public.platform_user_roles(user_id,role_code,granted_by) select reviewer,'COMPLIANCE_MANAGER',reviewer from fx;
insert into public.platform_user_roles(user_id,role_code,granted_by) select auditor,'READ_ONLY_AUDITOR',reviewer from fx;
insert into public.client_compliance_cases(id,organization_id,status,created_by) select compliance_case,org_a,'PROFILE_IN_PROGRESS',owner_a from fx;
insert into public.client_document_policy_versions(id,document_type,version,allowed_file_types,max_size_bytes,status,effective_from)
select policy_id,'REGISTRATION_DOCUMENT',(select coalesce(max(version),0)+1 from public.client_document_policy_versions where document_type='REGISTRATION_DOCUMENT'),
  '[{"extension":"pdf","mime":"application/pdf"}]'::jsonb,10485760,'DRAFT',now() from fx;
insert into public.client_compliance_documents(id,compliance_case_id,organization_id,document_type,version,policy_version_id,document_number,issuer,issued_on,
  original_file_name,file_extension,declared_mime_type,declared_size_bytes,declared_sha256,storage_bucket,storage_object_path,detected_mime_type,detected_size_bytes,status,uploaded_at,created_by)
select x.id,fx.compliance_case,fx.org_a,'REGISTRATION_DOCUMENT',x.version,fx.policy_id,'DOC0471-'||x.version,'Greffe',current_date,
  'piece-'||x.version||'.pdf','pdf','application/pdf',128,repeat('a',64),'client-compliance',fx.org_a||'/'||fx.compliance_case||'/'||x.id||'.pdf','application/pdf',128,'PENDING_REVIEW',now(),fx.owner_a
from fx, lateral (values (fx.clean_doc,1),(fx.waiting_doc,2)) x(id,version);
insert into private.client_document_scan_results(id,document_id,organization_id,sequence,result,engine_code,engine_version,computed_sha256,detected_mime_type,detected_size_bytes,scanner_principal,correlation_id)
select scan_id,clean_doc,org_a,1,'CLEAN','TEST_SCANNER','DOC0471',repeat('a',64),'application/pdf',128,'SUPABASE_SERVICE_ROLE',extensions.gen_random_uuid() from fx;
update public.client_compliance_documents set scan_status='CLEAN',current_scan_result_id=(select scan_id from fx),scanned_at=now() where id=(select clean_doc from fx);

create function pg_temp.act_as(p_user uuid, p_session uuid, p_aal text) returns void language sql as $$
  select set_config('request.jwt.claim.sub',p_user::text,true),set_config('request.jwt.claim.role','authenticated',true),
    set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal,'session_id',p_session)::text,true);
$$;

select ok(not has_function_privilege('anon','public.authorize_admin_client_document_v1(uuid)','execute'),'anonymous visitors cannot call it');
select ok((select prosecdef and proconfig::text like '%search_path=pg_catalog%' from pg_proc where oid='public.authorize_admin_client_document_v1(uuid)'::regprocedure),'definer rights with a pinned search path');

-- Runs one opening as the signed-in user, under row security, and gives back the file name or the refusal.
create function pg_temp.attempt(p_function text, p_document uuid) returns text language plpgsql as $$
declare result jsonb;
begin
  perform set_config('role','authenticated',true);
  execute format('select public.%I(%L)',p_function,p_document) into result;
  perform set_config('role','none',true);
  return result->>'file_name';
exception when insufficient_privilege then return sqlerrm;
end $$;

select pg_temp.act_as(reviewer,session_reviewer,'aal2') from fx;
select is(pg_temp.attempt('authorize_admin_client_document_v1',clean_doc),'piece-1.pdf','the reviewer opens a document that is still waiting for a decision') from fx;
select is(pg_temp.attempt('authorize_admin_client_document_v1',waiting_doc),'CLIENT_DOCUMENT_DENIED','a file that has not been scanned stays closed') from fx;
select is(pg_temp.attempt('authorize_admin_client_document_v1',extensions.gen_random_uuid()),'CLIENT_DOCUMENT_DENIED','an unknown document gives the same answer');
select is(pg_temp.attempt('authorize_client_bound_document',clean_doc),'CLIENT_DOCUMENT_DENIED','the client rule did not change for the reviewer') from fx;
select pg_temp.act_as(reviewer,session_reviewer,'aal1') from fx;
select is(pg_temp.attempt('authorize_admin_client_document_v1',clean_doc),'CLIENT_DOCUMENT_DENIED','no strong authentication, no document') from fx;
select pg_temp.act_as(auditor,session_auditor,'aal2') from fx;
select is(pg_temp.attempt('authorize_admin_client_document_v1',clean_doc),'CLIENT_DOCUMENT_DENIED','the auditor does not decide and does not open') from fx;
select pg_temp.act_as(owner_a,session_owner,'aal1') from fx;
select is(pg_temp.attempt('authorize_admin_client_document_v1',clean_doc),'CLIENT_DOCUMENT_DENIED','a client never uses the reviewer grant') from fx;
select is((select count(*)::int from public.audit_events a, fx where a.resource_id=fx.clean_doc::text and a.action='client.document.opened_by_reviewer' and a.actor_user_id=fx.reviewer),1,'each opening is audited once');
select * from finish();
rollback;
