begin;
set local search_path=public,extensions,pg_temp;
select no_plan();
grant usage on schema extensions to authenticated;
create temp table pot458(k text primary key,v jsonb);
grant all on pot458 to authenticated;

-- Privileged fixture setup only: a platform organisation holds the pot, two other organisations each pay a
-- subscription booked in their own accounts. Every command below uses the real authenticated role.
do $$
declare a uuid:=extensions.gen_random_uuid();platform uuid:=extensions.gen_random_uuid();o uuid;cash uuid;rev uuid;tax uuid;
 policy uuid:=extensions.gen_random_uuid();fund uuid;cl uuid;j uuid;l bigint;i integer;rule uuid;net bigint;expense uuid;
begin
 insert into auth.users(id,email)values(a,'pot458-'||a||'@example.invalid');
 insert into public.organizations(id,legal_name,display_name,status,created_by)values(platform,'TEST458 Platform','TEST458 Platform','ACTIVE',a);
 insert into public.platform_user_roles(user_id,role_code)values(a,'FINANCE_MANAGER');
 insert into public.credit_revenue_policy_versions_v1(id,policy_kind,source_kind,source_version_id,version,currency,environment,valid_from,policy_snapshot,content_hash,reason,created_by,idempotency_key,correlation_id)
 values(policy,'FISCAL','SUBSCRIPTION',extensions.gen_random_uuid(),1,'MAD','DEVELOPMENT','2026-01-01','{}',repeat('1',64),'Isolated pot regression policy',a,'pot458-policy',extensions.gen_random_uuid());
 select id into rule from public.platform_core_pot_rule_versions where version=1;
 insert into pot458 values('context',jsonb_build_object('actor',a,'platform',platform,'rule',rule));
 for i in 1..2 loop
  o:=extensions.gen_random_uuid();cash:=extensions.gen_random_uuid();rev:=extensions.gen_random_uuid();tax:=extensions.gen_random_uuid();
  fund:=extensions.gen_random_uuid();cl:=extensions.gen_random_uuid();j:=extensions.gen_random_uuid();net:=case i when 1 then 10000 else 30000 end;
  insert into public.organizations(id,legal_name,display_name,status,created_by)values(o,'TEST458 Client '||i,'TEST458 Client '||i,'ACTIVE',a);
  insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values(cash,o,'POT458_CASH','Cash','ASSET','MAD'),(rev,o,'POT458_CORE','Core','REVENUE','MAD'),(tax,o,'POT458_TAX','Tax','LIABILITY','MAD');
  insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)
  values(j,o,'CREDIT_REVENUE_CLASSIFICATION','MAD','pot458',i::text,extensions.gen_random_uuid(),'2026-11-14 12:00+01','Synthetic subscription of one client',a);
  insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(o,j,cash,'DEBIT',net+net/5,'MAD'),(o,j,rev,'CREDIT',net,'MAD'),(o,j,tax,'CREDIT',net/5,'MAD');
  insert into public.credit_economic_funding_sources_v1(id,source_kind,source_id,organization_id,source_version_id,financial_journal_id,gross_minor,currency,paid_at,source_snapshot,source_hash,correlation_id)
  values(fund,'SUBSCRIPTION','pot458-'||fund,o,extensions.gen_random_uuid(),j,net+net/5,'MAD','2026-11-14 12:00+01','{}',repeat('1',64),extensions.gen_random_uuid());
  insert into public.credit_economic_classifications_v1(id,funding_source_id,version,fiscal_policy_id,allocation_policy_id,gross_minor,net_minor,tax_minor,core_minor,benefit_pool_minor,unallocated_credit_minor,classification_snapshot,content_hash,created_by,correlation_id)
  values(cl,fund,1,policy,policy,net+net/5,net,net/5,net,0,0,'{"fiscal_policy":{"policy_snapshot":{"recognition_accounts":{"core":{"code":"POT458_CORE"}}}}}',repeat('1',64),a,extensions.gen_random_uuid());
  insert into private.credit_economic_classification_journals_v1(classification_id,financial_journal_id,source_hash)values(cl,j,repeat('1',64));
  insert into public.credit_revenue_ledger_v1(funding_source_id,classification_id,entry_type,revenue_class,amount_minor,currency,source_key,source_hash,correlation_id)
  values(fund,cl,'CLASSIFY','CORE_SUBSCRIPTION_REVENUE',net,'MAD',cl::text,repeat('1',64),extensions.gen_random_uuid())returning id into l;
  insert into pot458 values('client'||i,jsonb_build_object('organization',o,'fund',fund,'journal',j,'ledger',l,'cash',cash,'rev',rev,'tax',tax));
  -- A charge booked in a client's accounts, which must never reduce the pot.
  if i=1 then
   expense:=extensions.gen_random_uuid();j:=extensions.gen_random_uuid();
   insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values(expense,o,'POT458_COST','Cost','EXPENSE','MAD');
   insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)values(j,o,'EXPENSE','MAD','pot458','client-expense',extensions.gen_random_uuid(),'2026-11-14 12:00+01','Client expense',a);
   insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(o,j,expense,'DEBIT',9000,'MAD'),(o,j,cash,'CREDIT',9000,'MAD');
   insert into pot458 values('client-expense',to_jsonb(j));
  end if;
 end loop;
 cash:=extensions.gen_random_uuid();expense:=extensions.gen_random_uuid();j:=extensions.gen_random_uuid();
 insert into public.financial_accounts(id,organization_id,code,name,account_type,currency)values(cash,platform,'POT458_CASH','Cash','ASSET','MAD'),(expense,platform,'POT458_COST','Marketing','EXPENSE','MAD');
 insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)values(j,platform,'EXPENSE','MAD','pot458','platform-expense',extensions.gen_random_uuid(),'2026-11-14 12:00+01','Platform marketing',a);
 insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(platform,j,expense,'DEBIT',4000,'MAD'),(platform,j,cash,'CREDIT',4000,'MAD');
 insert into pot458 values('platform-expense',to_jsonb(j));
 -- Exact reversal of client 1, written once in the platform accounts (refused) and once in the client's.
 j:=extensions.gen_random_uuid();
 insert into public.financial_journals(id,organization_id,journal_type,currency,idempotency_scope,idempotency_key,correlation_id,effective_at,description,created_by)values(j,platform,'REVERSAL','MAD','pot458','foreign-reversal',extensions.gen_random_uuid(),'2026-11-14 12:00+01','Reversal in the wrong accounts',a);
 insert into public.financial_entries(organization_id,journal_id,account_id,direction,amount_minor,currency)values(platform,j,cash,'CREDIT',4000,'MAD'),(platform,j,expense,'DEBIT',4000,'MAD');
 insert into pot458 values('foreign-reversal',to_jsonb(j));
