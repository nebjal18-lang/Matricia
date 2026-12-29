-- Caisse 50/50 : les abonnements sont comptabilisés chez chaque client qui paie. La caisse exigeait que
-- l'écriture appartienne à l'organisation de la caisse et ne pouvait donc additionner aucun autre client.
-- Règle : un produit prouvé par sa source canonique (abonnement ou droit d'entrée) vient de n'importe quelle
-- organisation ; une charge saisie à la main reste dans les comptes de la caisse ; une annulation reste dans
-- les comptes de l'écriture qu'elle annule.
create or replace function private.core_pot_journal_organization_allowed_v1(
  p_book_organization uuid, p_journal_organization uuid, p_source_type text, p_reverses_entry_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'pg_catalog'
as $function$
  select coalesce(case
    when p_reverses_entry_id is not null then p_journal_organization = (
      select j.organization_id from public.platform_core_pot_entries e
      join public.financial_journals j on j.id = e.financial_journal_id where e.id = p_reverses_entry_id)
    -- core_source_amount_v1 (déclencheur) vérifie que l'écriture est bien celle de la source.
    when p_source_type in ('CREDIT_REVENUE_LEDGER', 'FRANCHISE_ENTRY_FEE_PAYMENT') then p_journal_organization is not null
    else p_journal_organization = p_book_organization
  end, false)
$function$;
revoke all on function private.core_pot_journal_organization_allowed_v1(uuid, uuid, text, uuid) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.guard_core_entry_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
declare b public.platform_core_pot_books%rowtype;j public.financial_journals%rowtype;x public.platform_core_pot_entries%rowtype;amount bigint;
begin
 perform pg_advisory_xact_lock(hashtextextended('platform-core-integrity-v1',0));
 select * into b from public.platform_core_pot_books where id=new.book_id;
 select * into j from public.financial_journals where id=new.financial_journal_id;
 if not private.core_pot_journal_organization_allowed_v1(b.audit_organization_id,j.organization_id,new.source_type,new.reverses_entry_id)
  or j.currency is distinct from b.currency or new.currency is distinct from b.currency
  or (new.reverses_entry_id is null and new.effective_on is distinct from (private.at_time_zone_v1(j.effective_at,'Africa/Casablanca'))::date) then raise exception 'CORE_SOURCE_CONTEXT_MISMATCH' using errcode='23514';end if;
 if new.reverses_entry_id is null then
  amount:=private.core_source_amount_v1(new.source_type,new.source_id,new.financial_journal_id,new.category);
  if amount<>new.amount_minor then raise exception 'CORE_SOURCE_NET_MISMATCH' using errcode='23514';end if;
  if (new.effect_type='REVENUE') is distinct from (new.category in('CORE_SUBSCRIPTION_REVENUE_ACQUIRED','ENTRY_FEE_ACQUIRED'))then raise exception 'CORE_SOURCE_EFFECT_MISMATCH' using errcode='23514';end if;
  if exists(select 1 from public.platform_core_pot_entries where financial_journal_id=j.id and reverses_entry_id is null)then raise exception 'CORE_SOURCE_ALREADY_RECOGNIZED' using errcode='23514';end if;
 else
  select * into x from public.platform_core_pot_entries where id=new.reverses_entry_id;
  if x.id is null or x.book_id<>new.book_id or x.category<>new.category or x.amount_minor<>new.amount_minor or new.effective_on<>x.effective_on
   or new.effect_type<>(case x.effect_type when 'REVENUE'then 'REVERSAL_REVENUE'when 'COST'then 'REVERSAL_COST'else ''end)
  then raise exception 'INVALID_PLATFORM_CORE_POT_REVERSAL' using errcode='23514';end if;
  -- Economic invalidation reverses recognition, not cash, at its original period.
  if new.source_type='CORE_SOURCE_INVALIDATION' then
   if new.source_id<>x.id::text or new.financial_journal_id<>x.financial_journal_id then raise exception 'CORE_SOURCE_CANONICAL_MISMATCH' using errcode='23514';end if;
   begin
    perform private.core_source_amount_v1(x.source_type,x.source_id,x.financial_journal_id,x.category);
    raise exception 'CORE_SOURCE_NOT_INVALIDATED' using errcode='23514';
   exception when check_violation then
    if sqlerrm<>'CORE_SOURCE_INVALIDATED'then raise;end if;
   end;
  else
   -- A manual correction must reverse every original accounting line exactly.
   if new.source_type<>'FINANCIAL_JOURNAL'or new.source_id<>j.id::text or j.id=x.financial_journal_id or exists(
    (select account_id,direction,sum(amount_minor) from public.financial_entries where journal_id=j.id group by account_id,direction
     except select account_id,case direction when 'DEBIT'then 'CREDIT'else 'DEBIT'end,sum(amount_minor) from public.financial_entries where journal_id=x.financial_journal_id group by account_id,direction)
    union all
    (select account_id,case direction when 'DEBIT'then 'CREDIT'else 'DEBIT'end,sum(amount_minor) from public.financial_entries where journal_id=x.financial_journal_id group by account_id,direction
     except select account_id,direction,sum(amount_minor) from public.financial_entries where journal_id=j.id group by account_id,direction)
   )then raise exception 'CORE_REVERSAL_JOURNAL_MISMATCH' using errcode='23514';end if;
  end if;
 end if;
 return new;
end$function$

;

CREATE OR REPLACE FUNCTION public.post_platform_core_pot_entry(p_book_id uuid, p_effect_type text, p_category text, p_amount_minor bigint, p_financial_journal_id uuid, p_source_type text, p_source_id text, p_effective_on date, p_reason text, p_reverses_entry_id uuid, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
declare a uuid:=auth.uid();b public.platform_core_pot_books%rowtype;j public.financial_journals%rowtype;x public.platform_core_pot_entries%rowtype;h text;r jsonb;e uuid;
begin
 select * into b from public.platform_core_pot_books where id=p_book_id;
 select * into j from public.financial_journals where id=p_financial_journal_id;
 if a is null or b.id is null or not private.has_platform_role(array['SUPER_ADMIN','FINANCE_MANAGER'],a)or (auth.jwt()->>'aal')is distinct from 'aal2'then
  raise exception 'PLATFORM_CORE_POT_POST_DENIED'using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended('platform-core-integrity-v1',0));
 h:=private.canonical_request_hash(jsonb_build_object(
  'book',b.id,'effect',p_effect_type,'category',p_category,'amount',p_amount_minor,'journal',j.id,
  'source_type',p_source_type,'source_id',p_source_id,'effective_on',p_effective_on,'reason',p_reason,'reverses',p_reverses_entry_id
 ));
 r:=private.begin_contract_command(b.audit_organization_id,'platform.core_pot.post.'||b.id::text,p_idempotency_key,h,a);
 if r is not null then return r;end if;
 if b.status<>'OPEN'or p_effect_type not in('REVENUE','COST','REVERSAL_REVENUE','REVERSAL_COST')
  or p_category not in('CORE_SUBSCRIPTION_REVENUE_ACQUIRED','ENTRY_FEE_ACQUIRED','REFUND_CREDIT_NOTE','MARKETING_COST','OPERATING_CHARGE')
  or p_amount_minor<=0 or j.id is null or not private.core_pot_journal_organization_allowed_v1(b.audit_organization_id,j.organization_id,p_source_type,p_reverses_entry_id)
  or j.currency<>b.currency or j.status<>'POSTED'
  or length(btrim(coalesce(p_reason,'')))not between 3 and 1000
 then raise exception 'INVALID_PLATFORM_CORE_POT_ENTRY'using errcode='22023';end if;
 -- Entry fees from IT books must never enter this pot (IT entry fee is structurally zero / exempt).
 if p_category='ENTRY_FEE_ACQUIRED'and p_source_type='FRANCHISE_ENTRY_FEE_PAYMENT'and exists(
  select 1 from public.franchise_entry_fee_ledger_entries fe
  join public.franchise_entry_fee_schedules s on s.id=fe.schedule_id
  join public.franchise_pnl_books pb on pb.id=s.book_id
  where fe.id::text=p_source_id and pb.franchise_type='IT'
 )then raise exception 'IT_ENTRY_FEE_EXCLUDED_FROM_PLATFORM_POT'using errcode='23514';end if;
 if p_effect_type in('REVERSAL_REVENUE','REVERSAL_COST')then
  select * into x from public.platform_core_pot_entries where id=p_reverses_entry_id and book_id=b.id;
  if not found or x.amount_minor<>p_amount_minor
   or(p_effect_type='REVERSAL_REVENUE'and x.effect_type<>'REVENUE')
   or(p_effect_type='REVERSAL_COST'and x.effect_type<>'COST')
   or exists(select 1 from public.platform_core_pot_entries where reverses_entry_id=x.id)
  then raise exception 'INVALID_PLATFORM_CORE_POT_REVERSAL'using errcode='22023';end if;
 elsif p_reverses_entry_id is not null then raise exception 'INVALID_PLATFORM_CORE_POT_REVERSAL'using errcode='22023';
 end if;
 insert into public.platform_core_pot_entries(
  book_id,effect_type,category,amount_minor,currency,financial_journal_id,source_type,source_id,effective_on,reason,reverses_entry_id,correlation_id,created_by
 )values(b.id,p_effect_type,p_category,p_amount_minor,b.currency,j.id,p_source_type,p_source_id,p_effective_on,p_reason,p_reverses_entry_id,p_correlation_id,a)
 returning id into e;
 r:=jsonb_build_object('outcome','PLATFORM_CORE_POT_ENTRY_POSTED','entry_id',e,'book_id',b.id);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(b.audit_organization_id,a,'USER','platform.core_pot.entry.posted','platform_core_pot_entry',e::text,p_correlation_id,jsonb_build_object('category',p_category,'amount_minor',p_amount_minor,'source_organization_id',j.organization_id),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(b.audit_organization_id,'platform_core_pot_book',b.id::text,'PlatformCorePotEntryPostedV1',p_correlation_id,r,p_idempotency_key);
 perform private.finish_contract_command(b.audit_organization_id,'platform.core_pot.post.'||b.id::text,p_idempotency_key,r);
 return r;
end$function$

;
