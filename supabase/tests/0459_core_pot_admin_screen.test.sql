begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated;
create temp table pot459(k text primary key,v jsonb);
grant all on pot459 to authenticated;

select ok(not has_function_privilege('anon','public.platform_core_pot_workspace_v1(uuid)','execute'),'visitors cannot read the pot');
select ok(not has_function_privilege('anon','public.prepare_platform_core_pot_payment_v1(uuid,text,bigint,date,text,text,uuid)','execute'),'visitors cannot prepare a payment');

-- Privileged fixture setup only: two finance users, one administrator, one outsider, a platform organisation that
-- holds the pot and two client organisations that each paid a subscription booked in their own accounts.
do $$
declare a uuid:=extensions.gen_random_uuid();second uuid:=extensions.gen_random_uuid();admin uuid:=extensions.gen_random_uuid();
 outsider uuid:=extensions.gen_random_uuid();platform uuid:=extensions.gen_random_uuid();o uuid;cash uuid;rev uuid;tax uuid;
 policy uuid:=extensions.gen_random_uuid();fund uuid;cl uuid;j uuid;i integer;net bigint;
begin
 insert into auth.users(id,email)values(a,'pot459a-'||a||'@example.invalid'),(second,'pot459b-'||second||'@example.invalid'),
  (admin,'pot459m-'||admin||'@example.invalid'),(outsider,'pot459o-'||outsider||'@example.invalid');
 insert into public.organizations(id,legal_name,display_name,status,created_by)values(platform,'TEST459 Platform','TEST459 Platform','ACTIVE',a);
 insert into public.platform_user_roles(user_id,role_code)values(a,'FINANCE_MANAGER'),(second,'FINANCE_MANAGER'),(admin,'MATRICIA_ADMIN');
 insert into public.credit_revenue_policy_versions_v1(id,policy_kind,source_kind,source_version_id,version,currency,environment,valid_from,policy_snapshot,content_hash,reason,created_by,idempotency_key,correlation_id)
 values(policy,'FISCAL','SUBSCRIPTION',extensions.gen_random_uuid(),1,'MAD','DEVELOPMENT','2026-01-01','{}',repeat('1',64),'Isolated pot screen policy',a,'pot459-policy',extensions.gen_random_uuid());
 insert into pot459 values('context',jsonb_build_object('a',a,'b',second,'admin',admin,'outsider',outsider,'platform',platform,
  'rule',(select id from public.platform_core_pot_rule_versions where version=1)));
 for i in 1..2 loop
  o:=extensions.gen_random_uuid();cash:=extensions.gen_random_uuid();rev:=extensions.gen_random_uuid();tax:=extensions.gen_random_uuid();
  fund:=extensions.gen_random_uuid();cl:=extensions.gen_random_uuid();j:=extensions.gen_random_uuid();net:=case i when 1 then 10000 else 30000 end;
  insert into public.organizations(id,legal_name,display_name,status,created_by)values(o,'TEST459 Client '||i,'TEST459 Client '||i,'ACTIVE',a);
  insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values(cash,o,'POT459_CASH','Cash','ASSET','MAD'),(rev,o,'POT459_CORE','Core','REVENUE','MAD'),(tax,o,'POT459_TAX','Tax','LIABILITY','MAD');
  insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
  values(j,o,'CREDIT_REVENUE_CLASSIFICATION','MAD','pot459',i::text,extensions.gen_random_uuid(),'2026-11-14 12:00+01','Synthetic subscription of one client',a);
  insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(o,j,cash,'DEBIT',net+net/5,'MAD'),(o,j,rev,'CREDIT',net,'MAD'),(o,j,tax,'CREDIT',net/5,'MAD');
  insert into public.credit_economic_funding_sources_v1(id,source_kind,source_id,organization_id,source_version_id,financial_journal_id,gross_minor,currency,paid_at,source_snapshot,source_hash,correlation_id)
  values(fund,'SUBSCRIPTION','pot459-'||fund,o,extensions.gen_random_uuid(),j,net+net/5,'MAD','2026-11-14 12:00+01','{}',repeat('1',64),extensions.gen_random_uuid());
  insert into public.credit_economic_classifications_v1(id,funding_source_id,version,fiscal_policy_id,allocation_policy_id,gross_minor,net_minor,tax_minor,core_minor,benefit_pool_minor,unallocated_credit_minor,classification_snapshot,content_hash,created_by,correlation_id)
  values(cl,fund,1,policy,policy,net+net/5,net,net/5,net,0,0,'{"fiscal_policy":{"policy_snapshot":{"recognition_accounts":{"core":{"code":"POT459_CORE"}}}}}',repeat('1',64),a,extensions.gen_random_uuid());
  insert into private.credit_economic_classification_journals_v1(classification_id,financial_journal_id,source_hash)values(cl,j,repeat('1',64));
  insert into public.credit_revenue_ledger_v1(funding_source_id,classification_id,entry_type,revenue_class,amount_minor,currency,source_key,source_hash,correlation_id)
  values(fund,cl,'CLASSIFY','CORE_SUBSCRIPTION_REVENUE',net,'MAD',cl::text,repeat('1',64),extensions.gen_random_uuid());
 end loop;
