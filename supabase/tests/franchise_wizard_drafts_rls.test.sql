begin;
set local search_path=public,extensions;
select plan(15);
-- pgTAP lives in the extensions schema; the role switches below must still reach it (rolled back).
grant usage on schema extensions to authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('a8400000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','owner-a-84w@example.invalid','',now(),'{}','{}',now(),now()),
('a8400000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','client-a-84w@example.invalid','',now(),'{}','{}',now(),now()),
('a8400000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','owner-b-84w@example.invalid','',now(),'{}','{}',now(),now()),
('a8400000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin-84w@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('b8400000-0000-4000-8000-000000000001','Franchise Runtime A SARL','Franchise Runtime A','ACTIVE','a8400000-0000-4000-8000-000000000001'),
('b8400000-0000-4000-8000-000000000002','Franchise Runtime B SARL','Franchise Runtime B','ACTIVE','a8400000-0000-4000-8000-000000000003');
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by)values
('f8400000-0000-4000-8000-000000000010','FRANCHISE_WIZARD','franchise-wizard','b8400000-0000-4000-8000-000000000001','DRAFT','a8400000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values
('c8400000-0000-4000-8000-000000000001','b8400000-0000-4000-8000-000000000001','a8400000-0000-4000-8000-000000000001','ACTIVE',now()),
('c8400000-0000-4000-8000-000000000002','b8400000-0000-4000-8000-000000000001','a8400000-0000-4000-8000-000000000002','ACTIVE',now()),
('c8400000-0000-4000-8000-000000000003','b8400000-0000-4000-8000-000000000002','a8400000-0000-4000-8000-000000000003','ACTIVE',now());
insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,created_by)values
('d8400000-0000-4000-8000-000000000001','f8400000-0000-4000-8000-000000000010','b8400000-0000-4000-8000-000000000001','STANDARD','FRANCHISEE','P84_A','ACTIVE','a8400000-0000-4000-8000-000000000001'),
('d8400000-0000-4000-8000-000000000002','f8400000-0000-4000-8000-000000000010','b8400000-0000-4000-8000-000000000002','STANDARD','FRANCHISEE','P84_B','ACTIVE','a8400000-0000-4000-8000-000000000003');
insert into public.organization_member_roles(membership_id,role_code,franchise_id)values
('c8400000-0000-4000-8000-000000000001','FRANCHISE_OWNER','d8400000-0000-4000-8000-000000000001'),
('c8400000-0000-4000-8000-000000000002','CLIENT_OWNER',null),
('c8400000-0000-4000-8000-000000000003','FRANCHISE_OWNER','d8400000-0000-4000-8000-000000000002');
insert into public.platform_user_roles(user_id,role_code)values('a8400000-0000-4000-8000-000000000004','MATRICIA_ADMIN');

-- The dedicated role now authorizes a real active, dated mandate, not a status-only franchise fixture.
set local session_replication_role=replica;
do $fixture$declare f record;t uuid;m uuid;rule uuid;begin
 select id into rule from public.franchise_economic_rule_versions where franchise_type='STANDARD'order by version desc limit 1;
 for f in select *from public.franchises where id in('d8400000-0000-4000-8000-000000000001','d8400000-0000-4000-8000-000000000002')loop
  t:=extensions.gen_random_uuid();m:=extensions.gen_random_uuid();
  insert into public.franchise_territory_versions(id,franchise_id,version,territory_code,name_fr,name_ar,scope_snapshot,effective_from,content_hash,created_by)values(t,f.id,1,f.territory_code,'Territoire de recette','نطاق الاختبار','{}',now()-interval'1 day',repeat('a',64),f.created_by);
  insert into public.franchise_mandate_versions(id,franchise_id,territory_version_id,economic_rule_version_id,version,mandate_status,rights_snapshot,obligations_snapshot,contract_snapshot,entry_fee_minor,entry_fee_mode,entry_fee_term_months,franchisee_share_bps,neoxa_share_bps,matricia_share_bps,distribution_basis,effective_from,content_hash,created_by)
  values(m,f.id,t,rule,1,'ACTIVE','{}','{}','{}',0,'EXEMPT',0,5000,2500,2500,'DISTRIBUTABLE_PROFIT',now()-interval'1 day',repeat('b',64),f.created_by);
  update public.franchises set current_mandate_version_id=m where id=f.id;
 end loop;
