begin;
set local search_path = public, extensions;
select plan(11);

insert into auth.users(id,email) values
  ('f4510000-0000-4000-8000-000000000001','admin-451@example.invalid'),
  ('f4510000-0000-4000-8000-000000000002','member-451@example.invalid');
insert into public.platform_user_roles(user_id,role_code) values ('f4510000-0000-4000-8000-000000000001','MATRICIA_ADMIN');
insert into public.organizations(id,legal_name,display_name,status,created_by) values
  ('f4511000-0000-4000-8000-000000000001','Client test A','Client test A','ACTIVE','f4510000-0000-4000-8000-000000000002'),
  ('f4511000-0000-4000-8000-000000000002','Atlas 451 SARL','Atlas 451','ACTIVE','f4510000-0000-4000-8000-000000000002'),
  ('f4511000-0000-4000-8000-000000000003','Essai 451','Atlas 451','ACTIVE','f4510000-0000-4000-8000-000000000002');

select is((select is_test_account from public.organizations where id='f4511000-0000-4000-8000-000000000001'), false, 'aucun nom ne désigne un compte de test');
select ok(to_regprocedure('public.admin_lab_organization_name_v1(text)') is null, 'la règle de nom n''existe plus');
select ok(not has_function_privilege('anon','public.set_organization_test_account_v1(uuid,boolean,text,text,uuid)','execute'), 'un anonyme ne peut pas cocher la case');
select ok(not has_column_privilege('authenticated','public.organizations','is_test_account','update'), 'aucune écriture directe de la case');

select set_config('request.jwt.claim.sub','f4510000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"f4510000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select throws_ok(
  $$select public.set_organization_test_account_v1('f4511000-0000-4000-8000-000000000001',true,'essai non autorisé','test-451-member')$$,
  '42501', 'TEST_ACCOUNT_ADMIN_REQUIRED', 'un utilisateur ordinaire est refusé');
select is(public.list_test_accounts_v1(), '{"ids": [], "names": []}'::jsonb, 'un utilisateur ordinaire ne voit aucun compte de test');

select set_config('request.jwt.claim.sub','f4510000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"f4510000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select is(public.set_organization_test_account_v1('f4511000-0000-4000-8000-000000000001',true,'compte de recette','test-451-admin'), true, 'un administrateur coche la case');
select ok(public.list_test_accounts_v1()->'ids' ? 'f4511000-0000-4000-8000-000000000001', 'le compte coché est listé pour le pilotage');
select public.set_organization_test_account_v1('f4511000-0000-4000-8000-000000000003',true,'compte de recette','test-451-homonyme');
select ok(public.list_test_accounts_v1()->'names' ? 'Essai 451' and not (public.list_test_accounts_v1()->'names' ? 'Atlas 451'), 'un nom partagé avec une vraie entreprise ne masque rien');
select public.set_organization_test_account_v1('f4511000-0000-4000-8000-000000000001',true,'compte de recette','test-451-admin');
select is((select count(*)::int from public.audit_events where organization_id='f4511000-0000-4000-8000-000000000001' and action='organization.test_account.changed'), 1, 'un rejeu n''ajoute pas de trace');
select throws_ok(
  $$select public.set_organization_test_account_v1('f4511000-0000-4000-8000-000000000001',false,'autre demande','test-451-admin')$$,
  '22000', 'IDEMPOTENCY_PAYLOAD_MISMATCH', 'une clé réutilisée pour une autre demande est refusée');

select * from finish();
rollback;
