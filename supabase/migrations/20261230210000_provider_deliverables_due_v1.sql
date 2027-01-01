-- « Livrables à remettre » counted deliverables plus every milestone due within seven days, including the ones already
-- submitted to the client. The home announced 7 when the missions list showed 2. Only deliverables still to hand over count.
CREATE OR REPLACE FUNCTION public.get_provider_mission_counts_v1(p_organization_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
begin
 if not public.provider_mission_query_access_v1(p_organization_id)then raise exception'MISSION_READ_DENIED'using errcode='42501';end if;
 return jsonb_build_object('active_missions',(select count(*)from public.missions m where m.provider_organization_id=p_organization_id and m.status not in('COMPLETED','CANCELLED')),
 'deliverables_due',case when exists(select 1 from public.missions m where m.provider_organization_id=p_organization_id and m.scope_reconciliation_required)then null else
 (select count(*)from public.deliverables d join public.missions m on m.id=d.mission_id where m.provider_organization_id=p_organization_id and m.status not in('COMPLETED','CANCELLED')and not exists(select 1 from public.mission_obligation_retirements_v1 r where r.deliverable_id=d.id)and d.status in('PENDING','REJECTED'))end);
end$function$;
