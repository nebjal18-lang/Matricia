begin;
set local search_path=public,extensions;
select plan(22);
-- pgTAP lives in the extensions schema; the role switches below must still reach it (rolled back).
grant usage on schema extensions to anon,authenticated;

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('a9200000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','owner-v3@example.invalid','',now(),'{}','{}',now(),now()),
('a9200000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','viewer-v3@example.invalid','',now(),'{}','{}',now(),now()),
('a9200000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','other-v3@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('a9210000-0000-4000-8000-000000000001','Client V3 SARL','Client V3','ACTIVE','a9200000-0000-4000-8000-000000000001'),
('a9210000-0000-4000-8000-000000000002','Autre V3 SARL','Autre V3','ACTIVE','a9200000-0000-4000-8000-000000000003');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values
('a9220000-0000-4000-8000-000000000001','a9210000-0000-4000-8000-000000000001','a9200000-0000-4000-8000-000000000001','ACTIVE',now()),
('a9220000-0000-4000-8000-000000000002','a9210000-0000-4000-8000-000000000001','a9200000-0000-4000-8000-000000000002','ACTIVE',now()),
('a9220000-0000-4000-8000-000000000003','a9210000-0000-4000-8000-000000000002','a9200000-0000-4000-8000-000000000003','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code)values
('a9220000-0000-4000-8000-000000000001','CLIENT_OWNER'),
('a9220000-0000-4000-8000-000000000002','CLIENT_VIEWER'),
('a9220000-0000-4000-8000-000000000003','CLIENT_OWNER');

create function pg_temp.act(p_user uuid) returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user::text,true),
        set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal','aal2')::text,true);
 select null::void;
$$;
create function pg_temp.state(p_answers jsonb) returns jsonb language sql as $$
 select jsonb_build_object('domain','finance','sector','COMM','size','TPE','answers',p_answers,'general_answers','[]'::jsonb,'declined_domains','[]'::jsonb)
$$;
create function pg_temp.save(p_org uuid,p_version int,p_state jsonb,p_needs jsonb,p_result jsonb,p_key text default repeat('a',64)) returns jsonb language sql as $$
 select public.save_prediagnostic_intake_v3(p_org,p_version,p_state,p_needs,p_result,'fr',p_key)
$$;

select has_function('public','save_prediagnostic_intake_v3',array['uuid','integer','jsonb','jsonb','jsonb','text','text','uuid'],'V3 save contract exists');
select ok(not has_function_privilege('anon','public.save_prediagnostic_intake_v3(uuid,integer,jsonb,jsonb,jsonb,text,text,uuid)','EXECUTE'),'a visitor cannot save');
select ok(not has_function_privilege('authenticated','private.prediagnostic_result_valid_v1(jsonb,jsonb,jsonb,jsonb)','EXECUTE'),'validation helpers stay private');

set local role authenticated;
select pg_temp.act('a9200000-0000-4000-8000-000000000001');
select is((pg_temp.save('a9210000-0000-4000-8000-000000000001',1,
  pg_temp.state('[{"question":"ACC-S1","option":"b"},{"question":"ACC-S3","option":"UNKNOWN"}]'),
  '[{"service":"ACC-CLEANUP","level":"NET","urgent":false}]','{"related":[],"to_verify":["ACC-S3"],"other_domains":[]}')->>'replayed')::boolean,
  false,'a client owner saves the result in the organization');
select is((pg_temp.save('a9210000-0000-4000-8000-000000000001',1,
  pg_temp.state('[{"question":"ACC-S1","option":"b"},{"question":"ACC-S3","option":"UNKNOWN"}]'),
  '[{"service":"ACC-CLEANUP","level":"NET","urgent":false}]','{"related":[],"to_verify":["ACC-S3"],"other_domains":[]}',repeat('b',64))->>'replayed')::boolean,
  true,'the same answers on the same version are replayed, not duplicated');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000002',1,pg_temp.state('[{"question":"ACC-S1","option":"b"}]'),'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '42501','PUBLIC_DIAGNOSTIC_INTAKE_DENIED','no saving in another organization');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',99,pg_temp.state('[{"question":"ACC-S1","option":"b"}]'),'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '22023','PREDIAGNOSTIC_RULES_VERSION_UNKNOWN','an unknown rules version is refused');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[{"question":"ACC-S1","option":"Ma comptabilité est en retard"}]'),'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '22023','INVALID_PUBLIC_DIAGNOSTIC_INTAKE','free text is never accepted as an answer');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[{"question":"IT-S1","option":"b"}]'),'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '22023','INVALID_PUBLIC_DIAGNOSTIC_INTAKE','a question of another domain is refused');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[{"question":"ACC-S1","option":"b"},{"question":"ACC-S1","option":"c"}]'),'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '22023','INVALID_PUBLIC_DIAGNOSTIC_INTAKE','a question answered twice is refused');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[{"question":"ACC-S1","option":"b"}]'),'[{"service":"ACC-NOPE","level":"NET","urgent":false}]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '22023','INVALID_PUBLIC_DIAGNOSTIC_INTAKE','a need outside the rules version is refused');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[{"question":"ACC-S1","option":"b"}]'),'[]','{"related":[],"to_verify":["ACC-S6"],"other_domains":[]}')$$,
  '22023','INVALID_PUBLIC_DIAGNOSTIC_INTAKE','a point to verify must come from an answered question');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[{"question":"ACC-S1","option":"b"}]') || '{"email":"x@example.invalid"}','[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '22023','INVALID_PUBLIC_DIAGNOSTIC_INTAKE','no field outside the contract is stored');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[]'),'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '22023','INVALID_PUBLIC_DIAGNOSTIC_INTAKE','an empty prediagnostic is not saved');
