-- Persist the public prediagnostic answered by domain (PUBLIC_INTAKE_V2).
-- Answers reference validated catalogue questions Q-DIAG-<LIB>-BASE-NN; priorities
-- are recomputed server-side (PUBLIC_PRIORITY_V2) and carry the catalogue chain
-- ANOM -> RISK -> REC. No /100 score. V1 intakes and their RPC are unchanged.
-- Rollback: revoke the RPC and drop the promotion guard trigger; V2 intakes stay immutable.

alter table public.public_diagnostic_intakes drop constraint public_diagnostic_intakes_projection_version_check;
alter table public.public_diagnostic_intakes add constraint public_diagnostic_intakes_projection_version_check
  check (projection_version in ('PUBLIC_INTAKE_V1','PUBLIC_INTAKE_V2'));
alter table public.public_diagnostic_intakes drop constraint public_diagnostic_intakes_policy_version_check;
alter table public.public_diagnostic_intakes add constraint public_diagnostic_intakes_policy_version_check
  check ((projection_version = 'PUBLIC_INTAKE_V1' and policy_version = 'PUBLIC_PRIORITY_V1')
      or (projection_version = 'PUBLIC_INTAKE_V2' and policy_version = 'PUBLIC_PRIORITY_V2'));

-- Domain contract, mirrored from apps/web/modules/public/data/journey/diagnostic-domains.ts.
create function private.public_domain_library(p_domain text, p_template text) returns text
language sql immutable set search_path = pg_catalog as $$
  select case p_domain
    when 'digital' then 'IT'
    when 'finance' then 'ACC'
    when 'team' then 'HR'
    when 'quality' then 'QHSE'
    when 'customers' then case when p_template in ('risks','tools','documentation') then 'COM' else 'SALES' end
    when 'legal_risk' then case when p_template in ('risks','tools','documentation') then 'INS' else 'LEGAL' end
    when 'operations' then case when p_template in ('risks','tools','documentation') then 'BTP' else 'LOG' end
  end
$$;
revoke all on function private.public_domain_library(text, text) from public, anon, authenticated, service_role;

create function private.prioritize_public_domain_diagnostic_v2(p_domain text, p_team_size text, p_responses jsonb) returns jsonb
language plpgsql immutable set search_path = pg_catalog as $$
declare
  t record;
  answer text;
  severity text;
  lvl int;
  lib text;
  found jsonb := '[]'::jsonb;
  unknown jsonb := '[]'::jsonb;
  result jsonb;
