-- Prediagnostic measure (docs/refonte-sans-catalogue/PLAN_PREDIAGNOSTIC_INTELLIGENT.md, section 7, step 7).
-- Read-only aggregates over the prediagnostics saved by clients (PUBLIC_INTAKE_V3): for each detected need,
-- how many organizations then requested that service, another service, or nothing; and the questions most
-- often answered « Je ne sais pas » or « Aucune de ces situations ». Counts only: no organization, user or
-- answer of a given client leaves the database. Weights never change from these figures: a correction is a
-- new rules version (step 6).
begin;

create function public.get_prediagnostic_measure_v1(p_period_days integer default 90, p_follow_days integer default 60)
returns jsonb
language plpgsql stable security definer
set search_path = pg_catalog, public, private
as $$
declare
  actor uuid := auth.uid();
  v_since timestamptz;
  v_needs jsonb;
  v_questions jsonb;
  v_total integer;
begin
  if not private.prediagnostic_rules_read_access(actor) then
    raise exception 'PREDIAGNOSTIC_MEASURE_DENIED' using errcode = '42501';
  end if;
  if p_period_days is null or p_period_days not between 7 and 730 or p_follow_days is null or p_follow_days not between 1 and 365 then
    raise exception 'INVALID_PREDIAGNOSTIC_MEASURE_PERIOD' using errcode = '22023';
  end if;
  v_since := statement_timestamp() - make_interval(days => p_period_days);

  select count(*) into v_total from public.public_diagnostic_intakes i
    where i.projection_version = 'PUBLIC_INTAKE_V3' and i.created_at >= v_since;

  with needs as (
    select i.id, i.organization_id, i.created_at, n->>'service' as service, n->>'level' as level
    from public.public_diagnostic_intakes i
    cross join lateral jsonb_array_elements(i.priorities) n
    where i.projection_version = 'PUBLIC_INTAKE_V3' and i.created_at >= v_since
  ), followed as (
    select needs.service, needs.level,
      exists (select 1 from public.service_requests r join public.catalog_services s on s.id = r.service_id
              where r.client_organization_id = needs.organization_id and s.code = needs.service
                and r.created_at between needs.created_at and needs.created_at + make_interval(days => p_follow_days)) as same_service,
      exists (select 1 from public.service_requests r
              where r.client_organization_id = needs.organization_id
                and r.created_at between needs.created_at and needs.created_at + make_interval(days => p_follow_days)) as any_request
    from needs
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'service', service, 'level', level, 'detected', detected,
      'same_service', same_service, 'other_service', other_service, 'no_request', detected - same_service - other_service)
      order by detected desc, service, level), '[]'::jsonb)
    into v_needs
  from (
    select service, level, count(*)::int as detected,
      count(*) filter (where same_service)::int as same_service,
      count(*) filter (where any_request and not same_service)::int as other_service
    from followed group by service, level
  ) grouped;

  with answers as (
    select a->>'question' as question, a->>'option' as option
    from public.public_diagnostic_intakes i
    cross join lateral jsonb_array_elements(coalesce(i.answers->'answers', '[]'::jsonb) || coalesce(i.answers->'general_answers', '[]'::jsonb)) a
    where i.projection_version = 'PUBLIC_INTAKE_V3' and i.created_at >= v_since
  )
  select coalesce(jsonb_agg(jsonb_build_object('question', question, 'answered', answered, 'unknown', unknown, 'none', none)
      order by unknown + none desc, question), '[]'::jsonb)
    into v_questions
  from (
    select question, count(*)::int as answered,
      count(*) filter (where option = 'UNKNOWN')::int as unknown,
      count(*) filter (where option = 'NONE')::int as none
    from answers group by question
    having count(*) filter (where option in ('UNKNOWN', 'NONE')) > 0
    order by count(*) filter (where option in ('UNKNOWN', 'NONE')) desc, question
    limit 20
  ) grouped;

  return jsonb_build_object('period_days', p_period_days, 'follow_days', p_follow_days, 'saved', v_total, 'needs', v_needs, 'questions', v_questions);
end$$;

revoke all on function public.get_prediagnostic_measure_v1(integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.get_prediagnostic_measure_v1(integer, integer) to authenticated;

commit;
