-- SEC-5 (audit 2026-12-07): any signed-in user could call admin_case_is_lab_fixture_v1 and learn
-- whether an arbitrary organization is a lab fixture. The admin compliance page reader
-- (get_admin_client_compliance_page_v1, security invoker) still needs it, so the function now
-- answers only platform roles that read compliance cases, and false for everyone else.
begin;
create or replace function public.admin_case_is_lab_fixture_v1(p_organization_id uuid, p_compliance_case_id uuid, p_profile_version integer)
 returns boolean
 language sql
 stable security definer
 set search_path to 'pg_catalog', 'public'
as $function$
  select coalesce(
    private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','READ_ONLY_AUDITOR'])
    and (
      public.admin_lab_organization_name_v1(o.display_name)
      or public.admin_lab_organization_name_v1(o.legal_name)
      or public.admin_lab_organization_name_v1(v.organization_snapshot->>'display_name')
      or public.admin_lab_organization_name_v1(v.organization_snapshot->>'legal_name')
    ),
    false
  )
  from (select p_organization_id as organization_id) seed
  left join public.organizations o on o.id = seed.organization_id
  left join public.client_profile_versions v
    on v.compliance_case_id = p_compliance_case_id
   and v.version = p_profile_version;
$function$;
revoke all on function public.admin_case_is_lab_fixture_v1(uuid,uuid,integer) from public, anon;
grant execute on function public.admin_case_is_lab_fixture_v1(uuid,uuid,integer) to authenticated;
commit;