begin
  for t in
    select * from (values
      (1,'owner','02','OWNER'),(2,'kpi','04','KPI'),(3,'risks','05','RISKS'),(4,'tools','07','TOOLS'),
      (5,'incidents','09','INCIDENTS'),(6,'documentation','06','DOCUMENTATION'),(7,'skills','08','SKILLS')
    ) as v(position, template, base, suffix) order by position
  loop
    answer := p_responses->>t.template;
    if answer is null then continue; end if;
    lib := private.public_domain_library(p_domain, t.template);
    if answer = 'UNKNOWN' then
      unknown := unknown || jsonb_build_array(jsonb_build_object('template',t.template,'catalog_question_id','Q-DIAG-'||lib||'-BASE-'||t.base,'answer',answer,'library',lib));
      continue;
    end if;
    severity := case
      when t.template = 'owner' and answer = 'NO' then 'high'
      when t.template = 'kpi' and answer = 'NO' then 'medium'
      when t.template = 'kpi' and answer = 'PARTIAL' then 'low'
      when t.template in ('risks','tools') and answer = 'NO' then 'high'
      when t.template in ('risks','tools') and answer = 'PARTIAL' then 'medium'
      when t.template = 'incidents' and answer = 'YES' then 'high'
      when t.template in ('documentation','skills') and answer = 'NO' then 'medium'
      when t.template in ('documentation','skills') and answer = 'PARTIAL' then 'low'
    end;
    if severity is null then continue; end if;
    lvl := case severity when 'high' then 3 when 'medium' then 2 else 1 end
      + case when p_team_size = 'solo' and t.template in ('owner','documentation') then -1
             when p_team_size = 'large' and t.template in ('documentation','kpi') then 1 else 0 end;
    lvl := least(greatest(lvl, 1), 3);
    found := found || jsonb_build_array(jsonb_build_object(
      'code', t.template, 'severity', case lvl when 3 then 'high' when 2 then 'medium' else 'low' end, 'rank', lvl, 'position', t.position,
      'library', lib, 'catalog_question_id', 'Q-DIAG-'||lib||'-BASE-'||t.base, 'answer', answer,
      'anomaly_code', 'ANOM-'||lib||'-BASE-'||t.suffix, 'risk_code', 'RISK-'||lib||'-BASE-'||t.suffix, 'recommendation_code', 'REC-'||lib||'-BASE-'||t.suffix));
  end loop;
  select coalesce(jsonb_agg(value - 'rank' - 'position' order by (value->>'rank')::int desc, (value->>'position')::int), '[]'::jsonb)
    into result
    from (select value from jsonb_array_elements(found) order by (value->>'rank')::int desc, (value->>'position')::int limit 3) top;
  if jsonb_array_length(result) < 3 and jsonb_array_length(unknown) > 0 then
    result := result || jsonb_build_array(jsonb_build_object('code','verify','severity','verify','library',unknown->0->>'library','sources',unknown));
  end if;
  return result;
end;
$$;
revoke all on function private.prioritize_public_domain_diagnostic_v2(text, text, jsonb) from public, anon, authenticated, service_role;

