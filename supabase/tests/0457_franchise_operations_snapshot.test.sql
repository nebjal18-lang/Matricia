begin;
set local search_path = public, extensions;
select plan(13);
grant usage on schema extensions to authenticated;

select ok(
  has_function_privilege('authenticated', 'public.franchise_operations_snapshot_v1(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.franchise_operations_snapshot_v1(uuid)', 'EXECUTE'),
  'only signed-in accounts can execute the franchise snapshot'
);
select ok(
  (select p.prosecdef and p.proconfig::text like '%search_path=pg_catalog%'
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'franchise_operations_snapshot_v1'),
  'the snapshot is SECURITY DEFINER with a fixed search_path'
);

-- Minimal rows only: foreign keys and triggers are skipped to build two libraries with their own data.
set local session_replication_role = replica;
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at) values
('a4570000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','snapshot457-a@example.invalid','',now(),'{}','{}',now(),now()),
('a4570000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','snapshot457-b@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by) values
('a4571000-0000-4000-8000-00000000000a','TEST457 A','TEST457 A','ACTIVE','a4570000-0000-4000-8000-000000000001'),
('a4571000-0000-4000-8000-00000000000b','TEST457 B','TEST457 B','ACTIVE','a4570000-0000-4000-8000-000000000002');
insert into public.organization_memberships(id,organization_id,user_id,status) values
('a4572000-0000-4000-8000-00000000000a','a4571000-0000-4000-8000-00000000000a','a4570000-0000-4000-8000-000000000001','ACTIVE'),
('a4572000-0000-4000-8000-00000000000b','a4571000-0000-4000-8000-00000000000b','a4570000-0000-4000-8000-000000000002','ACTIVE');
insert into public.organization_member_roles(membership_id,role_code,franchise_id) values
('a4572000-0000-4000-8000-00000000000a','FRANCHISE_OWNER','a4574000-0000-4000-8000-00000000000a'),
('a4572000-0000-4000-8000-00000000000b','FRANCHISE_OWNER','a4574000-0000-4000-8000-00000000000b');
insert into public.catalog_libraries(id,code,slug,steward_organization_id,created_by) values
('a4573000-0000-4000-8000-00000000000a','TEST457_A','test457-a','a4571000-0000-4000-8000-00000000000a','a4570000-0000-4000-8000-000000000001'),
('a4573000-0000-4000-8000-00000000000b','TEST457_B','test457-b','a4571000-0000-4000-8000-00000000000b','a4570000-0000-4000-8000-000000000002');
insert into public.franchises(id,library_id,operator_organization_id,franchise_type,operator_code,territory_code,status,activation_mode,created_by) values
('a4574000-0000-4000-8000-00000000000a','a4573000-0000-4000-8000-00000000000a','a4571000-0000-4000-8000-00000000000a','STANDARD','FRANCHISEE','TEST457_A','ACTIVE','CONTRACTUAL','a4570000-0000-4000-8000-000000000001'),
('a4574000-0000-4000-8000-00000000000b','a4573000-0000-4000-8000-00000000000b','a4571000-0000-4000-8000-00000000000b','STANDARD','FRANCHISEE','TEST457_B','ACTIVE','CONTRACTUAL','a4570000-0000-4000-8000-000000000002');
-- Le rôle franchisé exige un mandat actif et courant.
insert into public.franchise_mandate_versions(id,franchise_id,territory_version_id,economic_rule_version_id,version,mandate_status,rights_snapshot,obligations_snapshot,contract_snapshot,entry_fee_minor,entry_fee_mode,entry_fee_term_months,franchisee_share_bps,neoxa_share_bps,matricia_share_bps,distribution_basis,effective_from,content_hash,created_by)
select ('a457b000-0000-4000-8000-00000000000'||k)::uuid,('a4574000-0000-4000-8000-00000000000'||k)::uuid,gen_random_uuid(),gen_random_uuid(),1,'ACTIVE','{}','{}','{}',100000,'UPFRONT',0,5000,2500,2500,'DISTRIBUTABLE_PROFIT',now()-interval '1 day',repeat('d',64),'a4570000-0000-4000-8000-000000000001'
from unnest(array['a','b']) k;
update public.franchises set current_mandate_version_id=('a457b000-0000-4000-8000-00000000000'||right(id::text,1))::uuid where id::text like 'a4574000-%';
insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,created_by) values
('a4575000-0000-4000-8000-00000000000a','a4573000-0000-4000-8000-00000000000a',gen_random_uuid(),'TEST457_SERVICE_A','test457-service-a','a4570000-0000-4000-8000-000000000001'),
('a4575000-0000-4000-8000-00000000000b','a4573000-0000-4000-8000-00000000000b',gen_random_uuid(),'TEST457_SERVICE_B','test457-service-b','a4570000-0000-4000-8000-000000000002');
-- 6 000 demandes dans la bibliothèque A : au-delà de l'ancienne limite de 5 000 lignes.
insert into public.service_requests(id,client_organization_id,library_id,service_id,status,created_by)
select gen_random_uuid(),'a4571000-0000-4000-8000-00000000000a','a4573000-0000-4000-8000-00000000000a','a4575000-0000-4000-8000-00000000000a','DRAFT','a4570000-0000-4000-8000-000000000001'
from generate_series(1,5999);
insert into public.service_requests(id,client_organization_id,library_id,service_id,status,created_by) values
('a4576000-0000-4000-8000-00000000000a','a4571000-0000-4000-8000-00000000000a','a4573000-0000-4000-8000-00000000000a','a4575000-0000-4000-8000-00000000000a','MATCHING','a4570000-0000-4000-8000-000000000001'),
('a4576000-0000-4000-8000-00000000000b','a4571000-0000-4000-8000-00000000000b','a4573000-0000-4000-8000-00000000000b','a4575000-0000-4000-8000-00000000000b','MATCHING','a4570000-0000-4000-8000-000000000002');
insert into public.matching_runs(id,request_id,request_version_id,policy_version,target_panel_size,started_by) values
('a4577000-0000-4000-8000-00000000000a','a4576000-0000-4000-8000-00000000000a',gen_random_uuid(),'TEST457',3,'a4570000-0000-4000-8000-000000000001'),
('a4577000-0000-4000-8000-00000000000b','a4576000-0000-4000-8000-00000000000b',gen_random_uuid(),'TEST457',3,'a4570000-0000-4000-8000-000000000002');
insert into public.matching_candidates(matching_run_id,provider_organization_id,eligible,score_basis_points,score_explanation,rotation_component) values
('a4577000-0000-4000-8000-00000000000a',gen_random_uuid(),true,4200,'{}',0),
('a4577000-0000-4000-8000-00000000000b',gen_random_uuid(),true,9999,'{}',0);
insert into public.rfqs(id,request_id,request_version_id,matching_run_id,deadline,invited_count,opened_by) values
('a4578000-0000-4000-8000-00000000000a','a4576000-0000-4000-8000-00000000000a',gen_random_uuid(),'a4577000-0000-4000-8000-00000000000a',now()+interval '1 day',1,'a4570000-0000-4000-8000-000000000001');
insert into public.quotes(id,rfq_id,rfq_provider_id,provider_organization_id,created_by) values
('a4579000-0000-4000-8000-00000000000a','a4578000-0000-4000-8000-00000000000a',gen_random_uuid(),gen_random_uuid(),'a4570000-0000-4000-8000-000000000001');
insert into public.quote_versions(quote_id,rfq_id,provider_organization_id,version_number,lifecycle_status,change_reason,currency,solution_fr,deliverables,warranty_fr,correction_terms_fr,proposed_start_date,duration_days,valid_until,subtotal_minor,tax_minor,total_minor,recurring_subtotal_minor,calculation_basis,content_hash,created_by)
select 'a4579000-0000-4000-8000-00000000000a','a4578000-0000-4000-8000-00000000000a',gen_random_uuid(),n,'DRAFT','TEST457','MAD','TEST457','["TEST457"]','TEST457','TEST457',current_date,1,now()+interval '1 day',n*1000,0,n*1000,0,'{}',repeat('a',64),'a4570000-0000-4000-8000-000000000001'
from generate_series(1,2) n;
insert into public.diagnostic_runs(id,organization_id,questionnaire_session_id,library_id,status,input_manifest_hash,scoring_policy_snapshot,overall_score,rating,explanation,completed_by,correlation_id) values
('a457a000-0000-4000-8000-00000000000a','a4571000-0000-4000-8000-00000000000a',gen_random_uuid(),'a4573000-0000-4000-8000-00000000000a','COMPLETED',repeat('a',64),jsonb_build_object('version',1,'content_hash',repeat('c',64),'thresholds','{}'::jsonb),50,'GOOD','{}','a4570000-0000-4000-8000-000000000001',gen_random_uuid()),
('a457a000-0000-4000-8000-00000000000b','a4571000-0000-4000-8000-00000000000b',gen_random_uuid(),'a4573000-0000-4000-8000-00000000000b','COMPLETED',repeat('b',64),jsonb_build_object('version',1,'content_hash',repeat('c',64),'thresholds','{}'::jsonb),50,'GOOD','{}','a4570000-0000-4000-8000-000000000002',gen_random_uuid());
insert into public.diagnostic_anomalies(diagnostic_run_id,organization_id,anomaly_code,severity,blocking,title_fr,title_ar,explanation,rule_snapshot) values
('a457a000-0000-4000-8000-00000000000a','a4571000-0000-4000-8000-00000000000a','TEST457_A','HIGH',false,'Anomalie A','خلل أ','{}','{}'),
('a457a000-0000-4000-8000-00000000000b','a4571000-0000-4000-8000-00000000000b','TEST457_B','HIGH',false,'Anomalie B','خلل ب','{}','{}');
set local session_replication_role = origin;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a4570000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
create temporary table snapshot457 as select public.franchise_operations_snapshot_v1('a4574000-0000-4000-8000-00000000000a') as v;

