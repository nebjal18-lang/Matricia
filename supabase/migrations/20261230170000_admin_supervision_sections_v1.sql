-- Reads only the parts of the supervision a page shows.
-- Before this, every administration page read every organization, request, quote, contract and mission, page after page,
-- even to list twenty quotes. The rows and the access rule are unchanged; only what is asked for changes.
-- Documents are paged like the rest: they used to stop at 80 and to come back, repeated, on every page.
-- A request now says which service it asks for: the list could only repeat « Demande de service ».
-- 'p_linked' names the section whose rows also carry the dossiers they belong to, found through the real keys.
-- 'largest_total' lets the caller read the following pages at the same time instead of one after the other.
create index if not exists contract_versions_selected_quote_version_idx on public.contract_versions(selected_quote_version_id) where selected_quote_version_id is not null;

-- From any step of a dossier to the others: request, matching run, retained quote, contract, mission.
-- A step that does not exist, or that several candidates could claim, stays empty: never a guess on the names.
create or replace function private.dossier_chain_v1(p_request uuid default null, p_matching uuid default null, p_quote uuid default null, p_contract uuid default null, p_mission uuid default null)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare request uuid := p_request; matching uuid := p_matching; quote uuid := p_quote; contract uuid := p_contract; mission uuid := p_mission;
begin
  if contract is null and mission is not null then
    select m.contract_id into contract from public.missions m where m.id = mission;
  end if;
  if quote is null and contract is not null then
    select v.quote_id into quote from public.contract_versions cv join public.quote_versions v on v.id = cv.selected_quote_version_id where cv.contract_id = contract order by cv.version desc limit 1;
  end if;
  if quote is null and request is not null then
    select q.id into quote from public.rfqs r join public.quotes q on q.rfq_id = r.id and q.status = 'SELECTED' where r.request_id = request order by r.version_number desc limit 1;
  end if;
  if quote is not null then
    select r.request_id, coalesce(matching, r.matching_run_id) into request, matching from public.quotes q join public.rfqs r on r.id = q.rfq_id where q.id = quote;
    if contract is null then
      select cv.contract_id into contract from public.quote_versions v join public.contract_versions cv on cv.selected_quote_version_id = v.id where v.quote_id = quote order by cv.version desc limit 1;
    end if;
  end if;
  if matching is null and request is not null then
    select mr.id into matching from public.matching_runs mr where mr.request_id = request order by mr.started_at desc limit 1;
  end if;
  if mission is null and contract is not null then
    select m.id into mission from public.missions m where m.contract_id = contract;
  end if;
  return jsonb_build_object('request_id', request, 'matching_id', matching, 'quote_id', quote, 'contract_id', contract, 'mission_id', mission);
end $$;
revoke all on function private.dossier_chain_v1(uuid,uuid,uuid,uuid,uuid) from public, anon, authenticated;

create or replace function public.list_admin_supervision_sections_v1(p_sections text[] default null, p_limit integer default 100, p_offset integer default 0, p_linked text default null)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public as $$
declare
  actor uuid := auth.uid();
  ofs integer := greatest(coalesce(p_offset,0),0);
  lim integer := greatest(1, least(coalesce(p_limit, 100), 500));
  every_section constant text[] := array['organizations','requests','quotes','missions','diagnostics','matching','contracts','amendments','documents','messages','exceptions','templates','work_enrichment','notifications','milestones'];
  wanted text[] := coalesce(p_sections, every_section);
