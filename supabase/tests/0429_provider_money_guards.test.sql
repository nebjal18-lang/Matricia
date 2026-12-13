begin;
set local search_path = public, extensions;
select plan(18);

-- Audit 2026-12-07 theme "argent": a commission invoice cannot be paid twice, a retried receipt
-- returns its first response, credit notes stop at what is owed, milestones wait for their
-- checklist and open disputes, and Core pot payouts need a second person. Fixtures roll back.

insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('a4290000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'money-429@example.invalid', '', now(), '{}', '{}', now(), now());
insert into public.organizations(id, legal_name, display_name, status, created_by)
values ('b4290000-0000-4000-8000-000000000001', 'Money 429', 'Money 429', 'ACTIVE', 'a4290000-0000-4000-8000-000000000001');

select set_config('request.jwt.claims','{"role":"service_role"}',true);
create temporary table fixture429 as
select n,'b4290000-0000-4000-8000-000000000001'::uuid org,'a4290000-0000-4000-8000-000000000001'::uuid actor,
 ('d4290000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid statement,
 ('e4290000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid journal,
 ('c4290000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid invoice
from generate_series(1,2)n;
insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values
('b429a000-0000-4000-8000-000000000001','b4290000-0000-4000-8000-000000000001','TEST429_AR','TEST ONLY receivable','ASSET','MAD'),
('b429b000-0000-4000-8000-000000000001','b4290000-0000-4000-8000-000000000001','TEST429_REV','TEST ONLY revenue','REVENUE','MAD'),
('b429c000-0000-4000-8000-000000000001','b4290000-0000-4000-8000-000000000001','TEST429_TAX','TEST ONLY tax','LIABILITY','MAD');
insert into public.provider_statements(id,provider_organization_id,statement_number,period_start,period_end,currency,subtotal_minor,tax_minor,total_minor,document_hash,correlation_id,created_by)
select statement,org,'TEST429-ST-'||n,current_date-30,current_date-11,'MAD',1000,200,1200,repeat('f',64),gen_random_uuid(),actor from fixture429;
insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
select journal,org,'PROVIDER_COMMISSION_INVOICE','MAD','TEST429','TEST429-INVOICE-'||n,gen_random_uuid(),current_date-10,'TEST ONLY historical invoice',actor from fixture429;
insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)
select f.org,f.journal,a.id,a.direction,a.amount,'MAD'from fixture429 f cross join lateral(values('b429a000-0000-4000-8000-000000000001'::uuid,'DEBIT',1200),('b429b000-0000-4000-8000-000000000001'::uuid,'CREDIT',1000),('b429c000-0000-4000-8000-000000000001'::uuid,'CREDIT',200))a(id,direction,amount);
insert into public.provider_invoices(id, provider_organization_id, statement_id, invoice_number, currency, subtotal_minor, tax_minor, total_minor, issued_on, due_on, tax_rule_snapshot, document_hash, journal_id, correlation_id, created_by)
select invoice,org,statement,'INV-MONEY-429-'||n,'MAD',1000,200,1200,current_date-10,current_date-1,'[]',repeat(n::text,64),journal,gen_random_uuid(),actor from fixture429;

-- Invoice 1 is fully credited: a receipt on top would pay it twice.
insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
values ('e4290000-0000-4000-8000-000000000011','b4290000-0000-4000-8000-000000000001','PROVIDER_CREDIT_NOTE','MAD','TEST429','TEST429-CREDIT',gen_random_uuid(),current_date-1,'TEST ONLY historical credit','a4290000-0000-4000-8000-000000000001');
insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values
('b4290000-0000-4000-8000-000000000001','e4290000-0000-4000-8000-000000000011','b429a000-0000-4000-8000-000000000001','CREDIT',1200,'MAD'),
('b4290000-0000-4000-8000-000000000001','e4290000-0000-4000-8000-000000000011','b429b000-0000-4000-8000-000000000001','DEBIT',1000,'MAD'),
('b4290000-0000-4000-8000-000000000001','e4290000-0000-4000-8000-000000000011','b429c000-0000-4000-8000-000000000001','DEBIT',200,'MAD');
insert into public.provider_credit_notes(id, provider_organization_id, invoice_id, credit_number, currency, subtotal_minor, tax_minor, total_minor, reason, issued_on, journal_id, document_hash, correlation_id, created_by)
values ('a4291000-0000-4000-8000-000000000001','b4290000-0000-4000-8000-000000000001','c4290000-0000-4000-8000-000000000001','AV-429-1','MAD',1000,200,1200,'Avoir integral de test 429',current_date-1,'e4290000-0000-4000-8000-000000000011',repeat('c',64),gen_random_uuid(),'a4290000-0000-4000-8000-000000000001');

create temporary table results(kind text primary key,value jsonb);
grant select,insert on results to service_role;
create function pg_temp.receipt(p_invoice uuid,p_ref text,p_key text)returns jsonb language sql as
$$select public.record_provider_commission_receipt(p_invoice,p_ref,current_date,'BANK_TRANSFER',500,100,repeat('d',64),true,p_key)$$;

select throws_ok($$set local role service_role;select pg_temp.receipt('c4290000-0000-4000-8000-000000000001','VIR-429-CREDITED','money429-credited')$$,'23514','PROVIDER_INVOICE_OVERPAID','a receipt on a fully credited invoice is refused');
reset role;
set local role service_role;
insert into results values('R1',pg_temp.receipt('c4290000-0000-4000-8000-000000000002','VIR-429-FIRST','money429-r1'));
reset role;
select is(private.provider_invoice_outstanding_minor('c4290000-0000-4000-8000-000000000002'),600::bigint,'a verified receipt reduces the invoice outstanding amount');
select is((select outstanding_minor from public.provider_invoice_balances where id='c4290000-0000-4000-8000-000000000002'),600::bigint,'the invoice balance view shows the receipt');

set local role service_role;
insert into results values('R2',pg_temp.receipt('c4290000-0000-4000-8000-000000000002','VIR-429-SECOND','money429-r2'));
insert into results values('R1_REPLAY',pg_temp.receipt('c4290000-0000-4000-8000-000000000002','VIR-429-FIRST','money429-r1'));
reset role;
select throws_ok($$set local role service_role;select pg_temp.receipt('c4290000-0000-4000-8000-000000000002','VIR-429-THIRD','money429-r3')$$,'22023','INVALID_PROVIDER_COMMISSION_RECEIPT','a third receipt beyond the invoice is refused');
reset role;
select is(private.provider_invoice_outstanding_minor('c4290000-0000-4000-8000-000000000002'),0::bigint,'two receipts settle the invoice');
select ok(not private.provider_has_overdue_matricia_invoice('b4290000-0000-4000-8000-000000000001'),'a provider who paid by verified receipts is no longer overdue');
select is((select value from results where kind='R1_REPLAY'),(select value from results where kind='R1'),'a retried receipt returns its first response once the invoice is paid');
select is((select count(*)::integer from public.provider_commission_receipts where provider_invoice_id='c4290000-0000-4000-8000-000000000002'),2,'the retry records no extra receipt');
select ok((select bool_and(e.account_id='b429a000-0000-4000-8000-000000000001') from public.financial_entries e join public.financial_journals j on j.id=e.journal_id where j.organization_id='b4290000-0000-4000-8000-000000000001' and j.journal_type='PROVIDER_COMMISSION_RECEIPT' and e.direction='CREDIT'),'receipts credit the receivable account debited at issuance');

-- Invoice 3 is paid in full. A session that sets the recipient-correction marker itself cannot use
-- the cancellation exception: neither with a forged request id nor as the requester of a real one.
insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('a4290000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','finance-429@example.invalid','',now(),'{}','{}',now(),now());
insert into public.platform_user_roles(user_id,role_code)values('a4290000-0000-4000-8000-000000000002','FINANCE_MANAGER');
insert into public.provider_statements(id,provider_organization_id,statement_number,period_start,period_end,currency,subtotal_minor,tax_minor,total_minor,document_hash,correlation_id,created_by)
values('d4290000-0000-4000-8000-000000000003','b4290000-0000-4000-8000-000000000001','TEST429-ST-3',current_date-30,current_date-11,'MAD',1000,0,1000,repeat('f',64),gen_random_uuid(),'a4290000-0000-4000-8000-000000000001');
insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
values('e4290000-0000-4000-8000-000000000003','b4290000-0000-4000-8000-000000000001','PROVIDER_COMMISSION_INVOICE','MAD','TEST429','TEST429-INVOICE-3',gen_random_uuid(),current_date-10,'TEST ONLY historical invoice','a4290000-0000-4000-8000-000000000001');
insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values
('b4290000-0000-4000-8000-000000000001','e4290000-0000-4000-8000-000000000003','b429a000-0000-4000-8000-000000000001','DEBIT',1000,'MAD'),
('b4290000-0000-4000-8000-000000000001','e4290000-0000-4000-8000-000000000003','b429b000-0000-4000-8000-000000000001','CREDIT',1000,'MAD');
insert into public.provider_invoices(id, provider_organization_id, statement_id, invoice_number, currency, subtotal_minor, tax_minor, total_minor, issued_on, due_on, tax_rule_snapshot, document_hash, journal_id, correlation_id, created_by)
values('c4290000-0000-4000-8000-000000000003','b4290000-0000-4000-8000-000000000001','d4290000-0000-4000-8000-000000000003','INV-MONEY-429-3','MAD',1000,0,1000,current_date-10,current_date-1,'[]',repeat('3',64),'e4290000-0000-4000-8000-000000000003',gen_random_uuid(),'a4290000-0000-4000-8000-000000000001');
set local role service_role;
select public.record_provider_commission_receipt('c4290000-0000-4000-8000-000000000003','VIR-429-PAID3',current_date,'BANK_TRANSFER',1000,0,repeat('d',64),true,'money429-paid3');
reset role;
insert into public.provider_invoice_recipient_correction_requests(id,provider_organization_id,original_invoice_id,source_snapshot,source_hash,issued_on,due_on,transfer_paid_credit,reason,requested_by,idempotency_key)
values('f4290000-0000-4000-8000-000000000003','b4290000-0000-4000-8000-000000000001','c4290000-0000-4000-8000-000000000003','{}',repeat('a',64),current_date,current_date+7,true,'Correction de destinataire de test 429','a4290000-0000-4000-8000-000000000002',gen_random_uuid());
select set_config('request.jwt.claims','{"sub":"a4290000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}',true);
select set_config('matricia.recipient_correction_request','f4290000-0000-4000-8000-000000000099',true);
select throws_ok($$select public.issue_provider_credit_note_pre_policy_v1('c4290000-0000-4000-8000-000000000003','AV-429-FORGED',current_date,1000,0,'Avoir annulation force sans demande','governed:recipient-correction-credit:f4290000-0000-4000-8000-000000000099',gen_random_uuid())$$,'23514','CREDIT_NOTE_EXCEEDS_OUTSTANDING','a forged correction marker does not unlock a credit beyond the outstanding amount');
select set_config('matricia.recipient_correction_request','f4290000-0000-4000-8000-000000000003',true);
select throws_ok($$select public.issue_provider_credit_note_pre_policy_v1('c4290000-0000-4000-8000-000000000003','AV-429-SELF',current_date,1000,0,'Avoir annulation par le demandeur','governed:recipient-correction-credit:f4290000-0000-4000-8000-000000000003',gen_random_uuid())$$,'23514','CREDIT_NOTE_EXCEEDS_OUTSTANDING','the requester of a correction cannot issue its cancellation credit outside the four-eyes decision');
select set_config('matricia.recipient_correction_request','',true);
select set_config('request.jwt.claims','{"role":"service_role"}',true);

select ok(pg_get_functiondef('public.issue_provider_credit_note_pre_policy_v1(uuid,text,date,bigint,bigint,text,text,uuid)'::regprocedure) like '%provider_invoice_outstanding_minor(invoice.id)%CREDIT_NOTE_EXCEEDS_OUTSTANDING%','a credit note is capped on the outstanding amount, not the invoice total');
select ok(pg_get_functiondef('public.issue_provider_credit_note_pre_policy_v1(uuid,text,date,bigint,bigint,text,text,uuid)'::regprocedure) like '%matricia.recipient_correction_request%governed:recipient-correction-credit:%already_subtotal + p_subtotal_minor = invoice.subtotal_minor%original_invoice_id = invoice.id%provider_invoice_recipient_correction_decisions%','only the undecided recipient correction of this invoice may cancel a paid invoice');
select ok(pg_get_functiondef('private.execute_provider_invoice_recipient_correction_v1(uuid)'::regprocedure) like '%set_config(''matricia.recipient_correction_request'',request.id::text,true)%issue_provider_credit_note(%set_config(''matricia.recipient_correction_request'','''',true)%','the correction executor marks only its own cancellation credit');
select ok(not has_function_privilege('authenticated','public.issue_provider_credit_note_pre_policy_v1(uuid,text,date,bigint,bigint,text,text,uuid)','execute') and not has_function_privilege('authenticated','private.execute_provider_invoice_recipient_correction_v1(uuid)','execute'),'clients cannot call the credit note core or the correction executor directly');
select ok(pg_get_functiondef('public.decide_mission_milestone(uuid,integer,text,text,text,uuid)'::regprocedure) like '%mission_checklist_items%PENDING%MILESTONE_CHECKLIST_INCOMPLETE%','a milestone with a pending checklist item cannot be accepted');
select ok(pg_get_functiondef('public.decide_mission_milestone(uuid,integer,text,text,text,uuid)'::regprocedure) like '%dispute_cases%not in(''DECIDED'',''CLOSED'')%MILESTONE_DISPUTE_OPEN%','a milestone cannot be accepted while a dispute is open on the mission');
select ok(pg_get_functiondef('public.record_platform_core_pot_payout(uuid,text,bigint,uuid,text,text,text,uuid)'::regprocedure) like '%j.created_by=a%PLATFORM_CORE_INDEPENDENT_REVIEW_REQUIRED%','the author of the payout journal cannot record the Core pot payout');

select * from finish();
rollback;
