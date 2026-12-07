-- Save the adaptive public prediagnostic in the client space (PUBLIC_INTAKE_V3).
-- The visitor's answers are codes of situations defined by an approved prediagnostic rules version
-- (20261206190000_prediagnostic_rules_v1). The result is computed by the application with
-- @matricia/prediagnostic-engine from those answers and that version; the database checks that the
-- answers and the result only name questions, situations, services and domains of that version, and
-- keeps the version so every saved result can be recomputed and audited. V1/V2 intakes are unchanged.
-- Rollback: revoke public.save_prediagnostic_intake_v3; saved V3 intakes stay immutable.
begin;

alter table public.public_diagnostic_intakes add column rule_version_id uuid references public.prediagnostic_rule_versions(id) on delete restrict;
alter table public.public_diagnostic_intakes add column result jsonb;

alter table public.public_diagnostic_intakes drop constraint public_diagnostic_intakes_projection_version_check;
alter table public.public_diagnostic_intakes add constraint public_diagnostic_intakes_projection_version_check
  check (projection_version in ('PUBLIC_INTAKE_V1','PUBLIC_INTAKE_V2','PUBLIC_INTAKE_V3'));
alter table public.public_diagnostic_intakes drop constraint public_diagnostic_intakes_policy_version_check;
alter table public.public_diagnostic_intakes add constraint public_diagnostic_intakes_policy_version_check
  check ((projection_version = 'PUBLIC_INTAKE_V1' and policy_version = 'PUBLIC_PRIORITY_V1')
      or (projection_version = 'PUBLIC_INTAKE_V2' and policy_version = 'PUBLIC_PRIORITY_V2')
      or (projection_version = 'PUBLIC_INTAKE_V3' and policy_version = 'PREDIAGNOSTIC_RULES'));
alter table public.public_diagnostic_intakes add constraint public_diagnostic_intakes_v3_shape_check
  check ((projection_version = 'PUBLIC_INTAKE_V3') = (rule_version_id is not null)
     and (projection_version = 'PUBLIC_INTAKE_V3') = (result is not null)
     and (result is null or (jsonb_typeof(result) = 'object' and pg_column_size(result) <= 8192)));
create index public_diagnostic_intakes_rule_version_idx on public.public_diagnostic_intakes(rule_version_id) where rule_version_id is not null;

-- Questions of a rules version that may be answered for a domain (or the general check-up).
create function private.prediagnostic_question_options_v1(p_rules jsonb, p_domain text) returns table(question text, options text[])
language sql immutable set search_path = pg_catalog as $$
  select q->>'id', array(select o->>'id' from jsonb_array_elements(q->'options') o) || array['NONE','UNKNOWN']
  from jsonb_array_elements(case when p_domain = 'general' then p_rules->'general'->'questions'
    else (select d->'questions' from jsonb_array_elements(p_rules->'domains') d where d->>'id' = p_domain) end) q
$$;

-- Services a rules version can designate.
create function private.prediagnostic_rule_services_v1(p_rules jsonb) returns text[]
language sql immutable set search_path = pg_catalog as $$
  select coalesce(array_agg(distinct code), '{}') from (
    select jsonb_path_query(p_rules, '$.**.effects[*].service') #>> '{}' as code
    union select jsonb_path_query(p_rules, '$.domains[*].crossLinks[*].service') #>> '{}'
  ) referenced
$$;

-- Answers are an ordered list of {question, option}, each question at most once, all known for the domain.
create function private.prediagnostic_answers_valid_v1(p_answers jsonb, p_rules jsonb, p_domain text) returns boolean
language sql immutable set search_path = pg_catalog as $$
  select jsonb_typeof(p_answers) = 'array' and jsonb_array_length(p_answers) <= 40
    and not exists (select 1 from jsonb_array_elements(p_answers) a
      where jsonb_typeof(a) <> 'object' or (select count(*) from jsonb_object_keys(a)) <> 2
        or not exists (select 1 from private.prediagnostic_question_options_v1(p_rules, p_domain) q
          where q.question = a->>'question' and a->>'option' = any(q.options)))
    and (select count(distinct a->>'question') from jsonb_array_elements(p_answers) a) = jsonb_array_length(p_answers)
