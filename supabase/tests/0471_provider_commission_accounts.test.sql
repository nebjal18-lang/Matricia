begin;
set local search_path=public,private,extensions;
select plan(7);

-- Un sous-traitant doit pouvoir déclarer son premier paiement à Matricia sans qu'un compte manque.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('71710000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','owner-471@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)
values('71711000-0000-4000-8000-000000000001','Provider 471','Provider 471','ACTIVE','71710000-0000-4000-8000-000000000001');
insert into public.provider_profiles(provider_organization_id,activity_summary,team_size,years_experience,created_by)
values('71711000-0000-4000-8000-000000000001','Prestataire fixture 471',2,3,'71710000-0000-4000-8000-000000000001');

select results_eq(
 $$select code||':'||account_type from public.financial_accounts where organization_id='71711000-0000-4000-8000-000000000001' order by code$$,
 $$select * from (values('MATRICIA_COMMISSION_CASH_MAD:ASSET'),('MATRICIA_COMMISSION_RECEIVABLE_MAD:ASSET'),('MATRICIA_COMMISSION_REVENUE_MAD:REVENUE'),('MATRICIA_COMMISSION_TAX_MAD:LIABILITY')) expected(line)$$,
 'a new provider profile opens the four commission accounts');
select is((select count(*)::integer from public.financial_entries e join public.financial_accounts a on a.id=e.account_id where a.organization_id='71711000-0000-4000-8000-000000000001'),0,'the accounts open empty');
select lives_ok($$select private.open_provider_commission_accounts_v1('71711000-0000-4000-8000-000000000001','MAD')$$,'opening them again changes nothing');
select is((select count(*)::integer from public.financial_accounts where organization_id='71711000-0000-4000-8000-000000000001'),4,'no duplicate account');
select is((select count(*)::integer from public.provider_profiles p where not exists(select 1 from public.financial_accounts a where a.organization_id=p.provider_organization_id and a.code='MATRICIA_COMMISSION_CASH_MAD')),0,'no provider is left without its accounts');
select ok(not has_function_privilege('authenticated','private.open_provider_commission_accounts_v1(uuid,text)','execute'),'a member cannot open accounts directly');
select has_trigger('public','provider_payable_events','provider_commission_accounts_open','a commission in another currency opens its own accounts');
select * from finish();
rollback;
