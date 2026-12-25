-- Commission des missions : le prix HT saisi est borné par le devis signé, et l'encaissement de la
-- commission par Matricia est tracé. Aucune facture ni écriture comptable n'est créée ici : la
-- facturation de la commission (TVA comprise) reste à décider.

-- Part HT d'un paiement TTC, d'après les lignes du devis signé.
-- suggested_minor : proportion HT/TTC du devis. max_minor : avec le plus petit taux de TVA des lignes,
-- borne sûre quand les taux sont mélangés. Sans ligne de devis, le montant payé reste la borne.
create function private.direct_payment_price_ex_tax_v1(p_payment_id uuid, out suggested_minor bigint, out max_minor bigint)
returns record language sql stable security definer set search_path to 'pg_catalog','public' as $$
 select coalesce(round(p.declared_paid_minor::numeric*sum(i.subtotal_minor)/nullif(sum(i.total_minor),0))::bigint,p.declared_paid_minor),
  coalesce(ceil(p.declared_paid_minor::numeric*10000/(10000+min(i.tax_rate_basis_points)))::bigint,p.declared_paid_minor)
 from public.direct_client_provider_payments p
 left join public.contract_versions v on v.id=p.contract_version_id
 left join public.quote_items i on i.quote_version_id=v.selected_quote_version_id
 where p.id=p_payment_id
 group by p.id
$$;
revoke all on function private.direct_payment_price_ex_tax_v1(uuid) from public,anon,authenticated,service_role;

-- File de répartition : ajoute le prix HT proposé, à la place du montant payé TTC.
create or replace function public.list_commission_allocation_candidates_v1(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','private' as $$
begin
 if not private.mission_commission_read_access(auth.uid()) then raise exception 'MISSION_COMMISSION_READ_DENIED' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.paid_at desc) from (
  select p.id as payment_id,p.mission_id,p.client_organization_id,p.provider_organization_id,
   (select o.display_name from public.organizations o where o.id=p.client_organization_id) as client_name,
   (select o.display_name from public.organizations o where o.id=p.provider_organization_id) as provider_name,
   p.contractual_amount_minor::text as contractual_amount_minor,p.declared_paid_minor::text as declared_paid_minor,p.currency,p.paid_at,p.payment_method,p.provider_reference,
   (select x.suggested_minor::text from private.direct_payment_price_ex_tax_v1(p.id) x) as suggested_price_ex_tax_minor,
   coalesce((select r.source_franchise_id from public.franchise_network_referrals r where r.target_organization_id in(p.client_organization_id,p.provider_organization_id) order by r.target_organization_id=p.provider_organization_id desc limit 1),
    (select f.id from public.franchises f where f.operator_organization_id=p.provider_organization_id limit 1)) as suggested_franchise_id
  from public.direct_client_provider_payments p
  where p.mission_id is not null
   and (p.confirmation_status='CONFIRMED' or exists(select 1 from public.direct_payment_decisions_v1 d where d.payment_id=p.id and d.decision='CONFIRMED'))
   and not exists(select 1 from public.mission_commission_allocations m where m.payment_evidence_id=p.id)
  order by p.paid_at desc limit least(greatest(coalesce(p_limit,50),1),200)) t),'[]'::jsonb);
end$$;

