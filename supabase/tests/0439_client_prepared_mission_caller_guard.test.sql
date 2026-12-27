begin;
set local search_path=public,extensions;
select plan(8);
grant usage on schema extensions to authenticated,service_role;
-- Plan de correction globale 1.5 (S4) : create_client_prepared_mission_v1 contrôle l'appelant avant de
-- verrouiller le contrat. Fixtures synthétiques, rollback final.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('f4390000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','guard-owner@example.invalid','',now(),'{}','{}',now(),now()),
('f4390000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','guard-viewer@example.invalid','',now(),'{}','{}',now(),now()),
('f4390000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','guard-outsider@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('f4391000-0000-4000-8000-000000000001','TEST ONLY guard client','TEST ONLY guard client','ACTIVE','f4390000-0000-4000-8000-000000000001'),
('f4391000-0000-4000-8000-000000000002','TEST ONLY guard provider','TEST ONLY guard provider','ACTIVE','f4390000-0000-4000-8000-000000000001'),
('f4391000-0000-4000-8000-000000000003','TEST ONLY guard outsider','TEST ONLY guard outsider','ACTIVE','f4390000-0000-4000-8000-000000000003');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values
('f4392000-0000-4000-8000-000000000001','f4391000-0000-4000-8000-000000000001','f4390000-0000-4000-8000-000000000001','ACTIVE',now()),
('f4392000-0000-4000-8000-000000000002','f4391000-0000-4000-8000-000000000001','f4390000-0000-4000-8000-000000000002','ACTIVE',now()),
('f4392000-0000-4000-8000-000000000003','f4391000-0000-4000-8000-000000000003','f4390000-0000-4000-8000-000000000003','ACTIVE',now());
insert into public.organization_member_roles(membership_id,role_code)values
('f4392000-0000-4000-8000-000000000001','CLIENT_OWNER'),('f4392000-0000-4000-8000-000000000002','CLIENT_VIEWER'),('f4392000-0000-4000-8000-000000000003','CLIENT_OWNER');
insert into public.contracts(id,client_organization_id,provider_organization_id,created_by)values
('f4393000-0000-4000-8000-000000000001','f4391000-0000-4000-8000-000000000001','f4391000-0000-4000-8000-000000000002','f4390000-0000-4000-8000-000000000001');
create function pg_temp.act_as(p_user text)returns void language sql as $$
 select set_config('request.jwt.claim.sub',p_user,true),set_config('request.jwt.claims',jsonb_build_object('sub',p_user,'role','authenticated','aal','aal2')::text,true)
$$;
-- Renvoie le code d'erreur SQL de l'appel, ou OK s'il n'échoue pas.
create function pg_temp.state_of(p_contract uuid)returns text language plpgsql as $$
begin
 perform public.create_client_prepared_mission_v1(p_contract,gen_random_uuid(),repeat('a',64),'[]'::jsonb,'guard-key-0439-'||gen_random_uuid()::text,gen_random_uuid());
 return 'OK';
exception when others then return sqlstate||':'||sqlerrm;
end$$;

select ok((select position('MISSION_CREATE_DENIED' in prosrc)between 1 and position('for update' in prosrc)-1 from pg_proc where oid='public.create_client_prepared_mission_v1(uuid,uuid,text,jsonb,text,uuid)'::regprocedure),'the caller check comes before the row lock');
select ok((select p.prosecdef from pg_proc p where p.oid='public.create_client_prepared_mission_v1(uuid,uuid,text,jsonb,text,uuid)'::regprocedure)and not has_function_privilege('anon','public.create_client_prepared_mission_v1(uuid,uuid,text,jsonb,text,uuid)','EXECUTE'),'the function keeps its definer rights and stays closed to anon');
set local role authenticated;
select pg_temp.act_as('f4390000-0000-4000-8000-000000000003');
select is(pg_temp.state_of('f4393000-0000-4000-8000-000000000001'),'42501:MISSION_CREATE_DENIED','a member of another organization is refused before any lock');
select pg_temp.act_as('f4390000-0000-4000-8000-000000000002');
select is(pg_temp.state_of('f4393000-0000-4000-8000-000000000001'),'42501:MISSION_CREATE_DENIED','a client member without owner or admin role is refused');
select is(pg_temp.state_of('f4393000-0000-4000-8000-0000000000ff'),'42501:MISSION_CREATE_DENIED','an unknown contract gets the same refusal, so existence is not revealed');
select pg_temp.act_as('f4390000-0000-4000-8000-000000000001');
select isnt(left(pg_temp.state_of('f4393000-0000-4000-8000-000000000001'),5),'42501:','the client owner passes the caller check and reaches the mission rules');
select is(pg_temp.state_of('f4393000-0000-4000-8000-0000000000ff'),'42501:MISSION_CREATE_DENIED','even the owner gets the refusal on a contract that does not exist');
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{"role":"authenticated"}',true);
set local role authenticated;
select is(pg_temp.state_of('f4393000-0000-4000-8000-000000000001'),'42501:MISSION_CREATE_DENIED','a call without a signed-in user is refused');
reset role;
select * from finish();
rollback;
