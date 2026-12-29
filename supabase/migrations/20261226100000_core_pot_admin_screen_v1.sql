-- Core + entry-fee pot: what the administration screen needs.
-- A role-gated read model, a platform expense and a partner payment written as balanced journals in the
-- accounts of the organisation that holds the pot, and a guard keeping a payment confirmation on the
-- partner it was prepared for. Shares, ingestion, closure and payout commands are unchanged.

create function private.core_pot_writer_v1() returns uuid
language plpgsql stable security definer set search_path=pg_catalog as $$
declare a uuid:=auth.uid();
begin
 if a is null or not private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],a)
  or (auth.jwt()->>'aal') is distinct from 'aal2' then
  raise exception 'PLATFORM_CORE_POT_DENIED' using errcode='42501';
 end if;
 return a;
end$$;

create function private.core_pot_account_v1(p_organization_id uuid,p_code text,p_name text,p_type text,p_currency text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare account public.financial_accounts%rowtype;
begin
 insert into public.financial_accounts(organization_id,code,name,account_type,currency)
 values(p_organization_id,p_code,p_name,p_type,p_currency) on conflict(organization_id,code) do nothing;
 select * into account from public.financial_accounts where organization_id=p_organization_id and code=p_code;
 if account.account_type<>p_type or btrim(account.currency)<>btrim(p_currency) then
  raise exception 'PLATFORM_CORE_POT_ACCOUNT_MISMATCH' using errcode='23514';
 end if;
 return account.id;
end$$;

create function private.core_pot_payment_prepared_v1(p_organization_id uuid,p_journal_id uuid) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select 1 from public.audit_events x where x.organization_id=p_organization_id
  and x.action='platform.core_pot.payment.prepared' and x.resource_id=p_journal_id::text)
$$;

