-- Espace franchisé : une seule lecture pour toute la bibliothèque mandatée.
-- Les lectures ligne par ligne faisaient revérifier les droits à chaque page (temps au carré du volume) et
-- s'arrêtaient à 5 000 lignes. Ici les droits sont vérifiés une fois, avec les mêmes règles que les
-- politiques de lecture, puis les listes sont construites par jointures.

create index if not exists service_requests_library_updated_idx
  on public.service_requests (library_id, updated_at desc, id);
create index if not exists diagnostic_opportunities_run_idx
  on public.diagnostic_opportunities (diagnostic_run_id);

create or replace function public.franchise_operations_snapshot_v1(p_franchise_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'pg_catalog'
as $function$
declare
  f public.franchises%rowtype;
  v_actor uuid := auth.uid();
  v_mandated boolean;
  v_definitions boolean;
  result jsonb;
begin
  if v_actor is null or not private.active_franchise_messaging_scope(p_franchise_id, v_actor) then
    raise exception 'FRANCHISE_OPERATIONS_SCOPE_DENIED' using errcode = '42501';
  end if;
  select * into f from public.franchises where id = p_franchise_id;
  -- Même règle que les politiques « franchise_library_read » : franchise active sur la bibliothèque.
  v_mandated := private.franchise_mandated_library(f.library_id, v_actor);
  v_definitions := v_mandated or private.has_library_permission(f.library_id, 'CATALOG_VIEW_DRAFT', v_actor);

  with requests as materialized (
    select r.id, r.status, r.service_id, r.current_version_id, r.updated_at
    from public.service_requests r
    where r.library_id = f.library_id and v_mandated
  ), runs as materialized (
    select m.id, m.request_id, m.started_at
    from public.matching_runs m join requests r on r.id = m.request_id
  ), consultations as materialized (
    select q.id, q.request_id
    from public.rfqs q join requests r on r.id = q.request_id
  ), diagnostics as materialized (
    select d.id from public.diagnostic_runs d where d.library_id = f.library_id and v_mandated
  )
  select jsonb_build_object(
    'complete', true,
    'franchiseId', f.id,
    'libraryId', f.library_id,
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'status', r.status, 'title', coalesce(s.code, r.status), 'urgency', v.urgency)
        order by r.updated_at desc, r.id)
      from requests r
      left join public.catalog_services s on s.id = r.service_id
      left join public.service_request_versions v on v.id = r.current_version_id and v.request_id = r.id), '[]'::jsonb),
    'matching', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'requestId', m.request_id, 'eligible', c.eligible, 'scoreBps', c.score_basis_points)
        order by m.started_at desc, m.id, c.id)
      from runs m join public.matching_candidates c on c.matching_run_id = m.id), '[]'::jsonb),
    'quotes', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'requestId', q.request_id, 'status', o.status,
          'totalMinor', v.total_minor::text, 'currency', v.currency) order by o.id)
      from consultations q
      join public.quotes o on o.rfq_id = q.id
      left join lateral (
        select qv.total_minor, qv.currency from public.quote_versions qv
        where qv.quote_id = o.id order by qv.version_number desc limit 1) v on true), '[]'::jsonb),
    'anomalies', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'titleFr', a.title_fr, 'titleAr', a.title_ar, 'severity', a.severity,
          'status', a.status, 'code', a.anomaly_code, 'blocking', a.blocking) order by a.created_at desc, a.id)
      from diagnostics d join public.diagnostic_anomalies a on a.diagnostic_run_id = d.id), '[]'::jsonb),
    'recommendations', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'titleFr', a.title_fr, 'titleAr', a.title_ar, 'priority', a.priority,
          'serviceId', a.service_id, 'serviceCode', s.code, 'solutionLevel', a.solution_level) order by a.priority, a.id)
      from diagnostics d
      join public.diagnostic_recommendations a on a.diagnostic_run_id = d.id
      left join public.catalog_services s on s.id = a.service_id), '[]'::jsonb),
    'opportunities', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'status', a.status, 'priority', a.priority,
          'serviceId', a.service_id, 'serviceCode', s.code, 'solutionLevel', a.solution_level) order by a.created_at desc, a.id)
      from diagnostics d
      join public.diagnostic_opportunities a on a.diagnostic_run_id = d.id
      left join public.catalog_services s on s.id = a.service_id), '[]'::jsonb),
    'threads', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'subject', t.subject, 'status', t.status) order by t.created_at desc, t.id)
      from public.internal_message_threads t
      join public.service_requests r on r.id = t.service_request_id and r.library_id = f.library_id
      where private.can_access_internal_message_thread(t.id, v_actor)
        and (v_mandated or private.can_read_service_request(r.id, v_actor))), '[]'::jsonb),
    'skus', coalesce((
      select jsonb_agg(jsonb_build_object('id', k.id, 'code', k.code, 'status', k.status, 'serviceId', k.service_id) order by k.id)
      from public.service_skus k
      join public.catalog_services s on s.id = k.service_id and s.library_id = f.library_id
      where k.status = 'ACTIVE' and v_mandated), '[]'::jsonb),
    'disputes', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'status', d.status, 'urgency', d.urgency, 'obligationKey', d.obligation_key) order by d.id)
      from public.dispute_cases d
      join public.missions m on m.id = d.mission_id
      join public.contract_versions cv on cv.id = m.contract_version_id
      join public.quote_versions qv on qv.id = cv.selected_quote_version_id
      join requests r on r.id = (select q.request_id from public.rfqs q where q.id = qv.rfq_id)), '[]'::jsonb),
    'anomalyDefinitions', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.definition_id, 'titleFr', x.title_fr, 'titleAr', x.title_ar,
          'severity', x.severity, 'status', x.severity) order by x.version desc, x.id)
      from (select distinct on (v.definition_id) v.id, v.definition_id, v.version, v.title_fr, v.title_ar, v.severity
            from public.anomaly_definition_versions v where v.library_id = f.library_id and v_definitions
            order by v.definition_id, v.version desc, v.id) x), '[]'::jsonb),
    'riskDefinitions', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.definition_id, 'titleFr', x.title_fr, 'titleAr', x.title_ar,
          'criticality', x.criticality, 'status', x.criticality) order by x.version desc, x.id)
      from (select distinct on (v.definition_id) v.id, v.definition_id, v.version, v.title_fr, v.title_ar, v.criticality
            from public.risk_definition_versions v where v.library_id = f.library_id and v_definitions
            order by v.definition_id, v.version desc, v.id) x), '[]'::jsonb),
    'recommendationDefinitions', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.definition_id, 'titleFr', x.title_fr, 'titleAr', x.title_ar,
          'solutionLevel', x.solution_level, 'serviceId', x.service_id) order by x.version desc, x.id)
      from (select distinct on (v.definition_id) v.id, v.definition_id, v.version, v.title_fr, v.title_ar, v.solution_level, v.service_id
            from public.recommendation_definition_versions v where v.library_id = f.library_id and v_definitions
            order by v.definition_id, v.version desc, v.id) x), '[]'::jsonb),
    'volumeProposals', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'skuId', p.sku_id, 'status', p.status, 'paymentModel', p.payment_model)
        order by p.created_at desc, p.id)
      from public.franchise_volume_proposals p
      where p.library_id = f.library_id and private.franchise_access(p.franchise_id, v_actor)), '[]'::jsonb)
  ) into result;
  return result;
end
$function$;

revoke all on function public.franchise_operations_snapshot_v1(uuid) from public, anon;
grant execute on function public.franchise_operations_snapshot_v1(uuid) to authenticated;
