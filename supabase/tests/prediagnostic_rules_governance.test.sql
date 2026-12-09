begin;
set local search_path=public,extensions;
select plan(20);
-- pgTAP lives in the extensions schema; the role switches below must still reach it (rolled back).
grant usage on schema extensions to anon,authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('a9300000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','library-gov@example.invalid','',now(),'{}','{}',now(),now()),
('a9300000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','admin-gov@example.invalid','',now(),'{}','{}',now(),now()),
('a9300000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','auditor-gov@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values
('a9300000-0000-4000-8000-000000000001','LIBRARY_MANAGER'),
('a9300000-0000-4000-8000-000000000002','MATRICIA_ADMIN'),
('a9300000-0000-4000-8000-000000000003','READ_ONLY_AUDITOR');
-- A freshly reset database holds no imported catalogue: provide only the services that the
-- published version 1 names and that are absent, so proposals pass the unknown-service guard.
set local session_replication_role=replica;
insert into public.organizations(id,legal_name,display_name,status,created_by)
values('a9310000-0000-4000-8000-000000000001','Gouvernance Règles SARL','Gouvernance Règles','ACTIVE','a9300000-0000-4000-8000-000000000002');
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by)
values('a9330000-0000-4000-8000-000000000001','RULES_930','rules-930','a9310000-0000-4000-8000-000000000001','PUBLISHED','a9300000-0000-4000-8000-000000000002');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by)
values('a9330000-0000-4000-8000-000000000003','a9330000-0000-4000-8000-000000000001','RULES_930_CAT','rules-930-cat','PUBLISHED','a9300000-0000-4000-8000-000000000002');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by)
values('a9330000-0000-4000-8000-000000000002','a9330000-0000-4000-8000-000000000001','a9330000-0000-4000-8000-000000000003','RULES_930_SUB','rules-930-sub','PUBLISHED','a9300000-0000-4000-8000-000000000002');
insert into public.catalog_services(library_id,primary_subcategory_id,code,slug,status,created_by)
select 'a9330000-0000-4000-8000-000000000001','a9330000-0000-4000-8000-000000000002',u.code,'rules-930-'||lower(regexp_replace(u.code,'[^A-Za-z0-9]+','-','g')),'PUBLISHED','a9300000-0000-4000-8000-000000000002'
from unnest(private.prediagnostic_unknown_services_v1((select rules from public.prediagnostic_rule_versions where version=1)))u(code);
set local session_replication_role=origin;

create function pg_temp.act(p_user uuid,p_aal text default 'aal2') returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user::text,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal',p_aal)::text,true);
 select null::void;
$$;
-- Earlier local runs may have left decided versions: the next version is computed, never assumed.
create function pg_temp.next_number(p_offset int default 1) returns int language sql as $$ select max(version)+p_offset from public.prediagnostic_rule_versions $$;
create function pg_temp.live_number() returns int language sql as $$ select (public.get_prediagnostic_rules_v1()->>'version')::int $$;
-- Next version = published version 1 with one threshold changed and the version number bumped.
create function pg_temp.next_rules(p_offset int default 1) returns jsonb language sql as $$
 select jsonb_set(jsonb_set(rules,'{version}',to_jsonb(pg_temp.next_number(p_offset))),'{thresholds,maxQuestions}','14')
 from public.prediagnostic_rule_versions where version=1
$$;
create temporary table proposed(version int) on commit drop;
grant all on proposed to authenticated;
create function pg_temp.propose(p_rules jsonb,p_key text default repeat('a',64)) returns jsonb language sql as $$
 select public.propose_prediagnostic_rule_version(p_rules,statement_timestamp(),'Seuil de questions relevé après mesure.',p_key)
$$;
create function pg_temp.decide(p_id uuid,p_decision text,p_key text default repeat('b',64)) returns jsonb language sql as $$
 select public.decide_prediagnostic_rule_version(p_id,p_decision,'Contrôlé au simulateur sur les sept domaines.',case when p_decision='APPROVED' then statement_timestamp() end,p_key)
