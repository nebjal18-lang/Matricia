begin;
set local search_path=public,extensions;
select plan(12);
grant usage on schema extensions to authenticated;
grant execute on all functions in schema extensions to authenticated;

select ok((select bool_and(not p.prosecdef) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('list_provider_service_eligibilities_v1','list_providers_billing_intents_v1')),'grouped reads add no privilege (security invoker)');
select ok(has_function_privilege('authenticated','public.list_provider_service_eligibilities_v1(uuid[])','EXECUTE') and has_function_privilege('authenticated','public.list_providers_billing_intents_v1(uuid[])','EXECUTE'),'signed-in users may call the grouped reads');
select ok(not has_function_privilege('anon','public.list_provider_service_eligibilities_v1(uuid[])','EXECUTE') and not has_function_privilege('anon','public.list_providers_billing_intents_v1(uuid[])','EXECUTE'),'visitors may not call the grouped reads');

insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)values
('54540000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','provider-454@example.invalid','',now(),'{}','{}',now(),now()),
('54540000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','stranger-454@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)values
('54541000-0000-4000-8000-000000000001','Provider 454','Provider 454','ACTIVE','54540000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,status,activated_at)values
('54541100-0000-4000-8000-000000000001','54541000-0000-4000-8000-000000000001','54540000-0000-4000-8000-000000000001','ACTIVE',now());
insert into public.catalog_libraries(id,code,slug,steward_organization_id,status,created_by)values('54542000-0000-4000-8000-000000000001','P454','p454','54541000-0000-4000-8000-000000000001','DRAFT','54540000-0000-4000-8000-000000000001');
insert into public.catalog_categories(id,library_id,code,slug,status,created_by)values('54542100-0000-4000-8000-000000000001','54542000-0000-4000-8000-000000000001','P454_CAT','p454-cat','DRAFT','54540000-0000-4000-8000-000000000001');
insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by)values('54542200-0000-4000-8000-000000000001','54542000-0000-4000-8000-000000000001','54542100-0000-4000-8000-000000000001','P454_SUB','p454-sub','DRAFT','54540000-0000-4000-8000-000000000001');
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,created_by)values('54542300-0000-4000-8000-000000000001','54542000-0000-4000-8000-000000000001','54542200-0000-4000-8000-000000000001','P454_SERVICE','p454-service','DRAFT','54540000-0000-4000-8000-000000000001');
insert into public.provider_profiles(provider_organization_id,activity_summary,team_size,years_experience,created_by)values('54541000-0000-4000-8000-000000000001','Prestataire fixture 454',2,3,'54540000-0000-4000-8000-000000000001');
insert into public.provider_services(id,provider_organization_id,service_id,request_status,requested_by,requested_at)values('54543000-0000-4000-8000-000000000001','54541000-0000-4000-8000-000000000001','54542300-0000-4000-8000-000000000001','DECIDED','54540000-0000-4000-8000-000000000001',now());

set local role authenticated;
set local request.jwt.claims='{"sub":"54540000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}';

select is(
  (public.list_provider_service_eligibilities_v1(array['54543000-0000-4000-8000-000000000001']::uuid[]) -> '54543000-0000-4000-8000-000000000001') - 'checked_at'::text,
  public.explain_provider_service_eligibility('54541000-0000-4000-8000-000000000001','54542300-0000-4000-8000-000000000001') - 'checked_at'::text,
  'the grouped read returns the same decision as the single read');
select is(public.list_provider_service_eligibilities_v1(array[]::uuid[]),'{}'::jsonb,'no service gives an empty result');
select throws_ok($$select public.list_provider_service_eligibilities_v1(array(select gen_random_uuid() from generate_series(1,201)))$$,'22023','PROVIDER_LIST_BATCH_TOO_LARGE','an oversized service batch is refused');
select throws_ok($$select public.list_providers_billing_intents_v1(array(select gen_random_uuid() from generate_series(1,201)))$$,'22023','PROVIDER_LIST_BATCH_TOO_LARGE','an oversized organisation batch is refused');
select is(public.list_providers_billing_intents_v1(array[]::uuid[]),'{}'::jsonb,'no organisation gives an empty result');

set local request.jwt.claims='{"sub":"54540000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}';
select is(public.list_provider_service_eligibilities_v1(array['54543000-0000-4000-8000-000000000001']::uuid[]) - '54543000-0000-4000-8000-000000000001'::text,'{}'::jsonb,'a stranger gets no other entry');
select is(coalesce(public.list_provider_service_eligibilities_v1(array['54543000-0000-4000-8000-000000000001']::uuid[]) ->> '54543000-0000-4000-8000-000000000001','refused'),'refused','a stranger learns nothing about the service');
select is((public.list_providers_billing_intents_v1(array['54541000-0000-4000-8000-000000000001']::uuid[]) ->> '54541000-0000-4000-8000-000000000001'),null,'a stranger reads no billing intent');
select is((public.list_providers_billing_intents_v1(array['54541000-0000-4000-8000-000000000001','54541000-0000-4000-8000-000000000001']::uuid[])),'{"54541000-0000-4000-8000-000000000001": null}'::jsonb,'a repeated organisation is read once and a refusal does not fail the batch');

reset role;
select * from finish();
rollback;
