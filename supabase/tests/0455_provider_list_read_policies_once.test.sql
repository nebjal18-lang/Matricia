begin;
set local search_path=public,extensions;
update private.admin_execution_environment_v1 set environment='DEVELOPMENT',configuration_reference='transactional-fixture-0455',configured_at=clock_timestamp() where singleton;
select plan(8);
grant usage on schema extensions to authenticated;
grant execute on all functions in schema extensions to authenticated;

-- The role check must stay in a scalar sub-query, so that it runs once per statement and not once per row.
select is((select count(*)::int from pg_policies where schemaname='public' and policyname in ('audit_events_central_read','provider_document_families_scoped_read','provider_document_versions_scoped_read','provider_document_scan_scoped_read') and qual ~ 'SELECT private\.has_platform_role'),4,'the four role checks are evaluated once per statement');
select is((select count(*)::int from pg_policies where schemaname='public' and policyname in ('provider_finance_legal_family_read','provider_finance_legal_version_read','provider_finance_legal_scan_read') and qual ~ 'SELECT private\.provider_billing_legal_reviewer_v1'),3,'the three finance reviewer checks are evaluated once per statement');
select is((select count(*)::int from pg_policies where schemaname='public' and tablename in ('audit_events','provider_document_families','provider_document_versions','provider_document_scan_jobs') and cmd<>'SELECT'),0,'these tables gained no write rule');

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('55550000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','owner-455@example.invalid','',now(),'{}','{}',now(),now()),
('55550000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','stranger-455@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('55551000-0000-4000-8000-000000000001','Provider 455','Provider 455','ACTIVE','55550000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values
('55551100-0000-4000-8000-000000000001','55551000-0000-4000-8000-000000000001','55550000-0000-4000-8000-000000000001','ACTIVE',now());
insert into public.provider_profiles(provider_organization_id,activity_summary,team_size,years_experience,created_by)values('55551000-0000-4000-8000-000000000001','Prestataire fixture 455',2,3,'55550000-0000-4000-8000-000000000001');
insert into public.provider_document_families(id,provider_organization_id,document_kind,code,created_by)values
('55552000-0000-4000-8000-000000000001','55551000-0000-4000-8000-000000000001','LEGAL','RC_455','55550000-0000-4000-8000-000000000001');

set local role authenticated;
set local request.jwt.claims='{"sub":"55550000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}';
select is((select count(*)::int from public.provider_document_families where id='55552000-0000-4000-8000-000000000001'),1,'the owning organisation still reads its document');
set local request.jwt.claims='{"sub":"55550000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select is((select count(*)::int from public.provider_document_families),0,'another account reads no document family');
select is((select count(*)::int from public.provider_document_versions),0,'another account reads no document version');
select is((select count(storage_object_path)::int from public.provider_document_scan_jobs),0,'another account reads no scan job');
select is((select count(*)::int from public.audit_events),0,'another account reads no audit event');

reset role;
select * from finish();
rollback;
