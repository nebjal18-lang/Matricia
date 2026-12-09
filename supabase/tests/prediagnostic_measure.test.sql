begin;
set local search_path=public,extensions;
select plan(9);
-- pgTAP lives in the extensions schema; the role switches below must still reach it (rolled back).
grant usage on schema extensions to anon,authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('a9400000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','auditor-measure@example.invalid','',now(),'{}','{}',now(),now()),
('a9400000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','client-measure@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('a9400000-0000-4000-8000-000000000001','READ_ONLY_AUDITOR');
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('a9410000-0000-4000-8000-000000000001','Mesure A SARL','Mesure A','ACTIVE','a9400000-0000-4000-8000-000000000002'),
('a9410000-0000-4000-8000-000000000002','Mesure B SARL','Mesure B','ACTIVE','a9400000-0000-4000-8000-000000000002'),
('a9410000-0000-4000-8000-000000000003','Mesure C SARL','Mesure C','ACTIVE','a9400000-0000-4000-8000-000000000002');

-- Three saved prediagnostics finding ACC-CLEANUP: A then requests it, B requests another service, C requests nothing.
-- The question MESX-S1 (fixture code, unique to this test) is answered « Je ne sais pas » twice and « Aucune » once.
insert into public.public_diagnostic_intakes(id,organization_id,created_by,projection_version,policy_version,locale,answers,priorities,content_hash,rule_version_id,result,created_at)
select ('a9420000-0000-4000-8000-00000000000'||n)::uuid, ('a9410000-0000-4000-8000-00000000000'||n)::uuid, 'a9400000-0000-4000-8000-000000000002',
  'PUBLIC_INTAKE_V3','PREDIAGNOSTIC_RULES','fr',
  jsonb_build_object('domain','finance','sector','COMM','size','TPE','answers',jsonb_build_array(jsonb_build_object('question','MESX-S1','option',case n when 3 then 'NONE' else 'UNKNOWN' end)),'general_answers','[]'::jsonb),
  '[{"service":"ACC-CLEANUP","level":"NET","urgent":false}]'::jsonb, repeat(n::text,64),
  (select id from public.prediagnostic_rule_versions where version=1), '{"related":[],"to_verify":[],"other_domains":[]}'::jsonb, now()-interval '10 days'
from generate_series(1,3) n;

set local session_replication_role=replica;
-- A freshly reset database holds no imported catalogue: provide the two services, only when absent.
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by)
select 'a9430000-0000-4000-8000-000000000001','MESURE_940','mesure-940','a9410000-0000-4000-8000-000000000001','PUBLISHED','a9400000-0000-4000-8000-000000000002'
where not exists(select 1 from public.catalog_libraries where id='a9430000-0000-4000-8000-000000000001');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by)
select 'a9430000-0000-4000-8000-000000000003','a9430000-0000-4000-8000-000000000001','MESURE_940_CAT','mesure-940-cat','PUBLISHED','a9400000-0000-4000-8000-000000000002'
where not exists(select 1 from public.catalog_categories where id='a9430000-0000-4000-8000-000000000003');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by)
select 'a9430000-0000-4000-8000-000000000002','a9430000-0000-4000-8000-000000000001','a9430000-0000-4000-8000-000000000003','MESURE_940_SUB','mesure-940-sub','PUBLISHED','a9400000-0000-4000-8000-000000000002'
where not exists(select 1 from public.catalog_subcategories where id='a9430000-0000-4000-8000-000000000002');
insert into public.catalog_services(library_id,primary_subcategory_id,code,slug,status,created_by)
select 'a9430000-0000-4000-8000-000000000001','a9430000-0000-4000-8000-000000000002',s.code,s.slug,'PUBLISHED','a9400000-0000-4000-8000-000000000002'
from (values('ACC-CLEANUP','mesure-940-cleanup'),('ACC-BOOKKEEPING','mesure-940-bookkeeping'))s(code,slug)
where exists(select 1 from public.catalog_libraries where id='a9430000-0000-4000-8000-000000000001')
  and not exists(select 1 from public.catalog_services existing where existing.code=s.code);
insert into public.service_requests(client_organization_id,library_id,service_id,created_by,created_at)
select 'a9410000-0000-4000-8000-000000000001'::uuid, s.library_id, s.id, 'a9400000-0000-4000-8000-000000000002'::uuid, now()-interval '5 days' from public.catalog_services s where s.code='ACC-CLEANUP'
union all
select 'a9410000-0000-4000-8000-000000000002'::uuid, s.library_id, s.id, 'a9400000-0000-4000-8000-000000000002'::uuid, now()-interval '5 days' from public.catalog_services s where s.code='ACC-BOOKKEEPING';
set local session_replication_role=origin;

create function pg_temp.act(p_user uuid) returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user::text,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal','aal2')::text,true);
 select null::void;
$$;
create temporary table measure(value jsonb) on commit drop;
grant all on measure to authenticated;

select ok(not has_function_privilege('anon','public.get_prediagnostic_measure_v1(integer,integer)','EXECUTE'),'a visitor cannot read the measure');
set local role authenticated;
select pg_temp.act('a9400000-0000-4000-8000-000000000002');
select throws_ok($$select public.get_prediagnostic_measure_v1()$$,'42501',null,'a client cannot read the measure');
select pg_temp.act('a9400000-0000-4000-8000-000000000001');
select throws_ok($$select public.get_prediagnostic_measure_v1(1)$$,'22023',null,'the period is bounded');
insert into measure select public.get_prediagnostic_measure_v1();
select ok((select (value->>'saved')::int >= 3 from measure),'saved prediagnostics of the period are counted');
create temporary table cleanup on commit drop as
 select (select n from measure, jsonb_array_elements(value->'needs') n where n->>'service'='ACC-CLEANUP' and n->>'level'='NET') as need;
select ok((select (need->>'detected')::int >= 3 from cleanup),'the detected need is counted for each organization');
select ok((select (need->>'same_service')::int >= 1 from cleanup),'an organization that requested the detected service counts as followed');
select ok((select (need->>'other_service')::int >= 1 from cleanup),'an organization that requested another service counts apart');
select is((select q from measure, jsonb_array_elements(value->'questions') q where q->>'question'='MESX-S1'),
  '{"question":"MESX-S1","answered":3,"unknown":2,"none":1}'::jsonb,'questions answered « Je ne sais pas » or « Aucune » are listed with their counts');
select ok((select value::text !~ 'a9410000' and value::text !~ 'client-measure' from measure),'no organization or user leaves the database');

select * from finish();
rollback;