begin
  if actor is null or not private.has_platform_role(
    array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','FINANCE_MANAGER','DISPUTE_MANAGER','LIBRARY_MANAGER','READ_ONLY_AUDITOR'],
    actor
  ) then
    raise exception 'ADMIN_SUPERVISION_DENIED' using errcode = '42501';
  end if;

  if not wanted <@ every_section or (p_linked is not null and not p_linked = any(wanted)) then
    raise exception 'ADMIN_SUPERVISION_SECTION_UNKNOWN' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'as_of', statement_timestamp(),
    'read_only', private.has_platform_role(array['READ_ONLY_AUDITOR'], actor)
      and not private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','FINANCE_MANAGER','DISPUTE_MANAGER','LIBRARY_MANAGER'], actor),
    'largest_total', greatest(0,
      case when 'organizations' = any(wanted) then (select count(*) from public.organizations o where o.status in ('ACTIVE','PENDING','SUSPENDED','ARCHIVED')) end,
      case when 'requests' = any(wanted) then (select count(*) from public.service_requests) end,
      case when 'quotes' = any(wanted) then (select count(*) from public.quotes) end,
      case when 'missions' = any(wanted) then (select count(*) from public.missions) end,
      case when 'diagnostics' = any(wanted) then (select count(*) from public.diagnostic_runs) end,
      case when 'matching' = any(wanted) then (select count(*) from public.matching_runs) end,
      case when 'contracts' = any(wanted) then (select count(*) from public.contracts) end,
      case when 'amendments' = any(wanted) then (select count(*) from public.contract_amendments) end,
      case when 'documents' = any(wanted) then (select count(*) from public.client_compliance_documents) + (select count(*) from public.provider_document_versions) end,
      case when 'messages' = any(wanted) then (select count(*) from public.internal_message_threads) end,
      case when 'exceptions' = any(wanted) then (select count(*) from public.admin_work_items w where w.status in ('OPEN','CLAIMED','WAITING_INFORMATION') and w.source_kind in ('EXCEPTION','SLA_BREACH','FINANCE','DISPUTE','DOCUMENT','POOL')) end,
      case when 'templates' = any(wanted) then (select count(*) from public.notification_template_versions t where t.status = 'ACTIVE') end,
      case when 'work_enrichment' = any(wanted) then (select count(*) from public.admin_work_items w where w.status in ('OPEN','CLAIMED','WAITING_INFORMATION')) end,
      case when 'notifications' = any(wanted) then (select count(*) from public.notification_deliveries) end,
      case when 'milestones' = any(wanted) then (select count(*) from public.mission_milestones) end
    ),
    'organizations', case when 'organizations' = any(wanted) then coalesce((
      select jsonb_agg(item order by item->>'display_name')
      from (
        select jsonb_build_object(
          'id', o.id,
          'display_name', o.display_name,
          'legal_name', o.legal_name,
          'status', o.status,
          'created_at', o.created_at,
          'member_count', (select count(*)::int from public.organization_memberships m where m.organization_id = o.id and m.status = 'ACTIVE'),
          'open_requests', (select count(*)::int from public.service_requests r where r.client_organization_id = o.id and r.status not in ('CANCELLED','CLOSED')),
          'open_disputes', (select count(*)::int from public.dispute_cases d where d.client_organization_id = o.id and d.status <> 'CLOSED'),
          'role_codes', private.administration_organization_roles_v1(o.id),
          'client_compliance_status', (select cc.status from public.client_compliance_cases cc where cc.organization_id = o.id),
          'provider_identity_verified', case when exists(select 1 from public.provider_profiles pp where pp.provider_organization_id = o.id) then private.provider_current_identity_is_verified_v1(o.id) end,
          'canonical_identity_verified', (select count(distinct oi.identifier_type) = 3 from public.organization_identifiers oi where oi.organization_id = o.id and oi.is_active and oi.verification_status = 'VERIFIED' and oi.identifier_type in ('ICE','IF','RC'))
        ) item
        from public.organizations o
        where o.status in ('ACTIVE','PENDING','SUSPENDED','ARCHIVED')
        order by o.updated_at desc nulls last, o.created_at desc, o.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'requests', case when 'requests' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'created_at') desc)
      from (
        select jsonb_build_object(
          'id', r.id,
          'organization_id', r.client_organization_id,
          'organization_name', o.display_name,
          'status', r.status,
          'library_id', r.library_id,
          'service_id', r.service_id,
          'title_fr', sv.name_fr,
          'title_ar', sv.name_ar,
          'domain_label_fr', lv.name_fr,
          'domain_label_ar', lv.name_ar,
          'created_at', r.created_at,
          'matching_runs', (select count(*)::int from public.matching_runs mr where mr.request_id = r.id),
          'rfq_count', (select count(*)::int from public.rfqs q where q.request_id = r.id),
          'quote_count', (select count(*)::int from public.quotes qt join public.rfqs q on q.id = qt.rfq_id where q.request_id = r.id)
        ) || case when p_linked = 'requests' then jsonb_build_object('chain', private.dossier_chain_v1(p_request => r.id)) else '{}'::jsonb end item
        from public.service_requests r
        join public.organizations o on o.id = r.client_organization_id
        left join public.catalog_services s on s.id = r.service_id
        left join public.catalog_service_versions sv on sv.id = coalesce(s.current_published_version_id, s.current_draft_version_id)
        left join public.catalog_libraries l on l.id = r.library_id
        left join public.catalog_library_versions lv on lv.id = coalesce(l.current_published_version_id, l.current_draft_version_id)
        order by r.created_at desc,r.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'quotes', case when 'quotes' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'updated_at') desc)
      from (
        select jsonb_build_object(
          'id', qt.id,
          'rfq_id', qt.rfq_id,
          'request_id', q.request_id,
          'provider_organization_id', qt.provider_organization_id,
          'provider_name', po.display_name,
          'client_name', co.display_name,
          'status', qt.status,
          'updated_at', qt.updated_at,
          'version_number', v.version_number,
          'currency', v.currency,
          'subtotal_minor', v.subtotal_minor::text,
          'tax_minor', v.tax_minor::text,
          'total_minor', v.total_minor::text,
          'duration_days', v.duration_days,
          'valid_until', v.valid_until
        ) || case when p_linked = 'quotes' then jsonb_build_object('chain', private.dossier_chain_v1(p_quote => qt.id)) else '{}'::jsonb end item
        from public.quotes qt
        left join public.quote_versions v on v.id = qt.current_version_id
        join public.rfqs q on q.id = qt.rfq_id
        join public.service_requests r on r.id = q.request_id
        join public.organizations co on co.id = r.client_organization_id
        join public.organizations po on po.id = qt.provider_organization_id
        order by qt.updated_at desc nulls last,qt.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'missions', case when 'missions' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'updated_at') desc)
      from (
        select jsonb_build_object(
          'id', m.id,
          'contract_id', m.contract_id,
          'status', m.status,
          'client_organization_id', m.client_organization_id,
          'provider_organization_id', m.provider_organization_id,
          'client_name', co.display_name,
          'provider_name', po.display_name,
          'updated_at', m.updated_at,
          'milestone_count', (select count(*)::int from public.mission_milestones mm where mm.mission_id = m.id),
          'deliverable_count', (select count(*)::int from public.deliverables md where md.mission_id = m.id)
        ) || case when p_linked = 'missions' then jsonb_build_object('chain', private.dossier_chain_v1(p_mission => m.id)) else '{}'::jsonb end item
        from public.missions m
        join public.organizations co on co.id = m.client_organization_id
        join public.organizations po on po.id = m.provider_organization_id
        order by m.updated_at desc nulls last,m.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'diagnostics', case when 'diagnostics' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'completed_at') desc)
      from (
        select jsonb_build_object(
          'id', d.id,
          'organization_id', d.organization_id,
          'organization_name', o.display_name,
          'status', d.status,
          'rating', d.rating,
          'overall_score', d.overall_score,
          'completed_at', d.completed_at,
          'questionnaire_version_id', qs.questionnaire_version_id,
          'questionnaire_version', qv.version,
          'questionnaire_title_fr', qv.title_fr,
          'questionnaire_title_ar', qv.title_ar
        ) item
        from public.diagnostic_runs d
        join public.organizations o on o.id = d.organization_id
        left join public.questionnaire_sessions qs on qs.id = d.questionnaire_session_id
        left join public.questionnaire_versions qv on qv.id = qs.questionnaire_version_id
        order by d.completed_at desc nulls last,d.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'matching', case when 'matching' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'started_at') desc)
      from (
        select jsonb_build_object(
          'id', mr.id,
          'request_id', mr.request_id,
          'organization_id', r.client_organization_id,
          'organization_name', o.display_name,
          'status', mr.status,
          'policy_version', mr.policy_version,
          'started_at', mr.started_at,
          'eligible_count', (select count(*)::int from public.matching_candidates c where c.matching_run_id = mr.id and c.eligible),
          'excluded_count', (select count(*)::int from public.matching_candidates c where c.matching_run_id = mr.id and not c.eligible),
          'rfq_count', (select count(*)::int from public.rfqs q where q.matching_run_id = mr.id),
          'candidates', coalesce((
            select jsonb_agg(jsonb_build_object(
              'provider_organization_id', c.provider_organization_id,
              'provider_name', po.display_name,
              'eligible', c.eligible,
              'score_basis_points', c.score_basis_points,
              'exclusion_reasons', to_jsonb(c.exclusion_reasons)
            ) order by c.eligible desc, c.score_basis_points desc)
            from public.matching_candidates c
            join public.organizations po on po.id = c.provider_organization_id
            where c.matching_run_id = mr.id
            limit 20
          ), '[]'::jsonb)
        ) || case when p_linked = 'matching' then jsonb_build_object('chain', private.dossier_chain_v1(p_request => mr.request_id, p_matching => mr.id)) else '{}'::jsonb end item
        from public.matching_runs mr
        join public.service_requests r on r.id = mr.request_id
        join public.organizations o on o.id = r.client_organization_id
        order by mr.started_at desc,mr.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'contracts', case when 'contracts' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'id'))
      from (
        select jsonb_build_object(
          'id', c.id,
          'status', c.status,
          'current_version', c.current_version,
          'client_organization_id', c.client_organization_id,
          'provider_organization_id', c.provider_organization_id,
          'client_name', co.display_name,
          'provider_name', po.display_name,
          'signature_count', (select count(*)::int from public.contract_signatures s where s.contract_id = c.id),
          'mission_id', (select m.id from public.missions m where m.contract_id = c.id order by m.created_at desc limit 1)
        ) || case when p_linked = 'contracts' then jsonb_build_object('chain', private.dossier_chain_v1(p_contract => c.id)) else '{}'::jsonb end item
        from public.contracts c
        join public.organizations co on co.id = c.client_organization_id
        join public.organizations po on po.id = c.provider_organization_id
        order by c.created_at desc,c.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'amendments', case when 'amendments' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'amendment_number') desc)
      from (
        select jsonb_build_object(
          'id', a.id,
          'contract_id', a.contract_id,
          'status', a.status,
          'amendment_number', a.amendment_number,
          'price_delta_minor', a.price_delta_minor::text,
          'client_name', co.display_name,
          'provider_name', po.display_name,
          'client_organization_id', c.client_organization_id
        ) || case when p_linked = 'amendments' then jsonb_build_object('chain', private.dossier_chain_v1(p_contract => a.contract_id)) else '{}'::jsonb end item
        from public.contract_amendments a
        join public.contracts c on c.id = a.contract_id
        join public.organizations co on co.id = c.client_organization_id
        join public.organizations po on po.id = c.provider_organization_id
        order by a.created_at desc,a.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'documents', case when 'documents' = any(wanted) then coalesce((
      select jsonb_agg(item)
      from (
        select x.item
        from (
          select d.id, d.created_at, jsonb_build_object(
            'id', d.id,
            'kind', 'CLIENT_COMPLIANCE',
            'code', d.document_type,
            'status', d.status,
            'organization_id', d.organization_id,
            'organization_name', o.display_name,
            'expires_on', d.expires_on,
            'version', d.version
          ) item
          from public.client_compliance_documents d
          join public.organizations o on o.id = d.organization_id
          union all
          select v.id, v.created_at, jsonb_build_object(
            'id', v.id,
            'kind', f.document_kind,
            'code', f.code,
            'status', v.status,
            'organization_id', f.provider_organization_id,
            'organization_name', o.display_name,
            'expires_on', v.expires_on,
            'version', v.version_number
          ) item
          from public.provider_document_versions v
          join public.provider_document_families f on f.id = v.family_id
          join public.organizations o on o.id = f.provider_organization_id
        ) x
        order by x.created_at desc,x.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'messages', case when 'messages' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'created_at') desc)
      from (
        select jsonb_build_object(
          'id', t.id,
          'subject', t.subject,
          'status', t.status,
          'object_id', t.object_id,
          'service_request_id', t.service_request_id,
          'client_organization_id', t.client_organization_id,
          'provider_organization_id', t.provider_organization_id,
          'client_name', co.display_name,
          'provider_name', po.display_name,
          'created_at', t.created_at
        ) || case when p_linked = 'messages' then jsonb_build_object('chain', private.dossier_chain_v1(p_request => t.service_request_id)) else '{}'::jsonb end item
        from public.internal_message_threads t
        join public.organizations co on co.id = t.client_organization_id
        join public.organizations po on po.id = t.provider_organization_id
        order by t.created_at desc,t.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'exceptions', case when 'exceptions' = any(wanted) then coalesce((
      select jsonb_agg(item order by (item->>'due_at'))
      from (
        select jsonb_build_object(
          'id', w.id,
          'source_kind', w.source_kind,
          'priority', w.priority,
          'status', w.status,
          'due_at', w.due_at,
          'title_fr', w.title_fr,
          'title_ar', w.title_ar,
          'resource_type', w.resource_type,
          'resource_id', w.resource_id,
          'organization_id', w.organization_id
        ) item
        from public.admin_work_items w
        where w.status in ('OPEN','CLAIMED','WAITING_INFORMATION')
          and w.source_kind in ('EXCEPTION','SLA_BREACH','FINANCE','DISPUTE','DOCUMENT','POOL')
        order by w.severity_rank desc, w.due_at,w.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'templates', case when 'templates' = any(wanted) then coalesce((
      select jsonb_agg(item order by item->>'template_code')
      from (
        select jsonb_build_object(
          'id', t.id,
          'template_code', t.template_code,
          'event_type', t.event_type,
          'category_code', t.category_code,
          'locale', t.locale,
          'version', t.version,
          'status', t.status,
          'mandatory', t.mandatory,
          'channels', to_jsonb(t.channels)
        ) item
        from public.notification_template_versions t
        where t.status = 'ACTIVE'
        order by t.template_code, t.locale,t.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'work_enrichment', case when 'work_enrichment' = any(wanted) then coalesce((
      select jsonb_object_agg(x.id::text, x.payload)
      from (
        select w.id, jsonb_build_object(
          'organization_name', o.display_name,
          'assignee_label', coalesce(p.display_name, case when w.assigned_to is null then null else left(w.assigned_to::text, 8) end)
        ) payload
        from public.admin_work_items w
        left join public.organizations o on o.id = w.organization_id
        left join public.user_profiles p on p.id = w.assigned_to
        where w.status in ('OPEN','CLAIMED','WAITING_INFORMATION')
        order by w.severity_rank desc, w.due_at,w.id
        limit lim offset ofs
      ) x
    ), '{}'::jsonb) else '{}'::jsonb end,
    'notifications', case when 'notifications' = any(wanted) then coalesce((
      select jsonb_agg(item)
      from (
        select jsonb_build_object(
          'id', d.id,
          'organization_id', n.organization_id,
          'organization_name', o.display_name,
          'event_type', n.event_type,
          'channel', d.channel,
          'status', d.status,
          'priority', n.priority,
          'read_at', n.read_at,
          'updated_at', d.updated_at,
          'error_code', d.last_error_code,
          'attempt_count', d.attempt_count
        ) item
        from public.notification_deliveries d
        join public.notification_instances n on n.id = d.notification_id
        join public.organizations o on o.id = n.organization_id
        order by d.updated_at desc,d.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end,
    'milestones', case when 'milestones' = any(wanted) then coalesce((
      select jsonb_agg(item)
      from (
        select jsonb_build_object(
          'id', m.id,
          'mission_id', m.mission_id,
          'milestone_key', m.milestone_key,
          'title_fr', m.title_fr,
          'title_ar', m.title_ar,
          'status', m.status,
          'organization_id', mission.client_organization_id,
          'owner_name', o.display_name,
          'due_at', m.due_at,
          'deliverable_count', (select count(*) from public.deliverables d where d.milestone_id = m.id),
          'proof_count', (select count(*) from public.delivery_proofs p join public.delivery_versions v on v.id = p.delivery_version_id join public.deliverables d on d.id = v.deliverable_id where d.milestone_id = m.id)
        ) || case when p_linked = 'milestones' then jsonb_build_object('chain', private.dossier_chain_v1(p_mission => m.mission_id)) else '{}'::jsonb end item
        from public.mission_milestones m
        join public.missions mission on mission.id = m.mission_id
        join public.organizations o on o.id = m.owner_organization_id
        order by m.due_at nulls last,m.id
        limit lim offset ofs
      ) q
    ), '[]'::jsonb) else '[]'::jsonb end
  );
end $$;
revoke all on function public.list_admin_supervision_sections_v1(text[],integer,integer,text) from public, anon;
grant execute on function public.list_admin_supervision_sections_v1(text[],integer,integer,text) to authenticated, service_role;
comment on function public.list_admin_supervision_sections_v1(text[],integer,integer,text) is 'Administration supervision, restricted to the sections the page shows. Same roles and same rows as list_admin_supervision_page_v1.';

-- One definition of the rows: the complete read is the sections read with every section.
create or replace function public.list_admin_supervision_page_v1(p_limit integer default 100, p_offset integer default 0)
returns jsonb language sql stable security definer set search_path = pg_catalog, public as $$
  select public.list_admin_supervision_sections_v1(null, p_limit, p_offset) - 'largest_total'
$$;