end$$;

create function pg_temp.as459(person text,aal text default 'aal2')returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object('sub',v->>person,'role','authenticated','aal',aal)::text,true) from pot459 where k='context'
$$;
create function pg_temp.book459()returns uuid language sql as $$select (v->>'book_id')::uuid from pot459 where k='book'$$;
create function pg_temp.screen459()returns jsonb language sql as $$select public.platform_core_pot_workspace_v1(pg_temp.book459())$$;
create function pg_temp.waiting459()returns bigint language sql as $$
 select count(*) from jsonb_array_elements(pg_temp.screen459()->'candidates') c where c->>'payerName' like 'TEST459%'
$$;
create function pg_temp.expense459(amount bigint,day date,key text,category text default 'MARKETING_COST')returns jsonb language sql as $$
 select public.record_platform_core_pot_expense_v1(pg_temp.book459(),category,amount,day,'Facture de publicité 459',key)
$$;
create function pg_temp.prepare459(beneficiary text,amount bigint,key text)returns jsonb language sql as $$
 select public.prepare_platform_core_pot_payment_v1(pg_temp.book459(),beneficiary,amount,'2026-11-15','Virement test 459',key)
$$;
create function pg_temp.confirm459(prepared text,beneficiary text,amount bigint,key text)returns jsonb language sql as $$
 select public.record_platform_core_pot_payout(pg_temp.book459(),beneficiary,amount,(v->>'journal_id')::uuid,'Virement '||key,repeat('a',64),key)
 from pot459 where k=prepared
$$;

set local role authenticated;

select pg_temp.as459('outsider');
select throws_ok($$select public.platform_core_pot_workspace_v1()$$,'42501','PLATFORM_CORE_POT_READ_DENIED','a user without a platform role cannot read the pot');

select pg_temp.as459('a');
select ok(exists(select 1 from jsonb_array_elements(public.platform_core_pot_workspace_v1()->'organizations') o,pot459 c where c.k='context' and o->>'id'=c.v->>'platform'),
 'before the pot is opened the screen offers the organisations that can hold it');
insert into pot459 select 'book',public.open_platform_core_pot_book((v->>'platform')::uuid,'MAD',(v->>'rule')::uuid,'pot459-open')from pot459 where k='context';
select is(pg_temp.waiting459(),2::bigint,'both client subscriptions wait to enter the pot');

