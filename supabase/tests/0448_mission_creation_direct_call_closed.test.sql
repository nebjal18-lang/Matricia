begin;
set local search_path=public,private,extensions;
grant usage on schema extensions to authenticated,anon,service_role;
select plan(7);

select ok(not has_function_privilege('authenticated','public.create_mission(uuid,uuid,jsonb,jsonb,jsonb,text,uuid)','EXECUTE'),'a signed-in user cannot execute create_mission');
select ok(not has_function_privilege('anon','public.create_mission(uuid,uuid,jsonb,jsonb,jsonb,text,uuid)','EXECUTE'),'an anonymous visitor cannot execute create_mission');
select ok(not has_function_privilege('service_role','public.create_mission(uuid,uuid,jsonb,jsonb,jsonb,text,uuid)','EXECUTE'),'the service role cannot execute create_mission');
select ok(has_function_privilege('authenticated','public.create_client_prepared_mission_v1(uuid,uuid,text,jsonb,text,uuid)','EXECUTE'),'clients keep the prepared mission command');
select ok((select prosecdef from pg_proc where oid='public.create_client_prepared_mission_v1(uuid,uuid,text,jsonb,text,uuid)'::regprocedure),'the prepared command calls create_mission with its owner rights');

set local role authenticated;
select throws_ok($$select public.create_mission(gen_random_uuid(),gen_random_uuid(),'[{"key":"FAKE"}]','[{"key":"UNSIGNED","proof_required":false}]','[{"deliverable_key":"UNSIGNED","criterion_key":"FAKE"}]','direct-call-0448',gen_random_uuid())$$,'42501',null,'a direct call with invented deliverables is refused');
select lives_ok($$select 1$$,'the session stays usable after the refusal');
reset role;

select * from finish();
rollback;
