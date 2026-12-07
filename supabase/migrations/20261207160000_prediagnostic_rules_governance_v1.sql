-- Prediagnostic rules governance (docs/refonte-sans-catalogue/PLAN_PREDIAGNOSTIC_INTELLIGENT.md, step 6).
-- A library manager proposes a new immutable rules version; a different administrator approves it (with
-- an effective date) or rejects it. The public prediagnostic keeps reading the latest approved, effective
-- version through get_prediagnostic_rules_v1(). Both commands require MFA (aal2), are idempotent, audited
-- and emit their events through the Event Outbox. Weights never change by themselves: every change is a
-- new version.
begin;

create function private.prediagnostic_rules_governor_v1(p_actor uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select p_actor is not null
   and private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','LIBRARY_MANAGER'], p_actor)
   and coalesce(auth.jwt()->>'aal', '') = 'aal2'
$$;

create function public.propose_prediagnostic_rule_version(
  p_rules jsonb,
  p_effective_from timestamptz,
  p_reason text,
  p_idempotency_key text,
  p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  actor uuid := auth.uid();
  v_hash text;
  v_next integer;
  existing public.prediagnostic_rule_versions%rowtype;
  v_id uuid;
  v_unknown text[];
  response jsonb;
begin
  if not private.prediagnostic_rules_governor_v1(actor) then
    raise exception 'PREDIAGNOSTIC_RULES_DENIED' using errcode = '42501';
  end if;
  if p_idempotency_key is null or p_idempotency_key !~ '^[0-9a-f]{64}$'
     or p_reason is null or length(btrim(p_reason)) not between 10 and 1000
     or p_effective_from is null or p_effective_from < statement_timestamp() - interval '5 minutes'
     or p_rules is null or jsonb_typeof(p_rules) <> 'object' or jsonb_typeof(p_rules->'version') <> 'number' then
    raise exception 'INVALID_PREDIAGNOSTIC_RULES_PROPOSAL' using errcode = '22023';
  end if;
  v_hash := encode(extensions.digest(p_rules::text, 'sha256'), 'hex');

  perform pg_advisory_xact_lock(hashtextextended('prediagnostic-rules-governance', 0));
  select * into existing from public.prediagnostic_rule_versions v where v.content_hash = v_hash and v.proposed_by = actor;
  if found then
    return jsonb_build_object('outcome', 'PREDIAGNOSTIC_RULES_PROPOSED', 'rule_version_id', existing.id, 'version', existing.version, 'replayed', true);
  end if;
  if exists (select 1 from public.prediagnostic_rule_versions v
             where not exists (select 1 from public.prediagnostic_rule_decisions d where d.rule_version_id = v.id)) then
    raise exception 'PREDIAGNOSTIC_RULES_PENDING_EXISTS' using errcode = '55000';
  end if;
  select coalesce(max(version), 0) + 1 into v_next from public.prediagnostic_rule_versions;
  if (p_rules->>'version')::numeric <> v_next then
    raise exception 'PREDIAGNOSTIC_RULES_VERSION_CONFLICT' using errcode = 'PT409';
  end if;
  if not private.prediagnostic_rules_shape_ok_v1(p_rules) then
    raise exception 'PREDIAGNOSTIC_RULES_INVALID' using errcode = '22023';
  end if;
  v_unknown := private.prediagnostic_unknown_services_v1(p_rules);
  if cardinality(v_unknown) > 0 then
    raise exception 'PREDIAGNOSTIC_RULES_UNKNOWN_SERVICES' using errcode = '22023', detail = array_to_string(v_unknown[1:20], ',');
  end if;

  insert into public.prediagnostic_rule_versions(version, rules, effective_from, reason, content_hash, proposed_by)
    values (v_next, p_rules, p_effective_from, btrim(p_reason), v_hash, actor)
    returning id into v_id;
  response := jsonb_build_object('outcome', 'PREDIAGNOSTIC_RULES_PROPOSED', 'rule_version_id', v_id, 'version', v_next, 'replayed', false);
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (null, actor, 'USER', 'prediagnostic.rules.proposed', 'prediagnostic_rule_version', v_id::text, p_correlation_id,
            jsonb_build_object('version', v_next, 'content_hash', v_hash, 'effective_from', p_effective_from), repeat('0', 64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (null, 'prediagnostic_rule_version', v_id::text, 'PrediagnosticRulesProposedV1', p_correlation_id,
            response || jsonb_build_object('content_hash', v_hash), 'prediagnostic-rules-proposed:' || v_hash);
  return response;
end$$;

create function public.decide_prediagnostic_rule_version(
  p_rule_version_id uuid,
  p_decision text,
  p_reason text,
  p_effective_at timestamptz,
  p_idempotency_key text,
  p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  actor uuid := auth.uid();
  v_version public.prediagnostic_rule_versions%rowtype;
  existing public.prediagnostic_rule_decisions%rowtype;
  v_effective timestamptz;
  response jsonb;
begin
  if not private.prediagnostic_rules_governor_v1(actor) then
    raise exception 'PREDIAGNOSTIC_RULES_DENIED' using errcode = '42501';
  end if;
  if p_rule_version_id is null or p_decision not in ('APPROVED', 'REJECTED')
     or p_idempotency_key is null or p_idempotency_key !~ '^[0-9a-f]{64}$'
     or p_reason is null or length(btrim(p_reason)) not between 10 and 1000
     or (p_decision = 'REJECTED' and p_effective_at is not null) then
    raise exception 'INVALID_PREDIAGNOSTIC_RULES_DECISION' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('prediagnostic-rules-governance', 0));
  select * into v_version from public.prediagnostic_rule_versions where id = p_rule_version_id;
  if not found then
    raise exception 'PREDIAGNOSTIC_RULES_VERSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  select * into existing from public.prediagnostic_rule_decisions where rule_version_id = p_rule_version_id;
  if found then
    if existing.decided_by = actor and existing.decision = p_decision then
      return jsonb_build_object('outcome', 'PREDIAGNOSTIC_RULES_DECIDED', 'rule_version_id', p_rule_version_id, 'decision', existing.decision,
                                'effective_at', existing.effective_at, 'replayed', true);
    end if;
    raise exception 'PREDIAGNOSTIC_RULES_ALREADY_DECIDED' using errcode = '55000';
  end if;
  -- Four eyes: the proposer never decides on its own version.
  if v_version.proposed_by is null or v_version.proposed_by = actor then
    raise exception 'PREDIAGNOSTIC_SELF_APPROVAL_DENIED' using errcode = '42501';
  end if;
  if p_decision = 'APPROVED' then
    v_effective := greatest(coalesce(p_effective_at, v_version.effective_from), v_version.effective_from, statement_timestamp());
  end if;

  insert into public.prediagnostic_rule_decisions(rule_version_id, decision, effective_at, reason, decided_by)
    values (p_rule_version_id, p_decision, v_effective, btrim(p_reason), actor);
  response := jsonb_build_object('outcome', 'PREDIAGNOSTIC_RULES_DECIDED', 'rule_version_id', p_rule_version_id, 'decision', p_decision,
                                 'effective_at', v_effective, 'replayed', false);
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (null, actor, 'USER', 'prediagnostic.rules.decided', 'prediagnostic_rule_version', p_rule_version_id::text, p_correlation_id,
            jsonb_build_object('version', v_version.version, 'decision', p_decision, 'effective_at', v_effective, 'content_hash', v_version.content_hash), repeat('0', 64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (null, 'prediagnostic_rule_version', p_rule_version_id::text, 'PrediagnosticRulesDecidedV1', p_correlation_id,
            response || jsonb_build_object('version', v_version.version), 'prediagnostic-rules-decided:' || p_rule_version_id::text);
  return response;
end$$;

revoke all on function private.prediagnostic_rules_governor_v1(uuid) from public, anon, authenticated, service_role;
revoke all on function public.propose_prediagnostic_rule_version(jsonb, timestamptz, text, text, uuid) from public, anon, authenticated, service_role;
revoke all on function public.decide_prediagnostic_rule_version(uuid, text, text, timestamptz, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.propose_prediagnostic_rule_version(jsonb, timestamptz, text, text, uuid) to authenticated;
grant execute on function public.decide_prediagnostic_rule_version(uuid, text, text, timestamptz, text, uuid) to authenticated;

commit;