end$$;

set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('sub',v->>'actor','role','authenticated','aal','aal2')::text,true) from pot458 where k='context';
insert into pot458 select 'book',public.open_platform_core_pot_book((v->>'platform')::uuid,'MAD',(v->>'rule')::uuid,'pot458-open')from pot458 where k='context';

create function pg_temp.ingest458(n integer)returns jsonb language sql as $$
 select public.ingest_platform_core_pot_sources_v1((b.v->>'book_id')::uuid,(s.v->>'journal')::uuid,(s.v->>'ledger')::bigint,null,'Subscription of one client','pot458-ingest-'||n)from pot458 b,pot458 s where b.k='book'and s.k='client'||n
$$;
create function pg_temp.cost458(journal_key text,amount bigint,key text)returns jsonb language sql as $$
 select public.post_platform_core_pot_entry((b.v->>'book_id')::uuid,'COST','MARKETING_COST',amount,(j.v#>>'{}')::uuid,'FINANCIAL_JOURNAL',j.v#>>'{}','2026-11-14','Marketing charged to the pot',null,key)from pot458 b,pot458 j where b.k='book'and j.k=journal_key
$$;
create function pg_temp.close458(key text)returns jsonb language sql as $$
 select public.close_platform_core_pot_period((b.v->>'book_id')::uuid,'2026-11-12','2026-11-15',(c.v->>'rule')::uuid,clock_timestamp(),'Closure of two client subscriptions',key)from pot458 b,pot458 c where b.k='book'and c.k='context'
$$;

select lives_ok($$select pg_temp.ingest458(1)$$,'the first client subscription enters the pot');
select lives_ok($$select pg_temp.ingest458(2)$$,'the second client subscription enters the same pot');
select throws_ok($$select pg_temp.cost458('client-expense',9000,'pot458-client-cost')$$,'22023','INVALID_PLATFORM_CORE_POT_ENTRY','a charge from a client account cannot reduce the pot');
select lives_ok($$select pg_temp.cost458('platform-expense',4000,'pot458-cost')$$,'a platform charge enters the pot');
insert into pot458 values('close',pg_temp.close458('pot458-close'));
select is((select (v->>'gross_revenue_ex_tax_minor')::bigint from pot458 where k='close'),40000::bigint,'the pot adds up both clients, without VAT');
select is((select (v->>'distributable_remainder_minor')::bigint from pot458 where k='close'),36000::bigint,'the platform charge is deducted before sharing');
select results_eq(
 $$select beneficiary_code,amount_minor from public.platform_core_pot_allocations where closure_version_id=(select (v->>'closure_version_id')::uuid from pot458 where k='close') order by 1$$,
 $$values ('ASMA_MATRICIA'::text,18000::bigint),('NEOXA_JALIL'::text,18000::bigint)$$,
 'the remainder is shared 50/50');

reset role;
select is(
 (select metadata->>'source_organization_id' from public.audit_events where action='platform.core_pot.entry.posted' and metadata->>'amount_minor'='30000' order by occurred_at desc limit 1),
 (select v->>'organization' from pot458 where k='client2'),
 'the audit trail names the organisation that paid');
set local role authenticated;
select throws_ok(
 $$select public.post_platform_core_pot_entry((b.v->>'book_id')::uuid,'REVERSAL_REVENUE','CORE_SUBSCRIPTION_REVENUE_ACQUIRED',10000,(j.v#>>'{}')::uuid,'FINANCIAL_JOURNAL',j.v#>>'{}','2026-11-14','Reversal from foreign accounts',(select id from public.platform_core_pot_entries where amount_minor=10000 and effect_type='REVENUE'),'pot458-foreign-reversal')from pot458 b,pot458 j where b.k='book'and j.k='foreign-reversal'$$,
 '22023','INVALID_PLATFORM_CORE_POT_ENTRY','a reversal must be written in the accounts it cancels');

-- A refund of the second client invalidates its source: the pot reverses it by itself.
reset role;
insert into public.credit_economic_processing_events_v1(funding_source_id,status,reason_code,context_hash,details,correlation_id)
 select(v->>'fund')::uuid,'SOURCE_REVIEW_REQUIRED','NATIVE_REFUND_REQUIRES_FISCAL_REVERSAL',repeat('5',64),'{}',extensions.gen_random_uuid()from pot458 where k='client2';
set local role authenticated;
insert into pot458 values('after-refund',pg_temp.close458('pot458-after-refund'));
select is((select (v->>'distributable_remainder_minor')::bigint from pot458 where k='after-refund'),6000::bigint,'a refunded subscription leaves the next closure');

select * from finish();
rollback;