$$;

select has_function('public','propose_prediagnostic_rule_version',array['jsonb','timestamp with time zone','text','text','uuid'],'proposal contract exists');
select has_function('public','decide_prediagnostic_rule_version',array['uuid','text','text','timestamp with time zone','text','uuid'],'decision contract exists');
select ok(not has_function_privilege('anon','public.propose_prediagnostic_rule_version(jsonb,timestamptz,text,text,uuid)','EXECUTE'),'a visitor cannot propose');
select ok(not has_function_privilege('authenticated','private.prediagnostic_rules_governor_v1(uuid)','EXECUTE'),'the role check stays private');

set local role authenticated;
select pg_temp.act('a9300000-0000-4000-8000-000000000003');
select throws_ok($$select pg_temp.propose(pg_temp.next_rules())$$,'42501',null,'a read-only auditor cannot propose');
select pg_temp.act('a9300000-0000-4000-8000-000000000001','aal1');
select throws_ok($$select pg_temp.propose(pg_temp.next_rules())$$,'42501',null,'proposing requires MFA');
select pg_temp.act('a9300000-0000-4000-8000-000000000001');
select throws_ok($$select pg_temp.propose(pg_temp.next_rules(2))$$,'PT409',null,'a version must follow the latest one');
select throws_ok($$select pg_temp.propose(jsonb_set(pg_temp.next_rules(),'{domains,0,questions,0,options,0,effects,0,service}','"XX-UNKNOWN"'))$$,'22023',null,'a version may only reference catalogue services');
select throws_ok($$select pg_temp.propose(jsonb_set(pg_temp.next_rules(),'{thresholds,maxQuestions}','99'))$$,'22023',null,'thresholds out of range are refused');

insert into proposed values (pg_temp.next_number());
create temporary table live_before on commit drop as select pg_temp.live_number() as version;
select is((pg_temp.propose(pg_temp.next_rules()))->>'replayed','false','the library manager proposes the next version');
select is((pg_temp.propose(jsonb_set(pg_temp.next_rules(0),'{version}',to_jsonb((select version from proposed)))))->>'replayed','true','the same proposal is replayed, not duplicated');
select throws_ok($$select pg_temp.propose(jsonb_set(pg_temp.next_rules(),'{thresholds,maxQuestions}','13'),repeat('c',64))$$,'55000',null,'one pending version at a time');
select is(pg_temp.live_number(),(select version from live_before),'a proposal does not change what visitors see');
select throws_ok($$select pg_temp.decide((select id from public.prediagnostic_rule_versions where version=(select version from proposed)),'APPROVED')$$,'42501',null,'the proposer cannot approve its own version');

select pg_temp.act('a9300000-0000-4000-8000-000000000002');
select is((pg_temp.decide((select id from public.prediagnostic_rule_versions where version=(select version from proposed)),'APPROVED'))->>'decision','APPROVED','another administrator approves');
select is(pg_temp.live_number(),(select version from proposed),'visitors now get the approved version');
select is((select (public.get_prediagnostic_rules_v1()->'rules'->'thresholds'->>'maxQuestions')),'14','with its new threshold');
select is((pg_temp.decide((select id from public.prediagnostic_rule_versions where version=(select version from proposed)),'APPROVED'))->>'replayed','true','the same decision is replayed');
select throws_ok($$select pg_temp.decide((select id from public.prediagnostic_rule_versions where version=(select version from proposed)),'REJECTED',repeat('d',64))$$,'55000',null,'a decision is final');

reset role;
select is((select count(*)::int from public.audit_events where resource_type='prediagnostic_rule_version' and action in('prediagnostic.rules.proposed','prediagnostic.rules.decided')
  and resource_id=(select id::text from public.prediagnostic_rule_versions where version=(select version from proposed))),2,'proposal and decision are audited once each');

select * from finish();
rollback;
