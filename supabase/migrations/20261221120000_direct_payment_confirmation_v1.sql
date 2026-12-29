-- Circuit du paiement direct client → sous-traitant (Matricia ne détient jamais le capital).
-- 1. Le client déclare le paiement (record_direct_client_provider_payment, statut DECLARED, table immuable).
-- 2. Le sous-traitant le confirme ou le conteste : décision append-only, jamais le déclarant lui-même.
-- 3. L'administration finance répartit la commission V2 sur un paiement confirmé (allocate_mission_commission_v2).

create table public.direct_payment_decisions_v1(
 id uuid primary key default extensions.gen_random_uuid(),
 payment_id uuid not null unique references public.direct_client_provider_payments(id),
 provider_organization_id uuid not null references public.organizations(id),
 decision text not null check(decision in('CONFIRMED','DISPUTED')),
 reason text not null check(length(btrim(reason)) between 10 and 2000),
 decided_by uuid not null,
 decided_at timestamptz not null default clock_timestamp(),
 correlation_id uuid not null
);
alter table public.direct_payment_decisions_v1 enable row level security;
alter table public.direct_payment_decisions_v1 force row level security;
create policy direct_payment_decisions_party_read on public.direct_payment_decisions_v1 for select to authenticated
 using(private.has_org_role(provider_organization_id,array['PROVIDER_OWNER','PROVIDER_ACCOUNTING'],auth.uid())
  or exists(select 1 from public.direct_client_provider_payments p where p.id=payment_id and private.has_org_role(p.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN','CLIENT_MEMBER'],auth.uid()))
  or private.mission_commission_read_access(auth.uid()));
create trigger direct_payment_decisions_v1_immutable before update or delete on public.direct_payment_decisions_v1
 for each row execute function private.prevent_update_delete();
revoke all on public.direct_payment_decisions_v1 from public,anon,authenticated,service_role;
grant select on public.direct_payment_decisions_v1 to authenticated;

create function public.confirm_direct_client_provider_payment_v1(p_payment_id uuid,p_confirmed boolean,p_reason text,p_idempotency_key text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path to 'pg_catalog','public','private','extensions' as $$
declare a uuid:=auth.uid(); p public.direct_client_provider_payments%rowtype; h text; r jsonb; d uuid;
begin
 select * into p from public.direct_client_provider_payments where id=p_payment_id;
 if a is null or p.id is null or not private.has_org_role(p.provider_organization_id,array['PROVIDER_OWNER','PROVIDER_ACCOUNTING'],a) then
  raise exception 'DIRECT_PAYMENT_DECISION_DENIED' using errcode='42501'; end if;
 if p_confirmed is null or length(btrim(coalesce(p_reason,''))) not between 10 and 2000 or length(coalesce(p_idempotency_key,'')) not between 8 and 200 then
  raise exception 'INVALID_DIRECT_PAYMENT_DECISION' using errcode='22023'; end if;
 -- Indépendance : le déclarant ne confirme jamais son propre paiement, et le paiement doit avoir été déclaré côté client.
 if p.confirmation_status<>'DECLARED' or p.recorded_by=a
  or not private.has_org_role(p.client_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN'],p.recorded_by) then
  raise exception 'DIRECT_PAYMENT_NOT_DECIDABLE' using errcode='22023'; end if;
 h:=private.canonical_request_hash(jsonb_build_object('payment',p.id,'confirmed',p_confirmed,'reason',btrim(p_reason)));
 r:=private.begin_provider_billing_command(p.provider_organization_id,'v41.direct.client_provider_payment.decide',p_idempotency_key,h,a);
 if r is not null then return r; end if;
 perform pg_advisory_xact_lock(hashtextextended('direct-payment-decision:'||p.id::text,0));
 if exists(select 1 from public.direct_payment_decisions_v1 where payment_id=p.id) then raise exception 'DIRECT_PAYMENT_ALREADY_DECIDED' using errcode='23505'; end if;
 insert into public.direct_payment_decisions_v1(payment_id,provider_organization_id,decision,reason,decided_by,correlation_id)
  values(p.id,p.provider_organization_id,case when p_confirmed then 'CONFIRMED' else 'DISPUTED' end,btrim(p_reason),a,p_correlation_id) returning id into d;
 r:=jsonb_build_object('outcome',case when p_confirmed then 'DIRECT_PAYMENT_CONFIRMED' else 'DIRECT_PAYMENT_DISPUTED' end,'payment_evidence_id',p.id,'decision_id',d);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,event_hash)
  values(p.provider_organization_id,a,'USER','direct.payment.decided','direct_client_provider_payment',p.id::text,p_correlation_id,jsonb_build_object('decision',case when p_confirmed then 'CONFIRMED' else 'DISPUTED' end),repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key)
  values(p.provider_organization_id,'direct_client_provider_payment',p.id::text,'DirectClientProviderPaymentDecidedV1',p_correlation_id,r,'direct_payment.decided:'||p.id::text);
 perform private.finish_provider_billing_command(p.provider_organization_id,'v41.direct.client_provider_payment.decide',p_idempotency_key,r);
 return r;
end$$;

-- File de répartition : paiements confirmés sans allocation, avec la franchise suggérée par les parrainages.
create function public.list_commission_allocation_candidates_v1(p_limit integer default 50)
returns jsonb language plpgsql stable security definer set search_path to 'pg_catalog','public','private' as $$
begin
 if not private.mission_commission_read_access(auth.uid()) then raise exception 'MISSION_COMMISSION_READ_DENIED' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(row_to_json(t)::jsonb order by t.paid_at desc) from (
  select p.id as payment_id,p.mission_id,p.client_organization_id,p.provider_organization_id,
   (select o.display_name from public.organizations o where o.id=p.client_organization_id) as client_name,
   (select o.display_name from public.organizations o where o.id=p.provider_organization_id) as provider_name,
   p.contractual_amount_minor::text as contractual_amount_minor,p.declared_paid_minor::text as declared_paid_minor,p.currency,p.paid_at,p.payment_method,p.provider_reference,
   coalesce((select r.source_franchise_id from public.franchise_network_referrals r where r.target_organization_id in(p.client_organization_id,p.provider_organization_id) order by r.target_organization_id=p.provider_organization_id desc limit 1),
    (select f.id from public.franchises f where f.operator_organization_id=p.provider_organization_id limit 1)) as suggested_franchise_id
  from public.direct_client_provider_payments p
  where p.mission_id is not null
   and (p.confirmation_status='CONFIRMED' or exists(select 1 from public.direct_payment_decisions_v1 d where d.payment_id=p.id and d.decision='CONFIRMED'))
   and not exists(select 1 from public.mission_commission_allocations m where m.payment_evidence_id=p.id)
  order by p.paid_at desc limit least(greatest(coalesce(p_limit,50),1),200)) t),'[]'::jsonb);
end$$;

revoke all on function public.confirm_direct_client_provider_payment_v1(uuid,boolean,text,text,uuid),public.list_commission_allocation_candidates_v1(integer) from public,anon,service_role;
grant execute on function public.confirm_direct_client_provider_payment_v1(uuid,boolean,text,text,uuid),public.list_commission_allocation_candidates_v1(integer) to authenticated;

-- La répartition accepte aussi un paiement confirmé par décision du sous-traitant (la table des paiements reste immuable).
CREATE OR REPLACE FUNCTION public.allocate_mission_commission_v2(p_payment_evidence_id uuid, p_franchise_id uuid, p_price_ex_tax_minor bigint, p_fees jsonb, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'private', 'extensions'
AS $function$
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
