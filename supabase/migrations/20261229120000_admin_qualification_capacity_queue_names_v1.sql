begin;
-- The qualification and capacity queues joined public.organizations, which row security hides from every
-- administrator who is not a member of the company: both queues were always empty. Names now come from the
-- bounded administration projection, as in get_admin_provider_queue_snapshot_v1. Row security is unchanged.
-- A service whose catalogue entry the reader may not see keeps its row, without its code.
create or replace function public.get_admin_capacite_queue_snapshot_v1(p_locale text) returns jsonb
language plpgsql stable security invoker set search_path = pg_catalog, public, private as $$
declare rows jsonb; organization_ids uuid[]; names jsonb := '{"organizations": []}'::jsonb;
begin
  if auth.uid() is null or auth.jwt()->>'aal' is distinct from 'aal2' or p_locale is null or p_locale not in ('fr', 'ar')
    or not public.admin_special_space_snapshot_access_v1('capacite') then
    raise exception 'ADMIN_EXPORT_SCOPE_DENIED' using errcode = '42501';
  end if;
  organization_ids := array(select distinct provider_organization_id from public.provider_document_versions);
  if cardinality(organization_ids) > 0 then
    names := public.list_admin_provider_organization_names_v1(organization_ids);
  end if;
  if (select count(*) from jsonb_array_elements(names->'organizations')) <> cardinality(organization_ids) then
    raise exception 'INVALID_ADMIN_PROVIDER_NAMES' using errcode = '55000';
  end if;
  select coalesce(jsonb_agg(item), '[]'::jsonb) into rows from (
    select jsonb_build_object(
      'id', d.id,
      'title', o.display_name || ' · ' || f.code,
      'status', d.status,
      'organizationId', o.id,
      'cells', jsonb_build_array(
        o.display_name,
        f.code,
        d.status,
        '—',
        '—',
        f.document_kind || ' v' || d.version_number,
        coalesce(d.expires_on::text, '—')
      ),
      'extras', jsonb_build_object(
        'kind', f.document_kind,
        'version', d.version_number::text,
        'statusCodes', case
          when d.expires_on < current_date then 'EXPIRED'
          when d.expires_on <= current_date + 30 then 'EXPIRING'
          else ''
        end
      )
    ) item
    from public.provider_document_versions d
    join public.provider_document_families f on f.id = d.family_id
    join jsonb_to_recordset(names->'organizations') as o(id uuid, display_name text) on o.id = d.provider_organization_id
    order by d.created_at desc, d.id
    limit 20001
  ) page;
  if jsonb_array_length(rows) > 20000 or octet_length(rows::text) > 16777216 then
    raise exception 'ADMIN_EXPORT_SNAPSHOT_BUDGET_EXCEEDED' using errcode = '54000';
  end if;
  return jsonb_build_object('rows', rows, 'snapshotAt', statement_timestamp(), 'complete', true);
end$$;

create or replace function public.get_admin_qualification_queue_snapshot_v1(p_locale text) returns jsonb
language plpgsql stable security invoker set search_path = pg_catalog, public, private as $$
declare rows jsonb; organization_ids uuid[]; names jsonb := '{"organizations": []}'::jsonb;
begin
  if auth.uid() is null or auth.jwt()->>'aal' is distinct from 'aal2' or p_locale is null or p_locale not in ('fr', 'ar')
    or not public.admin_special_space_snapshot_access_v1('qualification') then
    raise exception 'ADMIN_EXPORT_SCOPE_DENIED' using errcode = '42501';
  end if;
  organization_ids := array(select distinct provider_organization_id from public.provider_services);
  if cardinality(organization_ids) > 0 then
    names := public.list_admin_provider_organization_names_v1(organization_ids);
  end if;
  if (select count(*) from jsonb_array_elements(names->'organizations')) <> cardinality(organization_ids) then
    raise exception 'INVALID_ADMIN_PROVIDER_NAMES' using errcode = '55000';
  end if;
  select coalesce(jsonb_agg(item), '[]'::jsonb) into rows from (
    select jsonb_build_object(
      'id', coalesce(q.id, s.id),
      'title', o.display_name,
      'status', coalesce(d.status, 'NOT_REQUESTED'),
      'organizationId', o.id,
      'cells', jsonb_build_array(
        o.display_name,
        coalesce(c.code, '—'),
        '—',
        case when coalesce((e.value->>'eligible')::boolean, false)
          then case when p_locale = 'ar' then 'مؤهل' else 'éligible' end
          else case when p_locale = 'ar' then 'غير مؤهل' else 'non éligible' end
        end,
        coalesce(d.status, 'NOT_REQUESTED'),
        coalesce(e.value->'reasons'->>0, '—')
      ),
      'extras', jsonb_build_object('serviceId', s.id::text, 'rowVersion', coalesce(q.row_version, 1)::text)
    ) item
    from public.provider_services s
    join jsonb_to_recordset(names->'organizations') as o(id uuid, display_name text) on o.id = s.provider_organization_id
    left join public.catalog_services c on c.id = s.service_id
    left join public.provider_qualifications q on q.provider_service_id = s.id
    left join public.provider_qualification_decisions d on d.id = q.current_decision_id
    cross join lateral (
      select case
        when public.admin_special_space_snapshot_access_v1('QUALIFICATION_ELIGIBILITY')
          then public.explain_provider_service_eligibility(o.id, s.service_id)
        else jsonb_build_object('eligible', false, 'reasons', jsonb_build_array('ELIGIBILITY_UNAVAILABLE'))
      end value
    ) e
    order by s.updated_at desc, s.id
    limit 20001
  ) page;
  if jsonb_array_length(rows) > 20000 or octet_length(rows::text) > 16777216 then
    raise exception 'ADMIN_EXPORT_SNAPSHOT_BUDGET_EXCEEDED' using errcode = '54000';
  end if;
  return jsonb_build_object('rows', rows, 'snapshotAt', statement_timestamp(), 'complete', true);
end$$;

revoke all on function public.get_admin_capacite_queue_snapshot_v1(text) from public, anon, authenticated, service_role;
grant execute on function public.get_admin_capacite_queue_snapshot_v1(text) to authenticated;
revoke all on function public.get_admin_qualification_queue_snapshot_v1(text) from public, anon, authenticated, service_role;
grant execute on function public.get_admin_qualification_queue_snapshot_v1(text) to authenticated;

notify pgrst, 'reload schema';
commit;