-- La répartition refuse un prix HT supérieur à la part HT du montant payé (montant TTC saisi par erreur).
create or replace function public.allocate_mission_commission_v2(p_payment_evidence_id uuid, p_franchise_id uuid, p_price_ex_tax_minor bigint, p_fees jsonb, p_idempotency_key text, p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'private', 'extensions'
as $function$
declare a uuid:=auth.uid(); p public.direct_client_provider_payments%rowtype; rule uuid; cats text[]; attribution jsonb; calc jsonb;
 fees bigint:=0; fee jsonb; n integer:=0; h text; r jsonb; alloc uuid; inviter uuid;
begin
 if not private.mission_commission_write_access(a) then raise exception 'MISSION_COMMISSION_ALLOCATION_DENIED' using errcode='42501'; end if;
 if p_payment_evidence_id is null or p_price_ex_tax_minor is null or p_price_ex_tax_minor<=0
  or jsonb_typeof(coalesce(p_fees,'[]'::jsonb))<>'array' or jsonb_array_length(coalesce(p_fees,'[]'::jsonb))>50
  or length(coalesce(p_idempotency_key,'')) not between 8 and 200 then raise exception 'INVALID_MISSION_COMMISSION_ALLOCATION' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('payment',p_payment_evidence_id,'franchise',p_franchise_id,'price',p_price_ex_tax_minor,'fees',coalesce(p_fees,'[]'::jsonb)));
 r:=private.begin_admin_command('finance.mission_commission.allocate',p_idempotency_key,h,a); if r is not null then return r; end if;
 select * into p from public.direct_client_provider_payments where id=p_payment_evidence_id for share;
 if not found or p.mission_id is null or not (p.confirmation_status='CONFIRMED' or exists(select 1 from public.direct_payment_decisions_v1 d where d.payment_id=p.id and d.decision='CONFIRMED')) or p_price_ex_tax_minor>p.declared_paid_minor then
  raise exception 'INVALID_MISSION_COMMISSION_ALLOCATION' using errcode='22023';
 end if;
 if p_price_ex_tax_minor>(select x.max_minor from private.direct_payment_price_ex_tax_v1(p.id) x) then
  raise exception 'MISSION_COMMISSION_PRICE_ABOVE_CONTRACT' using errcode='22023';
 end if;
 -- Serializes every allocation of this client so the one-time introduction bonus is decided once.
 perform pg_advisory_xact_lock(hashtextextended('mission-commission-client:'||p.client_organization_id::text,0));
 if exists(select 1 from public.mission_commission_allocations where payment_evidence_id=p.id) then raise exception 'MISSION_COMMISSION_ALREADY_ALLOCATED' using errcode='23505'; end if;
 rule:=private.mission_commission_rule_at_v2(p.paid_at);
 if rule is null then raise exception 'MISSION_COMMISSION_NO_RULE_AT_PAYMENT' using errcode='22023'; end if;
 select fee_categories into cats from public.mission_commission_rule_versions where id=rule;
 for fee in select value from jsonb_array_elements(coalesce(p_fees,'[]'::jsonb)) loop
  if jsonb_typeof(fee)<>'object' or not (fee->>'category'=any(cats)) or coalesce(fee->>'amount_minor','')!~'^[1-9]\d{0,15}$'
   or length(btrim(coalesce(fee->>'reference',''))) not between 3 and 200 then raise exception 'INVALID_MISSION_COMMISSION_FEE' using errcode='22023'; end if;
  fees:=fees+(fee->>'amount_minor')::bigint;
 end loop;
 attribution:=private.mission_commission_case_v2(p_franchise_id,p.client_organization_id,p.provider_organization_id);
 inviter:=(attribution->>'inviting_provider_organization_id')::uuid;
 calc:=private.mission_commission_compute_v2(rule,attribution->>'case_code',p_price_ex_tax_minor,fees);
 insert into public.mission_commission_allocations(payment_evidence_id,mission_id,franchise_id,client_organization_id,provider_organization_id,inviting_provider_organization_id,
  case_code,rule_version_id,rule_snapshot,attribution_snapshot,commission_rate_bps,price_ex_tax_minor,commission_minor,fees_minor,net_commission_minor,subcontractor_minor,currency,paid_at,correlation_id,created_by)
 values(p.id,p.mission_id,(attribution->>'franchise_id')::uuid,p.client_organization_id,p.provider_organization_id,inviter,attribution->>'case_code',rule,private.mission_commission_rule_json_v2(rule),attribution,
  (calc->>'commission_rate_bps')::integer,p_price_ex_tax_minor,(calc->>'commission_minor')::bigint,fees,(calc->>'net_commission_minor')::bigint,(calc->>'subcontractor_minor')::bigint,p.currency,p.paid_at,p_correlation_id,a)
 returning id into alloc;
 if inviter is not null then
  insert into public.mission_commission_introduction_bonuses(client_organization_id,inviting_provider_organization_id,allocation_id) values(p.client_organization_id,inviter,alloc);
 end if;
 for fee in select value from jsonb_array_elements(coalesce(p_fees,'[]'::jsonb)) loop
  n:=n+1;
  insert into public.mission_commission_fee_lines(allocation_id,line_no,category,amount_minor,reference) values(alloc,n,fee->>'category',(fee->>'amount_minor')::bigint,btrim(fee->>'reference'));
 end loop;
 insert into public.mission_commission_ledger_entries(allocation_id,beneficiary_code,numerator,denominator,amount_minor,rounding_adjustment_minor,currency)
 select alloc,s->>'beneficiary_code',(s->>'numerator')::integer,(s->>'denominator')::integer,(s->>'amount_minor')::bigint,(s->>'rounding_adjustment_minor')::integer,p.currency
 from jsonb_array_elements(calc->'shares') s;
 r:=jsonb_build_object('outcome','MISSION_COMMISSION_ALLOCATED','allocation_id',alloc,'case_code',attribution->>'case_code','rule_version_id',rule,
  'commission_minor',calc->'commission_minor','net_commission_minor',calc->'net_commission_minor','subcontractor_minor',calc->'subcontractor_minor','shares',calc->'shares');
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
 values(p.provider_organization_id,a,'USER','finance.mission_commission.allocated','mission_commission_allocation',alloc::text,p_correlation_id,
  jsonb_build_object('case_code',attribution->>'case_code','rule_version_id',rule,'net_commission_minor',calc->'net_commission_minor','introduction_bonus',inviter is not null),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
 values(p.provider_organization_id,'mission_commission_allocation',alloc::text,'MissionCommissionAllocatedV2',p_correlation_id,r,'mission_commission.allocated:'||p.id::text);
 perform private.finish_admin_command('finance.mission_commission.allocate',p_idempotency_key,a,r);
 return r;
end$function$;

-- Encaissements de la commission : ajoutés, jamais modifiés. Montant HT reçu par Matricia.
create table public.mission_commission_receipts_v1(
 id uuid primary key default extensions.gen_random_uuid(),
 allocation_id uuid not null references public.mission_commission_allocations(id) on delete restrict,
 provider_organization_id uuid not null references public.organizations(id) on delete restrict,
 amount_minor bigint not null check(amount_minor>0),
 currency char(3) not null check(currency~'^[A-Z]{3}$'),
 received_on date not null,
 payment_method text not null check(payment_method in('BANK_TRANSFER','CARD','CHECK','CASH','OTHER')),
 reference text not null check(length(btrim(reference)) between 3 and 200),
 recorded_by uuid not null references auth.users(id),
 recorded_at timestamptz not null default clock_timestamp(),
 correlation_id uuid not null,
 unique(allocation_id,reference)
);
alter table public.mission_commission_receipts_v1 enable row level security;
alter table public.mission_commission_receipts_v1 force row level security;
create policy mission_commission_receipts_v1_read on public.mission_commission_receipts_v1 for select to authenticated
 using(private.mission_commission_read_access(auth.uid())
  or private.has_org_role(provider_organization_id,array['PROVIDER_OWNER','PROVIDER_ACCOUNTING'],auth.uid()));
create trigger mission_commission_receipts_v1_immutable before update or delete on public.mission_commission_receipts_v1
 for each row execute function private.prevent_update_delete();
revoke all on public.mission_commission_receipts_v1 from public,anon,authenticated,service_role;
grant select on public.mission_commission_receipts_v1 to authenticated;

create function public.record_mission_commission_receipt_v1(p_allocation_id uuid,p_amount_minor bigint,p_received_on date,p_payment_method text,p_reference text,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public','private','extensions' as $$
declare a uuid:=auth.uid(); m public.mission_commission_allocations%rowtype; h text; r jsonb; receipt uuid; received bigint; ref text:=btrim(coalesce(p_reference,''));
begin
 if not private.mission_commission_write_access(a) then raise exception 'MISSION_COMMISSION_RECEIPT_DENIED' using errcode='42501'; end if;
 if p_allocation_id is null or p_amount_minor is null or p_amount_minor<=0 or p_received_on is null
  or coalesce(p_payment_method,'') not in('BANK_TRANSFER','CARD','CHECK','CASH','OTHER')
  or length(ref) not between 3 and 200 or length(coalesce(p_idempotency_key,'')) not between 8 and 200 then
  raise exception 'INVALID_MISSION_COMMISSION_RECEIPT' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('allocation',p_allocation_id,'amount',p_amount_minor,'received_on',p_received_on,'method',p_payment_method,'reference',ref));
 r:=private.begin_admin_command('finance.mission_commission.receipt.record',p_idempotency_key,h,a); if r is not null then return r; end if;
 perform pg_advisory_xact_lock(hashtextextended('mission-commission-receipt:'||p_allocation_id::text,0));
 select * into m from public.mission_commission_allocations where id=p_allocation_id;
 if not found or p_received_on<private.at_time_zone_v1(m.paid_at,'Africa/Casablanca')::date
  or p_received_on>private.at_time_zone_v1(clock_timestamp(),'Africa/Casablanca')::date then
  raise exception 'INVALID_MISSION_COMMISSION_RECEIPT' using errcode='22023'; end if;
 if exists(select 1 from public.mission_commission_receipts_v1 where allocation_id=m.id and reference=ref) then
  raise exception 'MISSION_COMMISSION_RECEIPT_DUPLICATE' using errcode='23505'; end if;
 select coalesce(sum(amount_minor),0) into received from public.mission_commission_receipts_v1 where allocation_id=m.id;
 if received+p_amount_minor>m.commission_minor then raise exception 'MISSION_COMMISSION_RECEIPT_ABOVE_DUE' using errcode='23514'; end if;
 insert into public.mission_commission_receipts_v1(allocation_id,provider_organization_id,amount_minor,currency,received_on,payment_method,reference,recorded_by,correlation_id)
  values(m.id,m.provider_organization_id,p_amount_minor,m.currency,p_received_on,p_payment_method,ref,a,p_correlation_id) returning id into receipt;
 r:=jsonb_build_object('outcome','MISSION_COMMISSION_RECEIPT_RECORDED','receipt_id',receipt,'allocation_id',m.id,
  'received_minor',received+p_amount_minor,'outstanding_minor',m.commission_minor-received-p_amount_minor);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(m.provider_organization_id,a,'USER','finance.mission_commission.receipt.recorded','mission_commission_receipt',receipt::text,p_correlation_id,
   jsonb_build_object('allocation_id',m.id,'amount_minor',p_amount_minor,'payment_method',p_payment_method),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
  values(m.provider_organization_id,'mission_commission_receipt',receipt::text,'MissionCommissionReceiptRecordedV1',p_correlation_id,r,'mission_commission.receipt:'||receipt::text);
 perform private.finish_admin_command('finance.mission_commission.receipt.record',p_idempotency_key,a,r);
 return r;
end$$;

-- Commissions réparties et pas encore entièrement encaissées.
create function public.list_mission_commission_receivables_v1(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','private' as $$
begin
 if not private.mission_commission_read_access(auth.uid()) then raise exception 'MISSION_COMMISSION_READ_DENIED' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.allocated_at desc) from (
  select m.id as allocation_id,m.mission_id,
   (select p.provider_reference from public.direct_client_provider_payments p where p.id=m.payment_evidence_id) as payment_reference,
   (select o.display_name from public.organizations o where o.id=m.client_organization_id) as client_name,
   (select o.display_name from public.organizations o where o.id=m.provider_organization_id) as provider_name,
   m.commission_minor::text as commission_minor,s.received::text as received_minor,(m.commission_minor-s.received)::text as outstanding_minor,
   m.currency,m.paid_at,m.created_at as allocated_at
  from public.mission_commission_allocations m
  cross join lateral (select coalesce(sum(c.amount_minor),0)::bigint as received from public.mission_commission_receipts_v1 c where c.allocation_id=m.id) s
  where m.commission_minor>s.received
  order by m.created_at desc limit least(greatest(coalesce(p_limit,50),1),200)) t),'[]'::jsonb);
end$$;

revoke all on function public.record_mission_commission_receipt_v1(uuid,bigint,date,text,text,text,uuid),public.list_mission_commission_receivables_v1(integer) from public,anon,service_role;
grant execute on function public.record_mission_commission_receipt_v1(uuid,bigint,date,text,text,text,uuid),public.list_mission_commission_receivables_v1(integer) to authenticated;