select is((select jsonb_array_length(v->'requests') from snapshot457), 6000, 'every request of the library is returned, past the former 5 000 row limit');
select is((select jsonb_array_length(v->'matching') from snapshot457), 1, 'only candidates of the mandated library');
select is((select v->'matching'->0->>'scoreBps' from snapshot457), '4200', 'the candidate is the one of library A');
select is((select v->'quotes'->0->>'totalMinor' from snapshot457), '2000', 'the latest quote version gives the amount, as exact text');
select is((select v->'quotes'->0->>'requestId' from snapshot457), 'a4576000-0000-4000-8000-00000000000a', 'the quote is linked to its request');
select is((select jsonb_array_length(v->'anomalies') from snapshot457), 1, 'only anomalies of the mandated library');
select is((select v->'anomalies'->0->>'code' from snapshot457), 'TEST457_A', 'the anomaly is the one of library A');
select throws_ok(
  $$select public.franchise_operations_snapshot_v1('a4574000-0000-4000-8000-00000000000b')$$,
  '42501', 'FRANCHISE_OPERATIONS_SCOPE_DENIED', 'another franchise is refused'
);

select set_config('request.jwt.claims','{"sub":"a4570000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select is(
  (select jsonb_array_length(public.franchise_operations_snapshot_v1('a4574000-0000-4000-8000-00000000000b')->'requests')),
  1, 'the other franchisee only sees its own library'
);

reset role;
update public.franchises set status = 'SUSPENDED' where id = 'a4574000-0000-4000-8000-00000000000b';
set local role authenticated;
select throws_ok(
  $$select public.franchise_operations_snapshot_v1('a4574000-0000-4000-8000-00000000000b')$$,
  '42501', 'FRANCHISE_OPERATIONS_SCOPE_DENIED', 'a franchise that is no longer active is refused'
);
select set_config('request.jwt.claims','{"role":"authenticated"}',true);
select throws_ok(
  $$select public.franchise_operations_snapshot_v1('a4574000-0000-4000-8000-00000000000a')$$,
  '42501', 'FRANCHISE_OPERATIONS_SCOPE_DENIED', 'a call without an identity is refused'
);

select * from finish();
rollback;
