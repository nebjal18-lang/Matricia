-- Diagnostic de contenu des personas de demonstration Client, Sous-traitant et Franchise.
-- Lecture seule. Executer dans Supabase SQL Editor; ne cree ni compte ni finance.
-- Les identites sont limitees aux utilisateurs explicitement marques demo sur @matricia.test.
with demo_memberships as (
  select
    u.id as user_id,
    u.email,
    u.raw_app_meta_data ->> 'demo_persona' as persona,
    m.id as membership_id,
    m.organization_id,
    o.display_name as organization_name,
    o.status as organization_status,
    coalesce((
      select array_agg(r.role_code order by r.role_code)
      from public.organization_member_roles r
      where r.membership_id = m.id and r.revoked_at is null
    ), array[]::text[]) as active_roles
  from auth.users u
  left join public.organization_memberships m on m.user_id = u.id and m.status = 'ACTIVE'
  left join public.organizations o on o.id = m.organization_id
  where u.deleted_at is null
    and u.raw_app_meta_data ->> 'matricia_demo' = 'true'
    and lower(u.email) like '%@matricia.test'
    and u.raw_app_meta_data ->> 'demo_persona' in ('client', 'provider', 'franchise')
),
facts as (
  select
    dm.*,
    exists (
      select 1 from private.demo_workspace_organizations_v1 d
      where d.organization_id = dm.organization_id and d.persona = dm.persona
    ) as registered_demo_organization,
    (select count(*) from public.client_compliance_cases c
      where c.organization_id = dm.organization_id) as client_cases,
    (select c.status from public.client_compliance_cases c
      where c.organization_id = dm.organization_id) as client_case_status,
    (select count(*) from public.client_profile_versions v
      where v.organization_id = dm.organization_id) as client_profile_versions,
    (select count(*) from public.service_requests sr
      where sr.client_organization_id = dm.organization_id) as client_requests,
    (select count(*) from public.provider_profiles p
      where p.provider_organization_id = dm.organization_id) as provider_profiles,
    (select p.overall_status from public.provider_profiles p
      where p.provider_organization_id = dm.organization_id) as provider_status,
    (select count(*) from public.provider_services ps
      where ps.provider_organization_id = dm.organization_id) as provider_services,
    (select count(*) from public.quotes q
      where q.provider_organization_id = dm.organization_id) as provider_quotes,
    (select count(*) from public.missions mi
      where mi.client_organization_id = dm.organization_id
         or mi.provider_organization_id = dm.organization_id) as missions,
    (select count(*) from public.franchises f
      where f.operator_organization_id = dm.organization_id) as franchises,
    (select count(*) from public.franchise_crm_prospects p
      join public.franchises f on f.id = p.franchise_id
      where f.operator_organization_id = dm.organization_id) as franchise_prospects,
    (select count(*) from public.franchise_pnl_books b
      where b.franchise_organization_id = dm.organization_id) as finance_books,
    (select jsonb_agg(jsonb_build_object(
       'franchise_id', f.id,
       'status', f.status,
       'activation_mode', f.activation_mode,
       'mandate_origin', mv.rights_snapshot ->> 'origin',
       'contract_mode', mv.contract_snapshot ->> 'mode',
       'entry_fee_minor', mv.entry_fee_minor,
       'entry_fee_mode', mv.entry_fee_mode,
       'independently_approved', exists (
         select 1
         from public.franchise_approval_requests q
         join public.franchise_approval_decisions d on d.approval_request_id = q.id
         where q.franchise_id = f.id
           and q.mandate_version_id = mv.id
           and q.status = 'APPROVED'
           and d.decision = 'APPROVE'
           and d.decided_by <> q.requested_by
           and d.mandate_content_hash = mv.content_hash
       )
    ) order by f.id)
      from public.franchises f
      left join public.franchise_mandate_versions mv on mv.id = f.current_mandate_version_id
      where f.operator_organization_id = dm.organization_id) as franchise_details
  from demo_memberships dm
)
select
  email,
  persona,
  organization_id,
  organization_name,
  organization_status,
  active_roles,
  registered_demo_organization,
  client_cases,
  client_case_status,
  client_profile_versions,
  client_requests,
  provider_profiles,
  provider_status,
  provider_services,
  provider_quotes,
  missions,
  franchises,
  franchise_prospects,
  finance_books,
  coalesce(franchise_details, '[]'::jsonb) as franchise_details,
  case
    when persona = 'client' then array_remove(array[
      case when organization_id is null then 'ACTIVE_ORGANIZATION_MISSING' end,
      case when organization_id is not null and organization_status is distinct from 'ACTIVE' then 'ORGANIZATION_INACTIVE' end,
      case when not ('CLIENT_OWNER' = any(active_roles)) then 'CLIENT_ROLE_MISSING' end,
      case when client_cases = 0 then 'CLIENT_CASE_MISSING' end,
      case when client_profile_versions = 0 then 'CLIENT_PROFILE_MISSING' end,
      case when client_requests = 0 then 'CLIENT_JOURNEY_MISSING' end
    ], null)
    when persona = 'provider' then array_remove(array[
      case when organization_id is null then 'ACTIVE_ORGANIZATION_MISSING' end,
      case when organization_id is not null and organization_status is distinct from 'ACTIVE' then 'ORGANIZATION_INACTIVE' end,
      case when not ('PROVIDER_OWNER' = any(active_roles)) then 'PROVIDER_ROLE_MISSING' end,
      case when provider_profiles = 0 then 'PROVIDER_PROFILE_MISSING' end,
      case when provider_services = 0 then 'PROVIDER_SERVICE_MISSING' end
    ], null)
    else array_remove(array[
      case when organization_id is null then 'ACTIVE_ORGANIZATION_MISSING' end,
      case when organization_id is not null and organization_status is distinct from 'ACTIVE' then 'ORGANIZATION_INACTIVE' end,
      case when not ('FRANCHISE_OWNER' = any(active_roles)) then 'FRANCHISE_ROLE_MISSING' end,
      case when franchises = 0 then 'FRANCHISE_MISSING' end,
      case when franchise_prospects = 0 then 'FRANCHISE_CRM_EMPTY' end
    ], null)
  end as missing_demo_content
from facts
order by persona, email, organization_name;
