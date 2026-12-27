begin;
set local search_path=public,extensions;
select plan(21);
grant usage on schema extensions to authenticated,service_role;
-- Plan de correction globale 2.5 : restriction financière automatique à l'impayé (J+8) et
-- réactivation automatique au paiement intégral. Fixtures synthétiques, rollback final.
insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at)
values('f4340000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','overdue-hold@example.invalid','',now(),'{}','{}',now(),now());
create function pg_temp.u(kind integer,n integer)returns uuid language sql immutable as $$select('f4340000-0000-4000-8000-'||lpad((kind*100+n)::text,12,'0'))::uuid$$;
create function pg_temp.mk_provider(n integer,p_financial text,p_overall text)returns void language plpgsql as $$begin
 insert into public.organizations(id,legal_name,display_name,status,created_by)values(pg_temp.u(1,n),'TEST ONLY overdue '||n,'TEST ONLY overdue '||n,'ACTIVE','f4340000-0000-4000-8000-000000000001');
 insert into public.provider_profiles(provider_organization_id,activity_summary,team_size,years_experience,created_by,overall_status)values(pg_temp.u(1,n),'TEST ONLY overdue hold fixture',1,1,'f4340000-0000-4000-8000-000000000001',p_overall);
 insert into public.provider_match_profiles(provider_organization_id,financial_status)values(pg_temp.u(1,n),p_financial);
 insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values
  (pg_temp.u(2,n),pg_temp.u(1,n),'T434_AR_'||n,'Test receivable','ASSET','MAD'),(pg_temp.u(3,n),pg_temp.u(1,n),'T434_REV_'||n,'Test revenue','REVENUE','MAD'),(pg_temp.u(4,n),pg_temp.u(1,n),'T434_CASH_'||n,'Test cash','ASSET','MAD');
end$$;
create function pg_temp.mk_invoice(n integer,p_total bigint,p_due_in integer)returns void language plpgsql as $$begin
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
  values(pg_temp.u(6,n),pg_temp.u(1,n),'PROVIDER_COMMISSION_INVOICE','MAD','test.434.invoice',n::text,pg_temp.u(11,n),now(),'TEST ONLY invoice journal','f4340000-0000-4000-8000-000000000001');
 insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values
  (pg_temp.u(1,n),pg_temp.u(6,n),pg_temp.u(2,n),'DEBIT',p_total,'MAD'),(pg_temp.u(1,n),pg_temp.u(6,n),pg_temp.u(3,n),'CREDIT',p_total,'MAD');
 insert into public.provider_statements(id,provider_organization_id,statement_number,period_start,period_end,currency,subtotal_minor,tax_minor,total_minor,document_hash,correlation_id,created_by)
  values(pg_temp.u(5,n),pg_temp.u(1,n),'ST-T434-'||n,current_date-60,current_date-30,'MAD',p_total,0,p_total,repeat('b',64),pg_temp.u(11,n),'f4340000-0000-4000-8000-000000000001');
 insert into public.provider_invoices(id,provider_organization_id,statement_id,invoice_number,currency,subtotal_minor,tax_minor,total_minor,issued_on,due_on,tax_rule_snapshot,document_hash,journal_id,correlation_id,created_by)
  values(pg_temp.u(7,n),pg_temp.u(1,n),pg_temp.u(5,n),'T434-'||n,'MAD',p_total,0,p_total,current_date-30,current_date+p_due_in,'[]',repeat('b',64),pg_temp.u(6,n),pg_temp.u(11,n),'f4340000-0000-4000-8000-000000000001');
