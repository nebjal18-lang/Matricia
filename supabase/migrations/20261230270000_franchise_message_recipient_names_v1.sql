-- The franchise chooses who to write to from a list. Each line carried only identifiers, so the
-- screen could show nothing but a technical code. The same rows now also carry the published
-- service name and the opening date of the consultation. The scope check is unchanged, and no
-- organization name is returned: identities stay protected before a contract.
create or replace function public.franchise_message_counterparties(p_franchise_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog'
as $function$
declare
  f public.franchises%rowtype;
  result jsonb;
begin
  if not private.active_franchise_messaging_scope(p_franchise_id) then
    raise exception 'FRANCHISE_MESSAGE_SCOPE_DENIED' using errcode = '42501';
  end if;
  select * into f from public.franchises where id = p_franchise_id;
  with consultations as (
    select r.id as rfq_id, r.opened_at, s.client_organization_id, v.name_fr, v.name_ar
      from public.rfqs r
      join public.service_requests s on s.id = r.request_id
      left join public.catalog_services c on c.id = s.service_id
      left join public.catalog_service_versions v on v.id = c.current_published_version_id
     where s.library_id = f.library_id
       and r.status = 'OPEN'
       and s.status in ('RFQ_OPEN', 'QUOTES_RECEIVED', 'CLIENT_REVIEW')
  ), recipients as (
    select q.rfq_id, q.opened_at, q.name_fr, q.name_ar, q.client_organization_id as organization_id, 'CLIENT'::text as kind
      from consultations q
     where q.client_organization_id <> f.operator_organization_id
    union
    select q.rfq_id, q.opened_at, q.name_fr, q.name_ar, rp.provider_organization_id, 'PROVIDER'
      from consultations q
      join public.rfq_providers rp on rp.rfq_id = q.rfq_id and rp.status not in ('WITHDRAWN', 'SUSPENDED')
     where rp.provider_organization_id <> f.operator_organization_id
  )
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'rfq_id', x.rfq_id,
               'organization_id', x.organization_id,
               'kind', x.kind,
               'service_name_fr', x.name_fr,
               'service_name_ar', x.name_ar,
               'opened_at', x.opened_at
             ) order by x.opened_at desc nulls last, x.rfq_id, x.kind, x.organization_id
           ), '[]'::jsonb)
    into result
    from recipients x;
  return result;
end
$function$;

revoke all on function public.franchise_message_counterparties(uuid) from public, anon;
grant execute on function public.franchise_message_counterparties(uuid) to authenticated;
