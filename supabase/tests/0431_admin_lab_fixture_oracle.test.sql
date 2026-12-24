begin;
set local search_path = public, extensions;
select plan(3);
-- An organization flagged as a test account, probed by a plain signed-in user.
insert into auth.users(id,email)values('f4310000-0000-4000-8000-000000000001','oracle-431@example.invalid');
insert into public.organizations(id,legal_name,display_name,status,created_by,is_test_account)
values('f4311000-0000-4000-8000-000000000001','Oracle 431','Oracle 431','ACTIVE','f4310000-0000-4000-8000-000000000001',true);
select ok((select is_test_account from public.organizations where id='f4311000-0000-4000-8000-000000000001'),'precondition: the probed organization is a test account');
select is((select public.admin_case_is_lab_fixture_v1('f4311000-0000-4000-8000-000000000001',null,null) from (select set_config('request.jwt.claims','{"sub":"f4310000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true)) s),false,'a signed-in user without a compliance platform role learns nothing');
select ok(not has_function_privilege('anon','public.admin_case_is_lab_fixture_v1(uuid,uuid,integer)','execute'),'an anonymous caller cannot probe it');
select * from finish();
rollback;
