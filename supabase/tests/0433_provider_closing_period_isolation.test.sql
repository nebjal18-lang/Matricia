begin;
set local search_path=public,extensions;
select plan(11);
grant usage on schema extensions to authenticated,service_role;
-- Plan de correction globale 2.6 : une période en erreur ne doit pas annuler les autres périodes
-- du même sous-traitant. Fixtures synthétiques limitées à cette transaction (rollback final).
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('f4330000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','period-isolation@example.invalid','',now(),'{}','{}',now(),now());
insert into public.organizations(id,legal_name,display_name,status,created_by)
values('f4331000-0000-4000-8000-000000000001','TEST ONLY period isolation','TEST ONLY period isolation','ACTIVE','f4330000-0000-4000-8000-000000000001');
insert into public.provider_profiles(provider_organization_id,activity_summary,team_size,years_experience,created_by)
values('f4331000-0000-4000-8000-000000000001','TEST ONLY period isolation fixture',1,1,'f4330000-0000-4000-8000-000000000001');
insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values
('f4333000-0000-4000-8000-000000000001','f4331000-0000-4000-8000-000000000001','TEST433_AR','Test receivable','ASSET','MAD'),
('f4333000-0000-4000-8000-000000000002','f4331000-0000-4000-8000-000000000001','TEST433_REVENUE','Test revenue','REVENUE','MAD'),
('f4333000-0000-4000-8000-000000000003','f4331000-0000-4000-8000-000000000001','TEST433_TAX','Test tax','LIABILITY','MAD');
-- Politique émetteur approuvée pour MAD, puis politique de clôture approuvée du sous-traitant.
insert into public.client_billing_policy_versions(id,series_key,version,currency,tax_rate_bps,tax_label_fr,tax_label_ar,jurisdiction,issuer_snapshot,invoice_prefix,credit_prefix,invoice_start_number,credit_start_number,valid_from,service_label_fr,service_label_ar,approval_reference,content_hash,created_by)
values('f4334000-0000-4000-8000-000000000001','TEST433',1,'MAD',2000,'TVA','ضريبة القيمة المضافة','MA','{"legal_name":"TEST ONLY issuer"}','TFA433','TCN433',1,1,current_date-400,'Prestation','خدمة','TEST433-APPROVAL',repeat('a',64),'f4330000-0000-4000-8000-000000000001');
insert into public.client_billing_policy_approvals(policy_id,decision,decided_by,reason)
values('f4334000-0000-4000-8000-000000000001','APPROVED','f4330000-0000-4000-8000-000000000001','TEST ONLY approval');
insert into public.provider_closing_policies_v1(id,provider_organization_id,currency,receivable_account_id,revenue_account_id,tax_account_id,due_days,dispute_days,effective_from,reference,created_by)
values('f4335000-0000-4000-8000-000000000001','f4331000-0000-4000-8000-000000000001','MAD','f4333000-0000-4000-8000-000000000001','f4333000-0000-4000-8000-000000000002','f4333000-0000-4000-8000-000000000003',7,3,current_date-400,'TEST433-POLICY','f4330000-0000-4000-8000-000000000001');
insert into public.provider_closing_policy_decisions_v1(policy_id,approved,reason,decided_by)
values('f4335000-0000-4000-8000-000000000001',true,'TEST ONLY approval','f4330000-0000-4000-8000-000000000001');
-- Deux périodes non clôturées, déjà hors délai de contestation : l'ancienne échouera, la récente doit aboutir.
insert into public.provider_billing_periods_v1(id,policy_id,provider_organization_id,currency,period_end,generated_at,dispute_until)values
('f4336000-0000-4000-8000-000000000001','f4335000-0000-4000-8000-000000000001','f4331000-0000-4000-8000-000000000001','MAD',date_trunc('month',current_date)::date-32,clock_timestamp()-interval '40 days',clock_timestamp()-interval '30 days'),
('f4336000-0000-4000-8000-000000000002','f4335000-0000-4000-8000-000000000001','f4331000-0000-4000-8000-000000000001','MAD',date_trunc('month',current_date)::date-1,clock_timestamp()-interval '10 days',clock_timestamp()-interval '1 day');
-- Panne injectée uniquement pour la période ancienne.
create function pg_temp.fail_old_period_433()returns trigger language plpgsql as $$begin if new.period_id='f4336000-0000-4000-8000-000000000001'then raise exception 'TEST_INJECTED_PERIOD_FAILURE';end if;return new;end$$;
create trigger fail_old_period_433 before insert on public.provider_billing_period_completions_v1 for each row execute function pg_temp.fail_old_period_433();
select ok(private.approved_billing_policy_snapshot('MAD',current_date)is not null,'fixture : une politique émetteur approuvée existe pour MAD');
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{"role":"service_role"}',true);
set local role service_role;
create temporary table run433(result jsonb);
grant all on run433 to service_role;
insert into run433 select public.run_provider_billing_scheduler_v1(100);
reset role;
select is((select result->>'outcome' from run433),'PROVIDER_BILLING_SCHEDULER_COMPLETED','le planificateur se termine malgré la période en erreur');
select ok(exists(select 1 from public.provider_billing_period_completions_v1 where period_id='f4336000-0000-4000-8000-000000000002'),'la période récente est clôturée malgré l''échec de la période ancienne');
select ok(not exists(select 1 from public.provider_billing_period_completions_v1 where period_id='f4336000-0000-4000-8000-000000000001'),'la période en erreur n''est pas clôturée');
select is((select count(*)from public.provider_billing_exceptions_v1 where provider_organization_id='f4331000-0000-4000-8000-000000000001'),1::bigint,'une seule exception est consignée');
select is((select source_id from public.provider_billing_exceptions_v1 where provider_organization_id='f4331000-0000-4000-8000-000000000001'),'f4336000-0000-4000-8000-000000000001'::uuid,'l''exception désigne la période en erreur');
select is((select period_end from public.provider_billing_exceptions_v1 where provider_organization_id='f4331000-0000-4000-8000-000000000001'),date_trunc('month',current_date)::date-32,'l''exception porte la fin de la période en erreur');
select is((select reason_code from public.provider_billing_exceptions_v1 where provider_organization_id='f4331000-0000-4000-8000-000000000001'),'BILLING_EXECUTION_FAILED_P0001','le code d''erreur est consigné sans détail technique');
select ok(exists(select 1 from public.audit_events where action='provider.billing.period.closed' and resource_id='f4336000-0000-4000-8000-000000000002')and not exists(select 1 from public.audit_events where action='provider.billing.period.closed' and resource_id='f4336000-0000-4000-8000-000000000001'),'l''audit ne couvre que la période réellement clôturée');
-- Reprise : la panne disparaît, la période ancienne est clôturée au passage suivant.
drop trigger fail_old_period_433 on public.provider_billing_period_completions_v1;
set local role service_role;
select public.run_provider_billing_scheduler_v1(100);
reset role;
select ok(exists(select 1 from public.provider_billing_period_completions_v1 where period_id='f4336000-0000-4000-8000-000000000001'),'la période ancienne est clôturée à la reprise');
select is((select count(*)from public.provider_billing_period_completions_v1 where period_id in('f4336000-0000-4000-8000-000000000001','f4336000-0000-4000-8000-000000000002')),2::bigint,'les deux périodes sont clôturées exactement une fois');
select*from finish();
rollback;
