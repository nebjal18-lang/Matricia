begin;
set local search_path=public,extensions;
select plan(20);
-- pgTAP lives in the extensions schema; the role switches below must still reach it (rolled back).
grant usage on schema extensions to anon,authenticated;
grant execute on all functions in schema extensions to anon,authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('a9190000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','client-prediag@example.invalid','',now(),'{}','{}',now(),now()),
('a9190000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','library-prediag@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('a9190000-0000-4000-8000-000000000002','LIBRARY_MANAGER');

create function pg_temp.act(p_user uuid) returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user::text,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal','aal2')::text,true);
 select null::void;
$$;

select has_table('public','prediagnostic_rule_versions','rule versions table exists');
select ok((select relrowsecurity from pg_class where oid='public.prediagnostic_rule_versions'::regclass)
  and (select relrowsecurity from pg_class where oid='public.prediagnostic_rule_decisions'::regclass),'RLS is enabled on both tables');

select is((select content_hash from public.prediagnostic_rule_versions where version=1),
  encode(extensions.digest((select rules from public.prediagnostic_rule_versions where version=1)::text,'sha256'),'hex'),
  'the content hash is computed by the database');
select ok(exists(select 1 from public.audit_events where action='prediagnostic.rules.published' and metadata->>'version'='1'),'publishing version 1 is audited');
select ok((select count(*) from public.catalog_services)=0
  or cardinality(private.prediagnostic_unknown_services_v1((select rules from public.prediagnostic_rule_versions where version=1)))=0,
  'every service referenced by version 1 exists in the catalogue');
select is(private.prediagnostic_unknown_services_v1('{"domains":[{"questions":[{"options":[{"effects":[{"service":"ACC-NOPE","delta":3}]}]}]}]}'::jsonb),
  array['ACC-NOPE'],'an unknown service is reported');

-- Public visitor.
set local role anon;
select is((public.get_prediagnostic_rules_v1()->>'version')::int,1,'a visitor reads the effective version');
select is(jsonb_array_length(public.get_prediagnostic_rules_v1()->'rules'->'domains'),7,'the version holds the 7 domains');
select is((select count(*)::int from jsonb_path_query(public.get_prediagnostic_rules_v1()->'rules','$.domains[*].questions[*]'))
  +(select count(*)::int from jsonb_path_query(public.get_prediagnostic_rules_v1()->'rules','$.general.questions[*]')),113,'the version holds the 113 questions');
select throws_ok($$select count(*) from public.prediagnostic_rule_versions$$,'42501',null,'a visitor cannot read the tables');
select throws_ok($$select private.prediagnostic_unknown_services_v1('{}'::jsonb)$$,'42501',null,'a visitor cannot call private helpers');
reset role;

-- Signed-in users: only library governance can read the versions.
set local role authenticated;
select pg_temp.act('a9190000-0000-4000-8000-000000000001');
select is((select count(*)::int from public.prediagnostic_rule_versions),0,'a client sees no rule version');
select is((public.get_prediagnostic_rules_v1()->>'version')::int,1,'a client still reads the effective rules');
select pg_temp.act('a9190000-0000-4000-8000-000000000002');
select ok((select count(*) from public.prediagnostic_rule_versions)>=1,'a library manager reads the versions');
select throws_ok($$insert into public.prediagnostic_rule_versions(version,rules,effective_from,reason,content_hash)
  select 2,rules,now(),'Tentative d''écriture directe',repeat('0',64) from public.prediagnostic_rule_versions where version=1$$,'42501',null,'no one writes versions directly');
reset role;

-- Immutability and structure.
select throws_ok($$update public.prediagnostic_rule_versions set reason='Réécriture interdite' where version=1$$,'55000','IMMUTABLE_PREDIAGNOSTIC_RULE_RECORD','a version is never rewritten');
select throws_ok($$delete from public.prediagnostic_rule_decisions$$,'55000','IMMUTABLE_PREDIAGNOSTIC_RULE_RECORD','a decision is never deleted');
select throws_ok($$insert into public.prediagnostic_rule_versions(version,rules,effective_from,reason,content_hash)
  select 9,jsonb_set(jsonb_set(rules,'{version}','9'),'{domains,0,questions,0,ar}','""'),now(),'Version sans arabe pour le test',repeat('0',64)
  from public.prediagnostic_rule_versions where version=1$$,'22023','PREDIAGNOSTIC_RULES_INVALID','a question without Arabic label is refused');

-- Only approved versions whose date has passed are served. Numbers follow the highest existing version,
-- because local E2E runs leave refused versions behind.
create temporary table base on commit drop as select max(version) as m, (public.get_prediagnostic_rules_v1()->>'version')::int as live from public.prediagnostic_rule_versions;
insert into public.prediagnostic_rule_versions(version,rules,effective_from,reason,content_hash)
 select (select m from base)+1,jsonb_set(rules,'{version}',to_jsonb((select m from base)+1)),now()+interval '1 day','Version future pour le test',repeat('0',64) from public.prediagnostic_rule_versions where version=1;
insert into public.prediagnostic_rule_decisions(rule_version_id,decision,effective_at,reason)
 select id,'APPROVED',now()+interval '1 day','Version future approuvée pour le test' from public.prediagnostic_rule_versions where version=(select m from base)+1;
insert into public.prediagnostic_rule_versions(version,rules,effective_from,reason,content_hash)
 select (select m from base)+2,jsonb_set(rules,'{version}',to_jsonb((select m from base)+2)),now()-interval '1 hour','Version rejetée pour le test',repeat('0',64) from public.prediagnostic_rule_versions where version=1;
insert into public.prediagnostic_rule_decisions(rule_version_id,decision,reason)
 select id,'REJECTED','Version rejetée pour le test' from public.prediagnostic_rule_versions where version=(select m from base)+2;
select is((public.get_prediagnostic_rules_v1()->>'version')::int,(select live from base),'future and rejected versions are not served');
insert into public.prediagnostic_rule_versions(version,rules,effective_from,reason,content_hash)
 select (select m from base)+3,jsonb_set(rules,'{version}',to_jsonb((select m from base)+3)),now()-interval '1 hour','Version en vigueur pour le test',repeat('0',64) from public.prediagnostic_rule_versions where version=1;
insert into public.prediagnostic_rule_decisions(rule_version_id,decision,effective_at,reason)
 select id,'APPROVED',now()-interval '1 minute','Version approuvée en vigueur pour le test' from public.prediagnostic_rule_versions where version=(select m from base)+3;
select is((public.get_prediagnostic_rules_v1()->>'version')::int,(select m from base)+3,'the latest approved effective version is served');

select * from finish();
rollback;
