-- Commission V2 : la répartition IT (Mme Asma à 0 %) suit le métier de la MISSION, plus le type de
-- la franchise. Règle confirmée par le propriétaire : aucune part en IT, une part partout ailleurs.
--  * mission IT : la franchise IT est obligatoire, cas E ;
--  * mission hors IT, même rattachée à la franchise IT : cas C, A, B ou D selon qui a amené qui ;
--  * cas F et PRIME : inchangés (ils priment sur la franchise).
-- Les répartitions déjà enregistrées sont immuables et ne sont pas recalculées.

create function private.mission_library_code_v1(p_mission_id uuid) returns text
language sql stable security definer set search_path=pg_catalog,public as $$
 select l.code from public.missions m
 join public.contract_versions cv on cv.id=m.contract_version_id
 join public.quote_versions qv on qv.id=cv.selected_quote_version_id
 join public.quotes q on q.id=qv.quote_id
 join public.rfqs r on r.id=q.rfq_id
 join public.service_requests sr on sr.id=r.request_id
 join public.catalog_libraries l on l.id=sr.library_id
 where m.id=p_mission_id
$$;

create function private.mission_commission_case_v3(p_franchise_id uuid,p_client uuid,p_provider uuid,p_mission uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare base jsonb; library text; c text;
begin
 base:=private.mission_commission_case_v2(p_franchise_id,p_client,p_provider);
 library:=private.mission_library_code_v1(p_mission);
 if library is null or base->>'case_code' like 'F%' or base->>'case_code' like 'PRIME%' then
  return base||jsonb_build_object('mission_library_code',library);
 end if;
 if library='IT' then
  -- Aucune autre répartition ne garantit 0 % sur une mission IT.
  if base->>'case_code'<>'E' then raise exception 'INVALID_MISSION_COMMISSION_FRANCHISE' using errcode='22023'; end if;
  c:='E';
 elsif base->>'case_code'='E' then
  c:=case when (base->>'operator_organization_id')::uuid=p_provider then 'C'
   when base->>'client_referral_invitation_id' is not null and base->>'provider_referral_invitation_id' is not null then 'A'
   when base->>'client_referral_invitation_id' is not null or base->>'provider_referral_invitation_id' is not null then 'B'
   else 'D' end;
 else
  c:=base->>'case_code';
 end if;
 return base||jsonb_build_object('case_code',c,'mission_library_code',library);
end$$;

revoke all on function private.mission_library_code_v1(uuid),private.mission_commission_case_v3(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;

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
 attribution:=private.mission_commission_case_v3(p_franchise_id,p.client_organization_id,p.provider_organization_id,p.mission_id);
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