select pg_temp.as459('a','aal1');
select throws_ok($$select pg_temp.expense459(4000,'2026-11-14','pot459-expense')$$,'42501','PLATFORM_CORE_POT_DENIED','an expense needs the second factor');
select pg_temp.as459('admin');
select is((pg_temp.screen459()->>'canWrite')::boolean,false,'an administrator reads the pot');
select throws_ok($$select pg_temp.expense459(4000,'2026-11-14','pot459-expense')$$,'42501','PLATFORM_CORE_POT_DENIED','but cannot write an expense');

select pg_temp.as459('a');
select throws_ok($$select pg_temp.expense459(4000,'2026-11-14','pot459-bad',  'REFUND_CREDIT_NOTE')$$,'22023','INVALID_PLATFORM_CORE_POT_EXPENSE','only marketing and operating charges are typed by hand');
select throws_ok($$select pg_temp.expense459(4000,(clock_timestamp()+interval '2 days')::date,'pot459-future')$$,'22023','INVALID_PLATFORM_CORE_POT_EXPENSE','a future expense is refused');
select throws_ok($$select pg_temp.expense459(4000,'2026-01-01','pot459-early')$$,'22023','INVALID_PLATFORM_CORE_POT_EXPENSE','an expense older than the rule is refused');
insert into pot459 values('expense',pg_temp.expense459(4000,'2026-11-14','pot459-expense'));
select is(pg_temp.expense459(4000,'2026-11-14','pot459-expense'),(select v from pot459 where k='expense'),'sending the same expense twice records it once');

select lives_ok($$select public.ingest_platform_core_pot_sources_v1(pg_temp.book459(),(c->>'journalId')::uuid,(c->>'ledgerId')::bigint,null,'Abonnement','pot459-ingest-'||(c->>'ledgerId'))
 from jsonb_array_elements(pg_temp.screen459()->'candidates') c where c->>'payerName' like 'TEST459%'$$,'the waiting subscriptions enter the pot');
select is(pg_temp.waiting459(),0::bigint,'an added subscription stops waiting');
select is(pg_temp.screen459()->'open',jsonb_build_object('revenueMinor','40000','costsMinor','4000','remainderMinor','36000','count',3),'the open lines add up before closing');

select lives_ok($$select public.close_platform_core_pot_period(pg_temp.book459(),'2026-11-12','2026-11-15',(c.v->>'rule')::uuid,(pg_temp.screen459()->>'asOf')::timestamptz,'Clôture de la période de test','pot459-close') from pot459 c where c.k='context'$$,
 'the period closes on what the screen showed');
select is(pg_temp.screen459()->'balances',jsonb_build_object('neoxaDueMinor','18000','asmaDueMinor','18000','neoxaPaidMinor','0','asmaPaidMinor','0'),'each partner is owed half of the remainder');
select is(pg_temp.screen459()->'closures'->0->>'needsRecalculation','false','a fresh closure is up to date');

select throws_ok($$select pg_temp.prepare459('NEOXA_JALIL',18001,'pot459-too-much')$$,'23514','INSUFFICIENT_PLATFORM_CORE_POT_BALANCE','a payment cannot exceed what is owed');
insert into pot459 values('pay-neoxa',pg_temp.prepare459('NEOXA_JALIL',18000,'pot459-pay-neoxa'));
select is(pg_temp.prepare459('NEOXA_JALIL',18000,'pot459-pay-neoxa'),(select v from pot459 where k='pay-neoxa'),'sending the same payment twice prepares it once');
select throws_ok($$select pg_temp.prepare459('NEOXA_JALIL',1,'pot459-again')$$,'23514','INSUFFICIENT_PLATFORM_CORE_POT_BALANCE','a payment waiting for confirmation is already counted');
select is(pg_temp.screen459()->'pendingPayments'->0->>'preparedByMe','true','the author sees that they prepared it');
select throws_ok($$select pg_temp.confirm459('pay-neoxa','NEOXA_JALIL',18000,'pot459-self')$$,'42501','PLATFORM_CORE_INDEPENDENT_REVIEW_REQUIRED','the author cannot confirm their own payment');