end$fixture$;
set local session_replication_role=origin;

-- Structure: forced RLS, no client DML, definer functions with fixed search_path.
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid='public.franchise_wizard_drafts'::regclass),'drafts force row level security');
select ok(not has_table_privilege('authenticated','public.franchise_wizard_drafts','INSERT,UPDATE,DELETE'),'clients cannot write drafts directly');
select ok(not has_function_privilege('anon','public.save_franchise_wizard_draft_v1(uuid,text,integer,jsonb,integer)','EXECUTE'),'anonymous callers cannot save drafts');
select ok((select bool_and(p.prosecdef and p.proconfig::text like '%search_path=%') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in('save_franchise_wizard_draft_v1','close_franchise_wizard_draft_v1')),'draft functions are definer with pinned search_path');

-- Owner A saves and resumes a draft.
set local role authenticated;
select set_config('request.jwt.claim.sub','a8400000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claim.role','authenticated',true);
create temp table p84w on commit drop as select public.save_franchise_wizard_draft_v1('d8400000-0000-4000-8000-000000000001','QUESTIONNAIRE',1,'{"serviceId":"s1"}'::jsonb,null) as r;
select is((select (r->>'row_version')::int from p84w),1,'ALLOW: owner creates a draft');
select is((select (public.save_franchise_wizard_draft_v1('d8400000-0000-4000-8000-000000000001','QUESTIONNAIRE',2,'{"serviceId":"s1","title":"Audit"}'::jsonb,1)->>'row_version')::int),2,'ALLOW: owner saves the next step');
select throws_ok($$select public.save_franchise_wizard_draft_v1('d8400000-0000-4000-8000-000000000001','QUESTIONNAIRE',3,'{}'::jsonb,1)$$,'PT409',null,'DENY: stale row version is a conflict');
select is((select count(*)::int from public.franchise_wizard_drafts),1,'owner reads exactly their own open draft');
select throws_ok($$select public.save_franchise_wizard_draft_v1('d8400000-0000-4000-8000-000000000002','QUESTIONNAIRE',0,'{}'::jsonb,null)$$,'42501',null,'DENY: owner cannot write in another franchise');

-- Owner B (other tenant) and a same-organization client see nothing and cannot close A's draft.
select set_config('request.jwt.claim.sub','a8400000-0000-4000-8000-000000000003',true);
select is((select count(*)::int from public.franchise_wizard_drafts),0,'DENY: other-tenant owner reads no draft');
select throws_ok(format($$select public.close_franchise_wizard_draft_v1(%L,2,'DISCARDED')$$,(select r->>'id' from p84w)),'42501',null,'DENY: other-tenant owner cannot close the draft');
select set_config('request.jwt.claim.sub','a8400000-0000-4000-8000-000000000002',true);
select throws_ok($$select public.save_franchise_wizard_draft_v1('d8400000-0000-4000-8000-000000000001','QUESTIONNAIRE',0,'{}'::jsonb,null)$$,'42501',null,'DENY: client role of the same organization has no franchise assistant');

-- Owner A discards: the draft disappears from reads and the action is audited.
select set_config('request.jwt.claim.sub','a8400000-0000-4000-8000-000000000001',true);
select is((select public.close_franchise_wizard_draft_v1((select (r->>'id')::uuid from p84w),2,'DISCARDED')->>'status'),'DISCARDED','ALLOW: owner discards the draft');
select is((select count(*)::int from public.franchise_wizard_drafts),0,'a closed draft is no longer readable');
reset role;
reset role;
select ok(
  (select bool_and(pg_get_functiondef(p.oid) like '%PT409%' and pg_get_functiondef(p.oid) not like '%40001%') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('save_franchise_wizard_draft_v1','close_franchise_wizard_draft_v1')),
  'les conflits de brouillon lèvent PT409, jamais 40001'
);
select * from finish();
rollback;