$$;

create function private.prediagnostic_result_valid_v1(p_result jsonb, p_needs jsonb, p_rules jsonb, p_state jsonb) returns boolean
language sql immutable set search_path = pg_catalog as $$
  with services as (select private.prediagnostic_rule_services_v1(p_rules) as known),
  asked as (
    select a->>'question' as question from jsonb_array_elements(p_state->'answers') a
    union select a->>'question' from jsonb_array_elements(p_state->'general_answers') a
  )
  select jsonb_typeof(p_needs) = 'array' and jsonb_array_length(p_needs) <= least(3, (p_rules->'thresholds'->>'maxNeeds')::int)
    and not exists (select 1 from jsonb_array_elements(p_needs) n, services
      where jsonb_typeof(n) <> 'object'
        or exists (select 1 from jsonb_object_keys(n) k where k not in ('service','level','urgent','related_to'))
        or not (n->>'service' = any(services.known))
        or n->>'level' not in ('NET','PROBABLE')
        or jsonb_typeof(n->'urgent') <> 'boolean'
        or (n ? 'related_to' and not (n->>'related_to' = any(services.known))))
    and (select count(distinct n->>'service') from jsonb_array_elements(p_needs) n) = jsonb_array_length(p_needs)
    and jsonb_typeof(p_result) = 'object'
    and not exists (select 1 from jsonb_object_keys(p_result) k where k not in ('related','to_verify','other_domains'))
    and jsonb_typeof(p_result->'related') = 'array' and jsonb_array_length(p_result->'related') <= 10
    and not exists (select 1 from jsonb_array_elements(p_result->'related') r, services
      where jsonb_typeof(r) <> 'string' or not (r #>> '{}' = any(services.known)))
    and jsonb_typeof(p_result->'to_verify') = 'array' and jsonb_array_length(p_result->'to_verify') <= 20
    and not exists (select 1 from jsonb_array_elements(p_result->'to_verify') v
      where jsonb_typeof(v) <> 'string' or not exists (select 1 from asked where asked.question = v #>> '{}'))
    and jsonb_typeof(p_result->'other_domains') = 'array' and jsonb_array_length(p_result->'other_domains') <= 7
    and not exists (select 1 from jsonb_array_elements(p_result->'other_domains') d
      where jsonb_typeof(d) <> 'string' or d #>> '{}' not in ('finance','digital','customers','legal_risk','team','operations','quality'))
$$;

create function public.save_prediagnostic_intake_v3(
  p_organization_id uuid,
  p_rules_version integer,
  p_state jsonb,
  p_needs jsonb,
  p_result jsonb,
  p_locale text,
  p_idempotency_key text,
  p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  actor uuid := auth.uid();
  v_rule public.prediagnostic_rule_versions%rowtype;
  v_domain text;
  v_content_hash text;
  existing public.public_diagnostic_intakes%rowtype;
  intake_id uuid;
  response jsonb;
begin
  if actor is null or not private.has_org_role(p_organization_id, array['CLIENT_OWNER','CLIENT_ADMIN','CLIENT_BUYER'], actor) then
    raise exception 'PUBLIC_DIAGNOSTIC_INTAKE_DENIED' using errcode = '42501';
  end if;
  select v.* into v_rule from public.prediagnostic_rule_versions v
    join public.prediagnostic_rule_decisions d on d.rule_version_id = v.id and d.decision = 'APPROVED' and d.effective_at <= statement_timestamp()
    where v.version = p_rules_version;
  if not found then
    raise exception 'PREDIAGNOSTIC_RULES_VERSION_UNKNOWN' using errcode = '22023';
  end if;
  v_domain := p_state->>'domain';
  if p_locale not in ('fr','ar') or p_idempotency_key !~ '^[0-9a-f]{64}$'
     or jsonb_typeof(p_state) <> 'object' or pg_column_size(p_state) > 8192
     or exists (select 1 from jsonb_object_keys(p_state) k where k not in ('domain','sector','size','answers','general_answers','declined_domains','start'))
     or v_domain not in ('general','finance','digital','customers','legal_risk','team','operations','quality')
     or not exists (select 1 from jsonb_array_elements(v_rule.rules->'sectors') s where s->>'code' = p_state->>'sector')
     or not exists (select 1 from jsonb_array_elements(v_rule.rules->'sizes') s where s->>'code' = p_state->>'size')
     or not private.prediagnostic_answers_valid_v1(p_state->'answers', v_rule.rules, v_domain)
     or not private.prediagnostic_answers_valid_v1(coalesce(p_state->'general_answers', '[]'), v_rule.rules, 'general')
     or (v_domain = 'general' and jsonb_array_length(coalesce(p_state->'general_answers', '[]')) > 0)
     or jsonb_array_length(p_state->'answers') + jsonb_array_length(coalesce(p_state->'general_answers', '[]')) = 0
     or jsonb_typeof(coalesce(p_state->'declined_domains', '[]')) <> 'array'
     or exists (select 1 from jsonb_array_elements(coalesce(p_state->'declined_domains', '[]')) d
       where d #>> '{}' not in ('finance','digital','customers','legal_risk','team','operations','quality'))
     or (p_state ? 'start' and (jsonb_typeof(p_state->'start') <> 'string' or p_state->>'start' !~ '^[A-Z][A-Z_]{1,30}$'))
     or not private.prediagnostic_result_valid_v1(p_result, p_needs, v_rule.rules,
       jsonb_build_object('answers', p_state->'answers', 'general_answers', coalesce(p_state->'general_answers', '[]'))) then
    raise exception 'INVALID_PUBLIC_DIAGNOSTIC_INTAKE' using errcode = '22023';
  end if;

  -- Same answers on the same rules version give the same result: replay instead of a duplicate.
  v_content_hash := encode(extensions.digest(convert_to(jsonb_build_object('projection_version','PUBLIC_INTAKE_V3','organization_id',p_organization_id,
    'rules_version',v_rule.version,'rules_hash',v_rule.content_hash,'state',p_state)::text,'UTF8'),'sha256'),'hex');
  perform pg_advisory_xact_lock(hashtextextended('public-diagnostic-intake:'||p_organization_id::text||':'||v_content_hash, 0));
  select * into existing from public.public_diagnostic_intakes intake
    where intake.organization_id = p_organization_id and intake.content_hash = v_content_hash;
  if found then
    return jsonb_build_object('outcome','PUBLIC_DIAGNOSTIC_INTAKE_SAVED','intake_id',existing.id,'status',existing.status,'replayed',true);
  end if;

  insert into public.public_diagnostic_intakes(organization_id, created_by, projection_version, policy_version, locale, answers, priorities, content_hash, rule_version_id, result)
    values (p_organization_id, actor, 'PUBLIC_INTAKE_V3', 'PREDIAGNOSTIC_RULES', p_locale, p_state, p_needs, v_content_hash, v_rule.id, p_result)
    returning id into intake_id;
  response := jsonb_build_object('outcome','PUBLIC_DIAGNOSTIC_INTAKE_SAVED','intake_id',intake_id,'status','INDICATIVE','replayed',false);
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (p_organization_id, actor, 'USER', 'public_diagnostic.intake.saved', 'public_diagnostic_intake', intake_id::text, p_correlation_id,
            jsonb_build_object('projection_version','PUBLIC_INTAKE_V3','rules_version',v_rule.version,'domain',v_domain,'content_hash',v_content_hash), repeat('0',64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (p_organization_id, 'public_diagnostic_intake', intake_id::text, 'PublicDiagnosticIntakeSavedV3', p_correlation_id,
            response || jsonb_build_object('rules_version',v_rule.version,'domain',v_domain,'needs',p_needs), 'public-diagnostic-intake:'||v_content_hash);
  return response;
end$$;

revoke all on function private.prediagnostic_question_options_v1(jsonb, text), private.prediagnostic_rule_services_v1(jsonb),
  private.prediagnostic_answers_valid_v1(jsonb, jsonb, text), private.prediagnostic_result_valid_v1(jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated, service_role;
revoke all on function public.save_prediagnostic_intake_v3(uuid, integer, jsonb, jsonb, jsonb, text, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.save_prediagnostic_intake_v3(uuid, integer, jsonb, jsonb, jsonb, text, text, uuid) to authenticated;

commit;