end$$;
create function pg_temp.pay(n integer,k integer,p_amount bigint)returns void language plpgsql as $$begin
 perform set_config('request.jwt.claims','{"role":"service_role"}',true);
 insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
  values(pg_temp.u(9,n*10+k),pg_temp.u(1,n),'PROVIDER_PAYMENT','MAD','test.434.payment',(n*10+k)::text,pg_temp.u(11,n),now(),'TEST ONLY payment journal','f4340000-0000-4000-8000-000000000001');
 insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values
  (pg_temp.u(1,n),pg_temp.u(9,n*10+k),pg_temp.u(4,n),'DEBIT',p_amount,'MAD'),(pg_temp.u(1,n),pg_temp.u(9,n*10+k),pg_temp.u(2,n),'CREDIT',p_amount,'MAD');
 insert into public.provider_payments(id,provider_organization_id,payment_reference,paid_on,payment_method,currency,amount_minor,proof_hash,journal_id,correlation_id,recorded_by)
  values(pg_temp.u(8,n*10+k),pg_temp.u(1,n),'T434-PAY-'||n||'-'||k,current_date,'BANK_TRANSFER','MAD',p_amount,repeat('c',64),pg_temp.u(9,n*10+k),pg_temp.u(11,n),'f4340000-0000-4000-8000-000000000001');
 insert into public.provider_reconciliation_batches(id,provider_organization_id,payment_id,allocated_minor,correlation_id,reconciled_by)
  values(pg_temp.u(10,n*10+k),pg_temp.u(1,n),pg_temp.u(8,n*10+k),p_amount,pg_temp.u(11,n),'f4340000-0000-4000-8000-000000000001');
 insert into public.provider_payment_allocations(provider_organization_id,reconciliation_batch_id,payment_id,invoice_id,amount_minor)
  values(pg_temp.u(1,n),pg_temp.u(10,n*10+k),pg_temp.u(8,n*10+k),pg_temp.u(7,n),p_amount);