select pg_temp.as459('b');
select throws_ok($$select pg_temp.confirm459('pay-neoxa','ASMA_MATRICIA',18000,'pot459-wrong')$$,'23514','CORE_PAYOUT_JOURNAL_MISMATCH','a payment cannot be confirmed for the other partner');
select lives_ok($$select pg_temp.confirm459('pay-neoxa','NEOXA_JALIL',18000,'pot459-confirm')$$,'a second finance user confirms it');
select is(pg_temp.screen459()->'balances'->>'neoxaDueMinor','0','the confirmed payment empties the share');
select is(jsonb_array_length(pg_temp.screen459()->'pendingPayments'),0,'nothing waits any more');
select throws_ok($$select public.cancel_platform_core_pot_payment_v1(pg_temp.book459(),(v->>'journal_id')::uuid,'Erreur de saisie') from pot459 where k='pay-neoxa'$$,
 '23514','PLATFORM_CORE_POT_PAYMENT_ALREADY_CONFIRMED','a confirmed payment cannot be cancelled');

select pg_temp.as459('a');
insert into pot459 values('pay-asma',pg_temp.prepare459('ASMA_MATRICIA',5000,'pot459-pay-asma'));
select lives_ok($$select public.cancel_platform_core_pot_payment_v1(pg_temp.book459(),(v->>'journal_id')::uuid,'Montant saisi par erreur') from pot459 where k='pay-asma'$$,'a mistake is cancelled');
select lives_ok($$select public.cancel_platform_core_pot_payment_v1(pg_temp.book459(),(v->>'journal_id')::uuid,'Montant saisi par erreur') from pot459 where k='pay-asma'$$,'sending the same cancellation twice is harmless');
select is(jsonb_array_length(pg_temp.screen459()->'pendingPayments'),0,'a cancelled payment leaves the list');
select pg_temp.as459('b');
select throws_ok($$select pg_temp.confirm459('pay-asma','ASMA_MATRICIA',5000,'pot459-cancelled')$$,'23514','CORE_PAYOUT_JOURNAL_CANCELLED','a cancelled payment cannot be confirmed');

-- A journal of the same type written by hand, outside the screen, is not a prepared payment.
select pg_temp.as459('a');
insert into pot459 select 'by-hand',jsonb_build_object('journal_id',public.post_financial_journal(
 (c.v->>'platform')::uuid,'pot459-by-hand',null,'CORE_POT_PAYMENT_ASMA_MATRICIA','MAD','2026-11-15 12:00+00','Journal written by hand',
 (select jsonb_agg(jsonb_build_object('account_id',id,'direction',case code when 'CORE_POT_CASH_MAD' then 'CREDIT' else 'DEBIT' end,'amount_minor',100))
  from public.financial_accounts where organization_id=(c.v->>'platform')::uuid and code in('CORE_POT_CASH_MAD','CORE_POT_PARTNER_ASMA_MAD'))))
 from pot459 c where c.k='context';
select is(jsonb_array_length(pg_temp.screen459()->'pendingPayments'),0,'a journal written by hand is not listed as a payment');
select pg_temp.as459('b');
select throws_ok($$select pg_temp.confirm459('by-hand','ASMA_MATRICIA',100,'pot459-by-hand-confirm')$$,'23514','CORE_PAYOUT_JOURNAL_MISMATCH','nor can it be confirmed');

-- A new expense inside a closed period asks for the closure to be computed again.
select lives_ok($$select pg_temp.expense459(1000,'2026-11-15','pot459-late','OPERATING_CHARGE')$$,'a late charge is accepted');
select is(pg_temp.screen459()->'closures'->0->>'needsRecalculation','true','the closed period is flagged for recalculation');

reset role;
select is((select count(*) from public.audit_events where action in('platform.core_pot.payment.prepared','platform.core_pot.payment.cancelled')
 and organization_id=(select (v->>'platform')::uuid from pot459 where k='context')),3::bigint,'preparing and cancelling are audited');

select * from finish();
rollback;