select lives_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,
  '{"domain":"general","sector":"BTPI","size":"PE","answers":[{"question":"G-OPS","option":"NONE"}]}'::jsonb,'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  'a general check-up without a clear domain is saved');

select pg_temp.act('a9200000-0000-4000-8000-000000000002');
select throws_ok($$select pg_temp.save('a9210000-0000-4000-8000-000000000001',1,pg_temp.state('[{"question":"ACC-S1","option":"c"}]'),'[]','{"related":[],"to_verify":[],"other_domains":[]}')$$,
  '42501','PUBLIC_DIAGNOSTIC_INTAKE_DENIED','a read-only member cannot save');
select is((select count(*)::int from public.public_diagnostic_intakes where projection_version='PUBLIC_INTAKE_V3'),2,'a read-only member reads the saved result of the organization');
select pg_temp.act('a9200000-0000-4000-8000-000000000003');
select is((select count(*)::int from public.public_diagnostic_intakes where projection_version='PUBLIC_INTAKE_V3'),0,'another organization reads nothing');
reset role;

select is((select rule_version_id from public.public_diagnostic_intakes where organization_id='a9210000-0000-4000-8000-000000000001' and projection_version='PUBLIC_INTAKE_V3' and answers->>'domain'='finance'),
  (select id from public.prediagnostic_rule_versions where version=1),'the result keeps the rules version it was computed with');
select ok(exists(select 1 from public.audit_events where organization_id='a9210000-0000-4000-8000-000000000001' and action='public_diagnostic.intake.saved' and metadata->>'projection_version'='PUBLIC_INTAKE_V3'),'saving is audited');
select ok(exists(select 1 from public.event_outbox where organization_id='a9210000-0000-4000-8000-000000000001' and event_type='PublicDiagnosticIntakeSavedV3'),'saving emits its outbox event');
select throws_ok($$update public.public_diagnostic_intakes set locale='ar' where organization_id='a9210000-0000-4000-8000-000000000001' and projection_version='PUBLIC_INTAKE_V3'$$,'55000','PUBLIC_DIAGNOSTIC_INTAKE_IMMUTABLE','a saved result is never rewritten');

select * from finish();
rollback;