create function public.record_platform_core_pot_expense_v1(
 p_book_id uuid,p_category text,p_amount_minor bigint,p_spent_on date,p_reason text,
 p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare b public.platform_core_pot_books%rowtype;first_day date;cash uuid;expense uuid;journal uuid;currency text;
begin
 perform private.core_pot_writer_v1();
 select * into b from public.platform_core_pot_books where id=p_book_id;
 select min(effective_from) into first_day from public.platform_core_pot_rule_versions where status='ACTIVE';
 if b.id is null or b.status<>'OPEN'
  or p_category is null or p_category not in('MARKETING_COST','OPERATING_CHARGE')
  or p_amount_minor is null or p_amount_minor not between 1 and 100000000000
  or p_spent_on is null or first_day is null or p_spent_on<first_day
  or p_spent_on>private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date
  or length(btrim(coalesce(p_reason,''))) not between 3 and 900
  or length(btrim(coalesce(p_idempotency_key,''))) not between 8 and 150
 then raise exception 'INVALID_PLATFORM_CORE_POT_EXPENSE' using errcode='22023';end if;
 currency:=btrim(b.currency);
 cash:=private.core_pot_account_v1(b.audit_organization_id,'CORE_POT_CASH_'||currency,'Caisse partagée — trésorerie','ASSET',currency);
 expense:=private.core_pot_account_v1(b.audit_organization_id,
  'CORE_POT_'||case p_category when 'MARKETING_COST' then 'MARKETING_' else 'OPERATING_' end||currency,
  case p_category when 'MARKETING_COST' then 'Caisse partagée — marketing' else 'Caisse partagée — charges' end,
  'EXPENSE',currency);
 journal:=public.post_financial_journal(
  b.audit_organization_id,'core-pot-expense:'||btrim(p_idempotency_key),null,'CORE_POT_EXPENSE',b.currency,
  private.at_time_zone_v1(p_spent_on+time '12:00','Africa/Casablanca'),btrim(p_reason),
  jsonb_build_array(
   jsonb_build_object('account_id',expense,'direction','DEBIT','amount_minor',p_amount_minor),
   jsonb_build_object('account_id',cash,'direction','CREDIT','amount_minor',p_amount_minor)),
  p_correlation_id);
 return public.post_platform_core_pot_entry(
  b.id,'COST',p_category,p_amount_minor,journal,'FINANCIAL_JOURNAL',journal::text,p_spent_on,btrim(p_reason),null,
  'core-pot-expense:'||btrim(p_idempotency_key),p_correlation_id);
end$$;

-- A payment already sent to a partner. It only counts once a second finance user confirms it
-- with record_platform_core_pot_payout, which refuses the author of the journal.
create function public.prepare_platform_core_pot_payment_v1(
 p_book_id uuid,p_beneficiary_code text,p_amount_minor bigint,p_paid_on date,p_reference text,
 p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare a uuid;b public.platform_core_pot_books%rowtype;currency text;cash uuid;partner uuid;journal uuid;
 journal_key text;due numeric;waiting numeric;first_time boolean;
begin
 a:=private.core_pot_writer_v1();
 select * into b from public.platform_core_pot_books where id=p_book_id;
 if b.id is null or b.status<>'OPEN'
  or p_beneficiary_code is null or p_beneficiary_code not in('NEOXA_JALIL','ASMA_MATRICIA')
  or p_amount_minor is null or p_amount_minor<=0
  or p_paid_on is null or p_paid_on>private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date
  or length(btrim(coalesce(p_reference,''))) not between 3 and 200
  or length(btrim(coalesce(p_idempotency_key,''))) not between 8 and 150
 then raise exception 'INVALID_PLATFORM_CORE_POT_PAYMENT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('platform-core-integrity-v1',0));
 currency:=btrim(b.currency);
 journal_key:='core-pot-payment:'||btrim(p_idempotency_key);
 first_time:=not exists(select 1 from public.financial_journals j where j.organization_id=b.audit_organization_id
   and j.idempotency_scope='finance.post_journal' and j.idempotency_key=journal_key);
 if first_time then
  select coalesce(sum(l.amount_minor),0) into due from public.platform_core_pot_distribution_ledger_entries l
   where l.book_id=b.id and l.beneficiary_code=p_beneficiary_code;
  select coalesce(sum(e.amount_minor),0) into waiting
   from public.financial_journals j
   join public.financial_entries e on e.journal_id=j.id and e.direction='DEBIT'
   where j.organization_id=b.audit_organization_id and j.currency=b.currency
    and j.journal_type='CORE_POT_PAYMENT_'||p_beneficiary_code
    and private.core_pot_payment_prepared_v1(j.organization_id,j.id)
    and not exists(select 1 from public.platform_core_pot_distribution_ledger_entries l where l.financial_journal_id=j.id and l.entry_type='PAYOUT')
    and not exists(select 1 from public.financial_journals c where c.organization_id=j.organization_id
      and c.idempotency_scope='finance.post_journal' and c.idempotency_key='core-pot-payment-cancel:'||j.id::text);
  if due-waiting<p_amount_minor then raise exception 'INSUFFICIENT_PLATFORM_CORE_POT_BALANCE' using errcode='23514';end if;
 end if;
 cash:=private.core_pot_account_v1(b.audit_organization_id,'CORE_POT_CASH_'||currency,'Caisse partagée — trésorerie','ASSET',currency);
 partner:=private.core_pot_account_v1(b.audit_organization_id,
  'CORE_POT_PARTNER_'||case p_beneficiary_code when 'NEOXA_JALIL' then 'NEOXA_' else 'ASMA_' end||currency,
  'Caisse partagée — part '||case p_beneficiary_code when 'NEOXA_JALIL' then 'Jalil-NEOXA' else 'Mme Asma-Matricia' end,
  'EQUITY',currency);
 journal:=public.post_financial_journal(
  b.audit_organization_id,journal_key,null,'CORE_POT_PAYMENT_'||p_beneficiary_code,b.currency,
  private.at_time_zone_v1(p_paid_on+time '12:00','Africa/Casablanca'),btrim(p_reference),
  jsonb_build_array(
   jsonb_build_object('account_id',partner,'direction','DEBIT','amount_minor',p_amount_minor),
   jsonb_build_object('account_id',cash,'direction','CREDIT','amount_minor',p_amount_minor)),
  p_correlation_id);
 if first_time then
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(b.audit_organization_id,a,'USER','platform.core_pot.payment.prepared','financial_journal',journal::text,p_correlation_id,
   jsonb_build_object('beneficiary_code',p_beneficiary_code,'amount_minor',p_amount_minor),repeat('0',64));
 end if;
 return jsonb_build_object('outcome','PLATFORM_CORE_POT_PAYMENT_PREPARED','journal_id',journal);
end$$;

-- A prepared payment entered by mistake is reversed line for line; journals are never edited.
create function public.cancel_platform_core_pot_payment_v1(
 p_book_id uuid,p_journal_id uuid,p_reason text,p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare a uuid;b public.platform_core_pot_books%rowtype;j public.financial_journals%rowtype;reversal uuid;lines jsonb;first_time boolean;
begin
 a:=private.core_pot_writer_v1();
 select * into b from public.platform_core_pot_books where id=p_book_id;
 select * into j from public.financial_journals where id=p_journal_id;
 if b.id is null or j.id is null or j.organization_id<>b.audit_organization_id or j.currency<>b.currency
  or j.journal_type not in('CORE_POT_PAYMENT_NEOXA_JALIL','CORE_POT_PAYMENT_ASMA_MATRICIA')
  or not private.core_pot_payment_prepared_v1(j.organization_id,j.id)
  or length(btrim(coalesce(p_reason,''))) not between 3 and 900
 then raise exception 'INVALID_PLATFORM_CORE_POT_PAYMENT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('platform-core-integrity-v1',0));
 if exists(select 1 from public.platform_core_pot_distribution_ledger_entries l where l.financial_journal_id=j.id and l.entry_type='PAYOUT') then
  raise exception 'PLATFORM_CORE_POT_PAYMENT_ALREADY_CONFIRMED' using errcode='23514';
 end if;
 first_time:=not exists(select 1 from public.financial_journals c where c.organization_id=j.organization_id
   and c.idempotency_scope='finance.post_journal' and c.idempotency_key='core-pot-payment-cancel:'||j.id::text);
 select jsonb_agg(jsonb_build_object('account_id',e.account_id,'direction',case e.direction when 'DEBIT' then 'CREDIT' else 'DEBIT' end,'amount_minor',e.amount_minor))
  into lines from public.financial_entries e where e.journal_id=j.id;
 reversal:=public.post_financial_journal(
  b.audit_organization_id,'core-pot-payment-cancel:'||j.id::text,null,'CORE_POT_PAYMENT_CANCELLED',b.currency,
  j.effective_at,btrim(p_reason),lines,p_correlation_id);
 if first_time then
  insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(b.audit_organization_id,a,'USER','platform.core_pot.payment.cancelled','financial_journal',j.id::text,p_correlation_id,
   jsonb_build_object('reversal_journal_id',reversal),repeat('0',64));
 end if;
 return jsonb_build_object('outcome','PLATFORM_CORE_POT_PAYMENT_CANCELLED','journal_id',j.id,'reversal_journal_id',reversal);
end$$;

create function private.guard_core_payment_preparation_v1() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare j public.financial_journals%rowtype;
begin
 if new.entry_type<>'PAYOUT' then return new;end if;
 select * into j from public.financial_journals where id=new.financial_journal_id;
 if j.journal_type like 'CORE\_POT\_PAYMENT\_%' and (j.journal_type<>'CORE_POT_PAYMENT_'||new.beneficiary_code
   or not private.core_pot_payment_prepared_v1(j.organization_id,j.id)) then
  raise exception 'CORE_PAYOUT_JOURNAL_MISMATCH' using errcode='23514';
 end if;
 if exists(select 1 from public.financial_journals c where c.organization_id=j.organization_id
   and c.idempotency_scope='finance.post_journal' and c.idempotency_key='core-pot-payment-cancel:'||j.id::text) then
  raise exception 'CORE_PAYOUT_JOURNAL_CANCELLED' using errcode='23514';
 end if;
 return new;
end$$;
create trigger core_payout_preparation before insert on public.platform_core_pot_distribution_ledger_entries
 for each row execute function private.guard_core_payment_preparation_v1();

-- One read for the whole screen: the mapping from a subscription classification to its journal is private,
-- so the browser session cannot assemble the list of receipts waiting to enter the pot by itself.
create function public.platform_core_pot_workspace_v1(p_book_id uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare a uuid:=auth.uid();b public.platform_core_pot_books%rowtype;rv public.platform_core_pot_rule_versions%rowtype;
 first_day date;as_of timestamptz:=clock_timestamp();result jsonb;
begin
 if a is null or not private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','FINANCE_MANAGER','READ_ONLY_AUDITOR'],a) then
  raise exception 'PLATFORM_CORE_POT_READ_DENIED' using errcode='42501';
 end if;
 if p_book_id is null then
  select * into b from public.platform_core_pot_books order by created_at,id limit 1;
 else
  select * into b from public.platform_core_pot_books where id=p_book_id;
  if b.id is null then raise exception 'PLATFORM_CORE_POT_BOOK_UNKNOWN' using errcode='22023';end if;
 end if;
 select * into rv from public.platform_core_pot_rule_versions where status='ACTIVE' order by version desc limit 1;
 select min(effective_from) into first_day from public.platform_core_pot_rule_versions where status='ACTIVE';

 result:=jsonb_build_object(
  'asOf',as_of,
  'today',private.at_time_zone_v1(as_of,'Africa/Casablanca')::date,
  'canWrite',private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],a),
  'rule',case when rv.id is null then null else jsonb_build_object('id',rv.id,'version',rv.version,'effectiveFrom',first_day,
   'neoxaBps',rv.neoxa_jalil_share_bps,'asmaBps',rv.asma_matricia_share_bps) end,
  'books',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'organizationName',o.display_name,'currency',btrim(k.currency),'status',k.status) order by k.created_at,k.id)
    from public.platform_core_pot_books k join public.organizations o on o.id=k.audit_organization_id),'[]'::jsonb),
  'organizations',case when b.id is not null then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'name',o.display_name) order by o.display_name,o.id)
    from (select id,display_name from public.organizations where status='ACTIVE' and not is_test_account order by display_name,id limit 2000) o),'[]'::jsonb) end,
  'bookId',b.id);

 if b.id is null then
  return result||jsonb_build_object('open',jsonb_build_object('revenueMinor','0','costsMinor','0','remainderMinor','0','count',0),
   'entries','[]'::jsonb,'entryCount',0,'closures','[]'::jsonb,
   'balances',jsonb_build_object('neoxaDueMinor','0','asmaDueMinor','0','neoxaPaidMinor','0','asmaPaidMinor','0'),
   'payouts','[]'::jsonb,'pendingPayments','[]'::jsonb,'candidates','[]'::jsonb,'candidateCount',0);
 end if;

 with latest as (
  select distinct on (c.period_start,c.period_end) c.* from public.platform_core_pot_closure_versions c
  where c.book_id=b.id order by c.period_start,c.period_end,c.version desc
 ), lines as (
  select e.*,
   exists(select 1 from latest l where e.effective_on between l.period_start and l.period_end and l.entry_cutoff_at>=e.created_at) as closed,
   exists(select 1 from public.platform_core_pot_entries r where r.reverses_entry_id=e.id) as reversed
  from public.platform_core_pot_entries e where e.book_id=b.id
 )
 select result||jsonb_build_object(
  'open',(select jsonb_build_object(
    'revenueMinor',coalesce(sum(case effect_type when 'REVENUE' then amount_minor when 'REVERSAL_REVENUE' then -amount_minor else 0 end),0)::text,
    'costsMinor',coalesce(sum(case effect_type when 'COST' then amount_minor when 'REVERSAL_COST' then -amount_minor else 0 end),0)::text,
    'remainderMinor',coalesce(sum(case effect_type when 'REVENUE' then amount_minor when 'COST' then -amount_minor
      when 'REVERSAL_REVENUE' then -amount_minor else amount_minor end),0)::text,
    'count',count(*)) from lines where not closed),
  'entries',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'date',x.effective_on,'effect',x.effect_type,'category',x.category,
     'amountMinor',x.amount_minor::text,'reason',x.reason,'payerName',x.payer_name,'closed',x.closed,'reversed',x.reversed) order by x.effective_on desc,x.created_at desc,x.id)
    from (select n.*,case when j.organization_id<>b.audit_organization_id then o.display_name end as payer_name
      from lines n join public.financial_journals j on j.id=n.financial_journal_id join public.organizations o on o.id=j.organization_id
      order by n.effective_on desc,n.created_at desc,n.id limit 200) x),'[]'::jsonb),
  'entryCount',(select count(*) from lines),
  'closures',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'periodStart',l.period_start,'periodEnd',l.period_end,'version',l.version,
     'revenueMinor',l.gross_revenue_ex_tax_minor::text,'costsMinor',l.costs_and_refunds_minor::text,'remainderMinor',l.distributable_remainder_minor::text,
     'neoxaMinor',(select p.amount_minor::text from public.platform_core_pot_allocations p where p.closure_version_id=l.id and p.beneficiary_code='NEOXA_JALIL'),
     'asmaMinor',(select p.amount_minor::text from public.platform_core_pot_allocations p where p.closure_version_id=l.id and p.beneficiary_code='ASMA_MATRICIA'),
     'closedAt',l.closed_at,
     'needsRecalculation',exists(select 1 from lines n where not n.closed and n.effective_on between l.period_start and l.period_end))
     order by l.period_start desc) from latest l),'[]'::jsonb)
 ) into result;

 result:=result||jsonb_build_object(
  'balances',(select jsonb_build_object(
    'neoxaDueMinor',coalesce(sum(amount_minor) filter(where beneficiary_code='NEOXA_JALIL'),0)::text,
    'asmaDueMinor',coalesce(sum(amount_minor) filter(where beneficiary_code='ASMA_MATRICIA'),0)::text,
    'neoxaPaidMinor',coalesce(-sum(amount_minor) filter(where beneficiary_code='NEOXA_JALIL' and entry_type='PAYOUT'),0)::text,
    'asmaPaidMinor',coalesce(-sum(amount_minor) filter(where beneficiary_code='ASMA_MATRICIA' and entry_type='PAYOUT'),0)::text)
    from public.platform_core_pot_distribution_ledger_entries where book_id=b.id),
  'payouts',coalesce((select jsonb_agg(jsonb_build_object('id',p.id::text,'beneficiary',p.beneficiary_code,'amountMinor',(-p.amount_minor)::text,
     'reference',p.reference_id,'at',p.created_at) order by p.id desc)
    from (select * from public.platform_core_pot_distribution_ledger_entries where book_id=b.id and entry_type='PAYOUT' order by id desc limit 100) p),'[]'::jsonb),
  'pendingPayments',coalesce((select jsonb_agg(jsonb_build_object('journalId',j.id,
     'beneficiary',substr(j.journal_type,length('CORE_POT_PAYMENT_')+1),
     'amountMinor',(select sum(e.amount_minor)::text from public.financial_entries e where e.journal_id=j.id and e.direction='DEBIT'),
     'paidOn',private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')::date,'reference',j.description,'preparedByMe',j.created_by=a) order by j.created_at,j.id)
    from public.financial_journals j
    where j.organization_id=b.audit_organization_id and j.currency=b.currency
     and j.journal_type in('CORE_POT_PAYMENT_NEOXA_JALIL','CORE_POT_PAYMENT_ASMA_MATRICIA')
     and private.core_pot_payment_prepared_v1(j.organization_id,j.id)
     and not exists(select 1 from public.platform_core_pot_distribution_ledger_entries l where l.financial_journal_id=j.id and l.entry_type='PAYOUT')
     and not exists(select 1 from public.financial_journals c where c.organization_id=j.organization_id
       and c.idempotency_scope='finance.post_journal' and c.idempotency_key='core-pot-payment-cancel:'||j.id::text)),'[]'::jsonb));

 with receipts as (
  select 'SUBSCRIPTION'::text as kind,l.id::text as ledger_id,j.id as journal_id,l.amount_minor::numeric as amount,
   private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')::date as day,o.display_name as payer
  from public.credit_revenue_ledger_v1 l
  join public.credit_economic_funding_sources_v1 f on f.id=l.funding_source_id and f.source_kind='SUBSCRIPTION'
  join public.credit_economic_classifications_v1 c on c.id=l.classification_id
  join private.credit_economic_classification_journals_v1 x on x.classification_id=c.id and x.source_hash=c.content_hash
  join public.financial_journals j on j.id=x.financial_journal_id and j.status='POSTED'
  join public.organizations o on o.id=j.organization_id
  where l.entry_type='CLASSIFY' and l.revenue_class='CORE_SUBSCRIPTION_REVENUE' and l.amount_minor>0 and l.currency=b.currency
   and not exists(select 1 from public.credit_economic_processing_events_v1 v where v.funding_source_id=f.id and v.status='SOURCE_REVIEW_REQUIRED')
   and not exists(select 1 from public.credit_revenue_ledger_v1 r where r.funding_source_id=f.id and r.entry_type in('REFUND','REVERSE'))
  union all
  select 'ENTRY_FEE',fe.id::text,j.id,
   (select coalesce(sum(e.amount_minor),0) from public.financial_entries e join public.financial_accounts ac on ac.id=e.account_id
     where e.journal_id=j.id and e.direction='CREDIT' and ac.account_type='REVENUE'),
   private.at_time_zone_v1(j.effective_at,'Africa/Casablanca')::date,o.display_name
  from public.franchise_entry_fee_ledger_entries fe
  join public.franchise_entry_fee_schedules s on s.id=fe.schedule_id
  join public.franchise_pnl_books p on p.id=s.book_id and p.franchise_type='STANDARD' and p.currency=b.currency
  join public.financial_journals j on j.id=fe.financial_journal_id and j.status='POSTED' and j.currency=b.currency
  join public.organizations o on o.id=p.franchise_organization_id
  where fe.entry_type in('PAYMENT','WITHHOLDING') and fe.amount_minor<0
   and not exists(select 1 from public.franchise_entry_fee_ledger_entries r where r.schedule_id=fe.schedule_id and r.entry_type='REVERSAL')
 ), waiting as (
  -- A receipt dated before the rule could never be closed, and would then block every payment.
  select * from receipts r where r.amount>0 and r.day>=first_day
   and not exists(select 1 from public.platform_core_pot_entries e where e.financial_journal_id=r.journal_id and e.reverses_entry_id is null)
 )
 select result||jsonb_build_object(
  'candidates',coalesce((select jsonb_agg(jsonb_build_object('kind',w.kind,'ledgerId',w.ledger_id,'journalId',w.journal_id,
     'amountMinor',w.amount::bigint::text,'date',w.day,'payerName',w.payer) order by w.day,w.ledger_id)
    from (select * from waiting order by day,ledger_id limit 200) w),'[]'::jsonb),
  'candidateCount',(select count(*) from waiting)
 ) into result;
 return result;
end$$;

revoke all on function private.core_pot_writer_v1(),private.core_pot_account_v1(uuid,text,text,text,text),
 private.core_pot_payment_prepared_v1(uuid,uuid),
 private.guard_core_payment_preparation_v1() from public,anon,authenticated,service_role;
revoke all on function
 public.record_platform_core_pot_expense_v1(uuid,text,bigint,date,text,text,uuid),
 public.prepare_platform_core_pot_payment_v1(uuid,text,bigint,date,text,text,uuid),
 public.cancel_platform_core_pot_payment_v1(uuid,uuid,text,uuid),
 public.platform_core_pot_workspace_v1(uuid)
from public,anon,authenticated,service_role;
grant execute on function
 public.record_platform_core_pot_expense_v1(uuid,text,bigint,date,text,text,uuid),
 public.prepare_platform_core_pot_payment_v1(uuid,text,bigint,date,text,text,uuid),
 public.cancel_platform_core_pot_payment_v1(uuid,uuid,text,uuid),
 public.platform_core_pot_workspace_v1(uuid)
to authenticated;
