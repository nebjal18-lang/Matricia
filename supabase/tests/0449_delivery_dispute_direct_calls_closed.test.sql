begin;
set local search_path=public,private,extensions;
grant usage on schema extensions to authenticated,anon,service_role;
select plan(9);

select ok(not has_function_privilege('authenticated','public.accept_delivery(uuid,jsonb,text,uuid)','EXECUTE') and not has_function_privilege('anon','public.accept_delivery(uuid,jsonb,text,uuid)','EXECUTE') and not has_function_privilege('service_role','public.accept_delivery(uuid,jsonb,text,uuid)','EXECUTE'),'delivery acceptance without a version is not callable');
select ok(not has_function_privilege('authenticated','public.open_mission_dispute(uuid,text,text,text,jsonb,jsonb,text,uuid)','EXECUTE') and not has_function_privilege('anon','public.open_mission_dispute(uuid,text,text,text,jsonb,jsonb,text,uuid)','EXECUTE') and not has_function_privilege('service_role','public.open_mission_dispute(uuid,text,text,text,jsonb,jsonb,text,uuid)','EXECUTE'),'dispute opening without documents is not callable');
select ok(has_function_privilege('authenticated','public.accept_delivery_version_v1(uuid,integer,jsonb,text,uuid)','EXECUTE'),'clients keep the versioned acceptance');
select ok(has_function_privilege('authenticated','public.open_client_contract_dispute_v1(uuid,text,text,text,uuid[],text,text,text,uuid)','EXECUTE'),'clients keep the documented dispute opening');
select ok((select count(*)=2 and bool_and(prosecdef) from pg_proc where oid in('public.accept_delivery_version_v1(uuid,integer,jsonb,text,uuid)'::regprocedure,'public.open_client_contract_dispute_v1(uuid,text,text,text,uuid[],text,text,text,uuid)'::regprocedure)),'both wrappers call their command as its owner');

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"44900000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select throws_ok($$select public.accept_delivery('44900000-0000-4000-8000-000000000002','[]','t449-direct-accept','44900000-0000-4000-8000-000000000003')$$,'42501','permission denied for function accept_delivery','a direct acceptance is refused');
select throws_ok($$select public.open_mission_dispute('44900000-0000-4000-8000-000000000004','KEY','Description de recette assez longue.','STANDARD',null,'[]','t449-direct-dispute','44900000-0000-4000-8000-000000000005')$$,'42501','permission denied for function open_mission_dispute','a direct dispute opening is refused');
select throws_ok($$select public.open_client_contract_dispute_v1('44900000-0000-4000-8000-000000000004','KEY','Description de recette assez longue.','STANDARD',array[]::uuid[],'Message de recette.','CLIENT_ONLY','t449-no-document','44900000-0000-4000-8000-000000000006')$$,'22023','DISPUTE_DOCUMENT_REQUIRED','the wrapper still requires a document');
select throws_ok($$select public.open_client_contract_dispute_v1('44900000-0000-4000-8000-000000000004','KEY','Description de recette assez longue.','STANDARD',array['44900000-0000-4000-8000-000000000007']::uuid[],'Message de recette.','CLIENT_ONLY','t449-reaches-command','44900000-0000-4000-8000-000000000008')$$,'42501','DISPUTE_OPEN_DENIED','the wrapper still reaches the command, which checks the caller');

select * from finish();
rollback;
