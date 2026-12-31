-- The list of conversations an organization may open read every consultation of the platform and
-- checked the same access right again on each row (1.2 s on average). The organization's own
-- consultations are now read first and the right is checked once. Same rows, same order, same rights.
create or replace function public.list_internal_message_open_options_v1(p_organization_id uuid, p_page integer default 1)
returns jsonb
language plpgsql
stable security definer
set search_path to 'pg_catalog'
as $function$
declare
  actor uuid := auth.uid();
  manages_requests boolean;
  acts_as_provider boolean;
  result jsonb;
begin
  if actor is null or p_organization_id is null or not private.is_active_org_member(p_organization_id, actor) then
    raise exception 'MESSAGE_OPTIONS_SCOPE_DENIED' using errcode = '42501';
  end if;
  if p_page is null or p_page not between 1 and 100000 then
    raise exception 'INVALID_MESSAGE_PAGE' using errcode = '22023';
  end if;
  manages_requests := coalesce(private.can_manage_client_request(p_organization_id, actor), false);
  acts_as_provider := coalesce(private.is_provider_actor(p_organization_id, actor), false);

  with own as (
    select rp.id as invitation_id, r.id as rfq_id, rp.provider_organization_id, rp.status as invitation_status,
           (r.status = 'OPEN' and sr.status in ('RFQ_OPEN', 'QUOTES_RECEIVED', 'CLIENT_REVIEW')) as is_open
    from public.service_requests sr
    join public.rfqs r on r.request_id = sr.id
    join public.rfq_providers rp on rp.rfq_id = r.id
    where manages_requests and sr.client_organization_id = p_organization_id
    union
    select rp.id, r.id, rp.provider_organization_id, rp.status,
           (r.status = 'OPEN' and sr.status in ('RFQ_OPEN', 'QUOTES_RECEIVED', 'CLIENT_REVIEW'))
    from public.rfq_providers rp
    join public.rfqs r on r.id = rp.rfq_id
    join public.service_requests sr on sr.id = r.request_id
    where rp.provider_organization_id = p_organization_id
      and (acts_as_provider or private.contract_message_technician_scope_v1(r.id, p_organization_id, actor))
  ), available as materialized (
    select rfq_id, provider_organization_id, p_organization_id as sender_organization_id,
           case when is_open then 'RFQ' else 'CONTRACT' end as context
    from own
    where (is_open and invitation_status not in ('WITHDRAWN', 'SUSPENDED'))
       or private.contract_message_open_scope_v1(rfq_id, provider_organization_id, actor)
  ), paged as (
    select * from available order by rfq_id, provider_organization_id limit 100 offset (p_page - 1) * 100
  )
  select jsonb_build_object(
    'options', coalesce((
      select jsonb_agg(jsonb_build_object(
        'rfqId', rfq_id, 'providerOrganizationId', provider_organization_id,
        'senderOrganizationId', sender_organization_id, 'context', context
      ) order by rfq_id, provider_organization_id) from paged), '[]'::jsonb),
    'total', (select count(*) from available),
    'page', p_page,
    'pageSize', 100,
    'hasMore', (select count(*) from available) > p_page * 100
  ) into result;
  return result;
end
$function$;