end$$;
-- 1 : sous-traitant actif, facture échue ; 2 : restriction financière humaine en vigueur ;
-- 3 : jamais autorisé financièrement ; 4 : facture non échue ; 5 : restriction humaine imposée
-- pendant l'impayé.
select pg_temp.mk_provider(1,'OK','ACTIVE');
select pg_temp.mk_provider(2,'RESTRICTED','FINANCIAL_RESTRICTED');
select pg_temp.mk_provider(3,'RESTRICTED','PROFILE_INCOMPLETE');
select pg_temp.mk_provider(4,'OK','ACTIVE');
select pg_temp.mk_provider(5,'OK','ACTIVE');
insert into public.provider_restriction_decisions(provider_organization_id,service_id,restriction_type,decision_version,action,reason,evidence_refs,rule_version,decided_by,correlation_id)
values(pg_temp.u(1,2),null,'FINANCIAL',1,'IMPOSED','TEST ONLY human restriction','["TEST434"]','TEST434-RULE-1','f4340000-0000-4000-8000-000000000001',pg_temp.u(11,2));
select pg_temp.mk_invoice(1,100000,-1);
select pg_temp.mk_invoice(2,50000,-1);
select pg_temp.mk_invoice(3,50000,-1);
select pg_temp.mk_invoice(4,50000,5);
select pg_temp.mk_invoice(5,50000,-1);
select is(private.provider_has_overdue_matricia_invoice(pg_temp.u(1,1)),true,'fixture : la facture échue du sous-traitant 1 est impayée');
select is(private.provider_has_overdue_matricia_invoice(pg_temp.u(1,4)),false,'fixture : une facture non échue n''est pas un impayé');
create temporary table cycle434(label text primary key,result jsonb);
grant all on cycle434 to service_role;
insert into cycle434 select 'first',private.run_provider_overdue_hold_cycle_v1(100);
select is((select (result->>'applied')::integer from cycle434 where label='first'),4,'la restriction est appliquée aux quatre sous-traitants en impayé');
select is((select financial_status from public.provider_match_profiles where provider_organization_id=pg_temp.u(1,1)),'RESTRICTED','impayé : le statut financier du sous-traitant 1 devient RESTRICTED');
select is((select overall_status from public.provider_profiles where provider_organization_id=pg_temp.u(1,1)),'FINANCIAL_RESTRICTED','impayé : le statut global du sous-traitant 1 devient FINANCIAL_RESTRICTED');
select is((select financial_status from public.provider_match_profiles where provider_organization_id=pg_temp.u(1,4)),'OK','facture non échue : aucune restriction');
select ok(exists(select 1 from public.audit_events where organization_id=pg_temp.u(1,1)and action='provider.financial_hold.applied'and actor_type='SYSTEM')and exists(select 1 from public.event_outbox where organization_id=pg_temp.u(1,1)and event_type='ProviderFinancialHoldAppliedV1'),'la restriction est auditée et publiée dans l''Event Outbox');
insert into cycle434 select 'second',private.run_provider_overdue_hold_cycle_v1(100);
select is((select (result->>'applied')::integer from cycle434 where label='second'),0,'un second passage est idempotent');
select is((select count(*)from public.audit_events where organization_id=pg_temp.u(1,1)and action='provider.financial_hold.applied'),1::bigint,'un seul audit d''application par restriction');
-- Paiement partiel : la restriction reste.
select pg_temp.pay(1,1,40000);
select is((select financial_status from public.provider_match_profiles where provider_organization_id=pg_temp.u(1,1)),'RESTRICTED','paiement partiel : la restriction est maintenue');
-- Paiement intégral : levée immédiate par l'allocation.
select pg_temp.pay(1,2,60000);
select is((select financial_status from public.provider_match_profiles where provider_organization_id=pg_temp.u(1,1)),'OK','paiement intégral : le statut financier est rétabli');
select is((select overall_status from public.provider_profiles where provider_organization_id=pg_temp.u(1,1)),'ACTIVE','paiement intégral : le statut global est rétabli');
select ok((select released_at is not null from private.provider_overdue_holds_v1 where provider_organization_id=pg_temp.u(1,1)),'la restriction est clôturée');
select ok(exists(select 1 from public.audit_events where organization_id=pg_temp.u(1,1)and action='provider.financial_hold.released')and exists(select 1 from public.event_outbox where organization_id=pg_temp.u(1,1)and event_type='ProviderFinancialHoldReleasedV1'),'la levée est auditée et publiée dans l''Event Outbox');
-- Une décision humaine de restriction financière survit au paiement.
select pg_temp.pay(2,1,50000);
select is((select financial_status from public.provider_match_profiles where provider_organization_id=pg_temp.u(1,2)),'RESTRICTED','restriction humaine : maintenue après paiement intégral');
select is((select overall_status from public.provider_profiles where provider_organization_id=pg_temp.u(1,2)),'FINANCIAL_RESTRICTED','restriction humaine : statut global maintenu');
select ok((select released_at is not null from private.provider_overdue_holds_v1 where provider_organization_id=pg_temp.u(1,2)),'restriction humaine : la restriction automatique est tout de même clôturée');
-- Restriction humaine imposée pendant l'impayé : le paiement ne la lève pas.
insert into public.provider_restriction_decisions(provider_organization_id,service_id,restriction_type,decision_version,action,reason,evidence_refs,rule_version,decided_by,correlation_id)
values(pg_temp.u(1,5),null,'FINANCIAL',1,'IMPOSED','TEST ONLY human restriction during hold','["TEST434"]','TEST434-RULE-2','f4340000-0000-4000-8000-000000000001',pg_temp.u(11,5));
select pg_temp.pay(5,1,50000);
select is((select financial_status from public.provider_match_profiles where provider_organization_id=pg_temp.u(1,5)),'RESTRICTED','restriction humaine imposée pendant l''impayé : maintenue après paiement');
select is((select overall_status from public.provider_profiles where provider_organization_id=pg_temp.u(1,5)),'FINANCIAL_RESTRICTED','restriction humaine imposée pendant l''impayé : statut global maintenu');
-- Un sous-traitant jamais autorisé financièrement n'est pas promu par un paiement.
select pg_temp.pay(3,1,50000);
select is((select financial_status from public.provider_match_profiles where provider_organization_id=pg_temp.u(1,3)),'RESTRICTED','statut initial restreint : le paiement ne le promeut pas');
select is((select overall_status from public.provider_profiles where provider_organization_id=pg_temp.u(1,3)),'PROFILE_INCOMPLETE','statut global initial inchangé');
select*from finish();
rollback;
