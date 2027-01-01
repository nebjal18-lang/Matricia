-- File de répartition des commissions : une mission IT n'accepte que la franchise IT
-- (20261229100000_mission_commission_it_by_mission_v1.sql). La file proposait encore la franchise qui avait
-- amené le sous-traitant ou le client : une mission IT sans invitation, ou amenée par un autre franchisé,
-- ne pouvait donc pas être répartie. La file propose maintenant une franchise IT en activité.
-- Règle du propriétaire (30/12/2026) : en IT, moitié Hatim Ahmitech, moitié Jalil-NEOXA ; rien pour Mme Asma
-- ni pour un autre franchisé. Le calcul lui-même et les répartitions enregistrées ne changent pas.

-- Franchise IT à proposer : en activité d'abord, puis celle qui a amené le sous-traitant ou le client,
-- puis celle du sous-traitant, puis la plus ancienne. Une franchise non ouverte ou terminée n'est jamais proposée.
create function private.mission_commission_it_franchise_v1(p_client uuid,p_provider uuid) returns uuid
language sql stable security definer set search_path=pg_catalog,public as $$
 select f.id from public.franchises f
 where f.franchise_type='IT' and f.status in('ACTIVE','FINANCIAL_RESTRICTED','SUSPENDED')
 order by f.status='ACTIVE' desc,
  exists(select 1 from public.franchise_network_referrals r where r.source_franchise_id=f.id and r.prospect_type='PROVIDER' and r.target_organization_id=p_provider) desc,
  exists(select 1 from public.franchise_network_referrals r where r.source_franchise_id=f.id and r.prospect_type='CLIENT' and r.target_organization_id=p_client) desc,
  f.operator_organization_id=p_provider desc,f.created_at,f.id
 limit 1
$$;
revoke all on function private.mission_commission_it_franchise_v1(uuid,uuid) from public,anon,authenticated,service_role;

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
   lib.code as mission_library_code,
   case when lib.code='IT' then private.mission_commission_it_franchise_v1(p.client_organization_id,p.provider_organization_id)
   else coalesce((select r.source_franchise_id from public.franchise_network_referrals r where r.target_organization_id in(p.client_organization_id,p.provider_organization_id) order by r.target_organization_id=p.provider_organization_id desc limit 1),
    (select f.id from public.franchises f where f.operator_organization_id=p.provider_organization_id limit 1)) end as suggested_franchise_id
  from public.direct_client_provider_payments p
  cross join lateral (select private.mission_library_code_v1(p.mission_id) as code) lib
  where p.mission_id is not null
   and (p.confirmation_status='CONFIRMED' or exists(select 1 from public.direct_payment_decisions_v1 d where d.payment_id=p.id and d.decision='CONFIRMED'))
   and not exists(select 1 from public.mission_commission_allocations m where m.payment_evidence_id=p.id)
  order by p.paid_at desc limit least(greatest(coalesce(p_limit,50),1),200)) t),'[]'::jsonb);
end$$;