create function public.save_public_domain_diagnostic_intake(
  p_organization_id uuid,
  p_answers jsonb,
  p_locale text,
  p_idempotency_key text,
  p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  actor uuid := auth.uid();
  v_domain text;
  v_responses jsonb;
  response_key text;
  allowed text[];
  priorities jsonb;
  v_content_hash text;
  existing public.public_diagnostic_intakes%rowtype;
  intake_id uuid;
  response jsonb;
begin
  if actor is null or not private.has_org_role(p_organization_id, array['CLIENT_OWNER','CLIENT_ADMIN','CLIENT_BUYER'], actor) then
    raise exception 'PUBLIC_DIAGNOSTIC_INTAKE_DENIED' using errcode = '42501';
  end if;
  if p_locale not in ('fr','ar') or p_idempotency_key !~ '^[0-9a-f]{64}$' or jsonb_typeof(p_answers) <> 'object'
     or pg_column_size(p_answers) > 8192
     or exists (select 1 from jsonb_object_keys(p_answers) k where k not in ('domain','sector','team_size','responses'))
     or (select count(*) from jsonb_object_keys(p_answers)) <> 4 then
    raise exception 'INVALID_PUBLIC_DIAGNOSTIC_INTAKE' using errcode = '22023';
  end if;
  v_domain := p_answers->>'domain';
  v_responses := p_answers->'responses';
  if v_domain not in ('digital','customers','finance','legal_risk','team','operations','quality')
     or p_answers->>'sector' not in ('professional_services','commerce','construction','industry_logistics','other')
     or p_answers->>'team_size' not in ('solo','small','medium','large')
     or jsonb_typeof(v_responses) <> 'object' then
    raise exception 'INVALID_PUBLIC_DIAGNOSTIC_INTAKE' using errcode = '22023';
  end if;
  -- The 5 core catalogue questions are mandatory; follow-ups only when triggered.
  if exists (select 1 from unnest(array['owner','kpi','risks','tools','incidents']) k where not v_responses ? k)
     or (v_responses ? 'documentation') <> (v_responses->>'risks' in ('NO','PARTIAL'))
     or (v_responses ? 'skills') <> (v_responses->>'incidents' = 'YES') then
    raise exception 'INVALID_PUBLIC_DIAGNOSTIC_INTAKE' using errcode = '22023';
  end if;
  for response_key in select jsonb_object_keys(v_responses) loop
    allowed := case response_key
      when 'owner' then array['YES','NO','UNKNOWN']
      when 'kpi' then array['YES','NO','PARTIAL']
      when 'risks' then array['YES','NO','PARTIAL']
      when 'documentation' then array['YES','NO','PARTIAL']
      when 'tools' then array['YES','PARTIAL','NO','UNKNOWN']
      when 'skills' then array['YES','PARTIAL','NO','UNKNOWN']
      when 'incidents' then array['YES','NO']
    end;
    if allowed is null or jsonb_typeof(v_responses->response_key) <> 'string' or not (v_responses->>response_key = any(allowed)) then
      raise exception 'INVALID_PUBLIC_DIAGNOSTIC_INTAKE' using errcode = '22023';
    end if;
  end loop;

  priorities := private.prioritize_public_domain_diagnostic_v2(v_domain, p_answers->>'team_size', v_responses);
  v_content_hash := encode(extensions.digest(convert_to(jsonb_build_object('projection_version','PUBLIC_INTAKE_V2','organization_id',p_organization_id,'answers',p_answers)::text,'UTF8'),'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended('public-diagnostic-intake:'||p_organization_id::text||':'||v_content_hash, 0));
  select * into existing from public.public_diagnostic_intakes intake
    where intake.organization_id = p_organization_id and intake.content_hash = v_content_hash;
  if found then
    return jsonb_build_object('outcome','PUBLIC_DIAGNOSTIC_INTAKE_SAVED','intake_id',existing.id,'status',existing.status,'priorities',existing.priorities,'replayed',true);
  end if;

  insert into public.public_diagnostic_intakes(organization_id, created_by, projection_version, policy_version, locale, answers, priorities, content_hash)
    values (p_organization_id, actor, 'PUBLIC_INTAKE_V2', 'PUBLIC_PRIORITY_V2', p_locale, p_answers, priorities, v_content_hash)
    returning id into intake_id;
  response := jsonb_build_object('outcome','PUBLIC_DIAGNOSTIC_INTAKE_SAVED','intake_id',intake_id,'status','INDICATIVE','priorities',priorities,'replayed',false);
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (p_organization_id, actor, 'USER', 'public_diagnostic.intake.saved', 'public_diagnostic_intake', intake_id::text, p_correlation_id,
            jsonb_build_object('projection_version','PUBLIC_INTAKE_V2','policy_version','PUBLIC_PRIORITY_V2','domain',v_domain,'content_hash',v_content_hash), repeat('0',64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (p_organization_id, 'public_diagnostic_intake', intake_id::text, 'PublicDiagnosticIntakeSavedV2', p_correlation_id, response, 'public-diagnostic-intake:'||v_content_hash);
  return response;
end$$;
revoke all on function public.save_public_domain_diagnostic_intake(uuid, jsonb, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.save_public_domain_diagnostic_intake(uuid, jsonb, text, text, uuid) to authenticated;

-- PUBLIC_DIAGNOSTIC_V1 scoring only understands V1 answers: refuse promoting a V2 intake
-- instead of producing a misleading score.
create function private.guard_public_diagnostic_promotion_projection() returns trigger
language plpgsql set search_path = pg_catalog, public, private as $$
begin
  if exists (select 1 from public.public_diagnostic_intakes intake where intake.id = new.intake_id and intake.projection_version <> 'PUBLIC_INTAKE_V1') then
    raise exception 'PUBLIC_DIAGNOSTIC_PROMOTION_UNSUPPORTED_PROJECTION' using errcode = '22023';
  end if;
  return new;
end$$;
create trigger public_diagnostic_promotions_projection_guard before insert on public.public_diagnostic_promotions
  for each row execute function private.guard_public_diagnostic_promotion_projection();
revoke all on function private.guard_public_diagnostic_promotion_projection() from public, anon, authenticated, service_role;
