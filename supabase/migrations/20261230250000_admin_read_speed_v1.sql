-- Administration lists opened slowly: the same question was asked again for every row.
-- Nobody gains or loses access: the roles below are the ones private.contract_party_access
-- and private.mission_party_access already accept. They are now checked once per query.

alter policy contract_versions_party_read on public.contract_versions
  using (
    (select private.has_platform_role(array['SUPER_ADMIN', 'MATRICIA_ADMIN', 'READ_ONLY_AUDITOR'], auth.uid()))
    or private.contract_party_access(contract_id)
  );

alter policy missions_party_read on public.missions
  using (
    (select private.has_platform_role(array['SUPER_ADMIN', 'MATRICIA_ADMIN', 'READ_ONLY_AUDITOR'], auth.uid()))
    or private.mission_party_access(id)
  );

CREATE OR REPLACE FUNCTION public.get_admin_client_compliance_page_v1(p_page integer DEFAULT 1, p_filter text DEFAULT 'all'::text, p_case_id uuid DEFAULT NULL::uuid, p_include_fixtures boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'public'
AS $function$
declare
  rows jsonb;
  totals jsonb;
  n bigint;
  states text[];
  v_include boolean := coalesce(p_include_fixtures, false) or p_case_id is not null;
  v_fixture_count bigint := 0;
begin
  if p_page is null or p_page not between 1 and 100000
     or p_filter is null or p_filter not in ('all', 'check', 'complement', 'review', 'decided') then
    raise exception 'INVALID_COMPLIANCE_PAGE' using errcode = '22023';
  end if;

  states := case p_filter
    when 'check' then array['DOCUMENTS_REQUIRED']
    when 'complement' then array['QUESTION_REQUIRED']
    when 'review' then array['UNDER_REVIEW', 'RESPONSE_RECEIVED']
    when 'decided' then array['VERIFIED', 'REJECTED']
    else null
  end;

  -- The test-account question is asked once per case, then reused by every count and by the page.
  with cases as materialized (
    select c.id, c.organization_id, c.status, c.current_profile_version, c.submitted_at, c.decision_reason_public, c.created_at, c.updated_at,
      public.admin_case_is_lab_fixture_v1(c.organization_id, c.id, c.current_profile_version) as is_lab
    from public.client_compliance_cases c
  ), shown as materialized (
    select * from cases where v_include or not is_lab
  ), selected as materialized (
    select * from shown where (p_case_id is null or id = p_case_id) and (states is null or status = any (states))
  )
  select
    (select count(*) from cases where is_lab),
    (select jsonb_build_object(
      'all', count(*),
      'check', count(*) filter (where status = 'DOCUMENTS_REQUIRED'),
      'complement', count(*) filter (where status = 'QUESTION_REQUIRED'),
      'review', count(*) filter (where status in ('UNDER_REVIEW', 'RESPONSE_RECEIVED')),
      'decided', count(*) filter (where status in ('VERIFIED', 'REJECTED'))
    ) from shown),
    (select count(*) from selected),
    (select coalesce(jsonb_agg(to_jsonb(page_rows) order by page_rows.updated_at desc, page_rows.id desc), '[]'::jsonb) from (
      select id, organization_id, status, current_profile_version, submitted_at, decision_reason_public, created_at, updated_at
      from selected
      order by updated_at desc, id desc
      limit 50 offset ((p_page - 1) * 50)
    ) page_rows)
  into v_fixture_count, totals, n, rows;

  return jsonb_build_object(
    'cases', rows,
    'page', p_page,
    'has_next', p_page::bigint * 50 < n,
    'counts', totals,
    'fixture_count', v_fixture_count
  );
end;
$function$;
