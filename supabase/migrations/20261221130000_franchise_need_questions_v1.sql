-- Need-evaluation questions prepared by each franchise (docs/refonte-sans-catalogue/PLAN_PREDIAGNOSTIC_INTELLIGENT.md).
-- The common prediagnostic rules stay central (public.prediagnostic_rule_versions). A franchise owner or manager proposes
-- situation questions for their territory: a domain, a question in FR and AR, and two to six situations, each tied to one
-- service of the common catalogue. A Matricia administrator, with MFA and different from the proposer, approves or
-- rejects. Proposals and decisions are immutable rows; every change is a new version. The prediagnostic of a client that
-- the franchise brought into the network reads only the latest approved, non-retired version of each question through
-- get_franchise_need_questions_v1(); other visitors keep the common rules only. Both commands are idempotent, audited
-- and emit their events through the Event Outbox.
begin;

create table public.franchise_need_question_versions(
 id uuid primary key default extensions.gen_random_uuid(),
 franchise_id uuid not null references public.franchises(id) on delete restrict,
 question_key text not null check(question_key ~ '^[a-z0-9]{3,40}$'),
 version integer not null check(version > 0),
 domain_id text not null check(domain_id in ('finance','digital','customers','legal_risk','team','operations','quality')),
 question_fr text not null check(length(btrim(question_fr)) between 10 and 300),
 question_ar text not null check(length(btrim(question_ar)) between 10 and 300),
 options jsonb not null check(jsonb_typeof(options) = 'array' and jsonb_array_length(options) <= 6),
 is_retired boolean not null default false,
 reason text not null check(length(btrim(reason)) between 10 and 1000),
 content_hash text not null check(content_hash ~ '^[0-9a-f]{64}$'),
 idempotency_key text not null check(idempotency_key ~ '^[0-9a-f]{64}$'),
 proposed_by uuid not null references auth.users(id),
 proposed_at timestamptz not null default clock_timestamp(),
 unique(franchise_id, question_key, version),
 unique(franchise_id, idempotency_key),
 check(is_retired or jsonb_array_length(options) between 2 and 6)
);
create index franchise_need_question_versions_franchise_idx on public.franchise_need_question_versions(franchise_id, question_key, version desc);

create table public.franchise_need_question_decisions(
 version_id uuid primary key references public.franchise_need_question_versions(id) on delete restrict,
 decision text not null check(decision in ('APPROVED','REJECTED')),
 reason text not null check(length(btrim(reason)) between 10 and 1000),
 decided_by uuid not null references auth.users(id),
 decided_at timestamptz not null default clock_timestamp()
);

create function private.prevent_franchise_need_question_change() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin raise exception 'IMMUTABLE_FRANCHISE_NEED_QUESTION_RECORD' using errcode='55000'; end$$;
create trigger franchise_need_question_versions_immutable before update or delete on public.franchise_need_question_versions for each row execute function private.prevent_franchise_need_question_change();
create trigger franchise_need_question_decisions_immutable before update or delete on public.franchise_need_question_decisions for each row execute function private.prevent_franchise_need_question_change();

-- A franchise owner or manager with an active mandate. MFA is checked by the command, not by this helper.
create function private.franchise_need_question_author_v1(p_franchise_id uuid, p_actor uuid) returns boolean
language sql stable security definer set search_path=pg_catalog,public,private as $$
 select p_actor is not null
   and private.has_franchise_role(p_franchise_id, array['FRANCHISE_OWNER','FRANCHISE_MANAGER'], p_actor)
$$;

-- Situations: each one has a French text, an Arabic text and the code of a published service of the common catalogue
-- (the libraries the public prediagnostic can designate), so that a need on that service can be shown to the client.
create function private.franchise_need_question_options_ok_v1(p_options jsonb) returns boolean
language sql stable security definer set search_path=pg_catalog,public as $$
 select coalesce(
  jsonb_typeof(p_options) = 'array'
  and not exists(
   select 1 from jsonb_array_elements(p_options) o(value)
   where jsonb_typeof(o.value) <> 'object'
     or length(btrim(coalesce(o.value->>'fr',''))) not between 3 and 200
     or length(btrim(coalesce(o.value->>'ar',''))) not between 3 and 200
     or not exists(select 1 from public.catalog_services s join public.catalog_libraries l on l.id = s.library_id
                   where s.code = o.value->>'service_code' and s.current_published_version_id is not null
                     and l.code in ('IT','COM','ACC','LEGAL','HR','INS','LOG','BTP','QHSE','SALES'))
  )
  and (select count(distinct o.value->>'service_code') from jsonb_array_elements(p_options) o(value)) = jsonb_array_length(p_options),
  false)
$$;

create function public.propose_franchise_need_question_v1(
  p_franchise_id uuid,
  p_question_key text,
  p_domain_id text,
  p_question_fr text,
  p_question_ar text,
  p_options jsonb,
  p_is_retired boolean,
  p_reason text,
  p_idempotency_key text,
  p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  actor uuid := auth.uid();
  v_org uuid;
  v_hash text;
  v_next integer;
  v_id uuid;
  existing public.franchise_need_question_versions%rowtype;
  response jsonb;
begin
  if actor is null or not private.franchise_need_question_author_v1(p_franchise_id, actor) then
    raise exception 'FRANCHISE_NEED_QUESTION_DENIED' using errcode = '42501';
  end if;
  if coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise exception 'FRANCHISE_NEED_QUESTION_MFA_REQUIRED' using errcode = '42501';
  end if;
  if not private.franchise_network_active_scope_v1(p_franchise_id) then
    raise exception 'FRANCHISE_NEED_QUESTION_MANDATE_INACTIVE' using errcode = '42501';
  end if;
  select operator_organization_id into v_org from public.franchises where id = p_franchise_id;
  p_is_retired := coalesce(p_is_retired, false);
  if p_idempotency_key is null or p_idempotency_key !~ '^[0-9a-f]{64}$'
     or p_question_key is null or p_question_key !~ '^[a-z0-9]{3,40}$'
     or p_domain_id is null or p_domain_id not in ('finance','digital','customers','legal_risk','team','operations','quality')
     or length(btrim(coalesce(p_question_fr, ''))) not between 10 and 300
     or length(btrim(coalesce(p_question_ar, ''))) not between 10 and 300
     or length(btrim(coalesce(p_reason, ''))) not between 10 and 1000
     or (not p_is_retired and not (jsonb_typeof(p_options) = 'array' and jsonb_array_length(p_options) between 2 and 6))
     or (not p_is_retired and not private.franchise_need_question_options_ok_v1(p_options)) then
    raise exception 'INVALID_FRANCHISE_NEED_QUESTION' using errcode = '22023';
  end if;
  if p_is_retired then p_options := '[]'::jsonb; end if;

  perform pg_advisory_xact_lock(hashtextextended('franchise-need-question:' || p_franchise_id::text, 0));
  select * into existing from public.franchise_need_question_versions where franchise_id = p_franchise_id and idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('outcome', 'FRANCHISE_NEED_QUESTION_PROPOSED', 'version_id', existing.id, 'version', existing.version, 'replayed', true);
  end if;
  if exists(select 1 from public.franchise_need_question_versions v
            where v.franchise_id = p_franchise_id and v.question_key = p_question_key
              and not exists(select 1 from public.franchise_need_question_decisions d where d.version_id = v.id)) then
    raise exception 'FRANCHISE_NEED_QUESTION_PENDING_EXISTS' using errcode = '55000';
  end if;
  if p_is_retired and not exists(select 1 from public.franchise_need_question_versions v join public.franchise_need_question_decisions d on d.version_id = v.id
                                 where v.franchise_id = p_franchise_id and v.question_key = p_question_key and d.decision = 'APPROVED') then
    raise exception 'FRANCHISE_NEED_QUESTION_NOT_PUBLISHED' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v_next from public.franchise_need_question_versions where franchise_id = p_franchise_id and question_key = p_question_key;
  v_hash := encode(extensions.digest(jsonb_build_object('franchise', p_franchise_id, 'key', p_question_key, 'domain', p_domain_id,
    'fr', btrim(p_question_fr), 'ar', btrim(p_question_ar), 'options', p_options, 'retired', p_is_retired)::text, 'sha256'), 'hex');
  insert into public.franchise_need_question_versions(franchise_id, question_key, version, domain_id, question_fr, question_ar, options, is_retired, reason, content_hash, idempotency_key, proposed_by)
    values (p_franchise_id, p_question_key, v_next, p_domain_id, btrim(p_question_fr), btrim(p_question_ar), p_options, p_is_retired, btrim(p_reason), v_hash, p_idempotency_key, actor)
    returning id into v_id;
  response := jsonb_build_object('outcome', 'FRANCHISE_NEED_QUESTION_PROPOSED', 'version_id', v_id, 'version', v_next, 'replayed', false);
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (v_org, actor, 'USER', 'franchise.need_question.proposed', 'franchise_need_question_version', v_id::text, p_correlation_id,
            jsonb_build_object('franchise_id', p_franchise_id, 'question_key', p_question_key, 'version', v_next, 'domain', p_domain_id, 'retired', p_is_retired, 'content_hash', v_hash), repeat('0', 64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (v_org, 'franchise_need_question_version', v_id::text, 'FranchiseNeedQuestionProposedV1', p_correlation_id,
            response || jsonb_build_object('franchise_id', p_franchise_id, 'question_key', p_question_key), 'franchise-need-question-proposed:' || v_id::text);
  return response;
end$$;

create function public.decide_franchise_need_question_v1(
  p_version_id uuid,
  p_decision text,
  p_reason text,
  p_idempotency_key text,
  p_correlation_id uuid default extensions.gen_random_uuid()
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  actor uuid := auth.uid();
  v_version public.franchise_need_question_versions%rowtype;
  existing public.franchise_need_question_decisions%rowtype;
  v_org uuid;
  response jsonb;
begin
  if not private.prediagnostic_rules_governor_v1(actor) then
    raise exception 'FRANCHISE_NEED_QUESTION_DENIED' using errcode = '42501';
  end if;
  if p_version_id is null or p_decision not in ('APPROVED', 'REJECTED')
     or p_idempotency_key is null or p_idempotency_key !~ '^[0-9a-f]{64}$'
     or length(btrim(coalesce(p_reason, ''))) not between 10 and 1000 then
    raise exception 'INVALID_FRANCHISE_NEED_QUESTION_DECISION' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('franchise-need-question-decision:' || p_version_id::text, 0));
  select * into v_version from public.franchise_need_question_versions where id = p_version_id;
  if not found then raise exception 'FRANCHISE_NEED_QUESTION_NOT_FOUND' using errcode = 'P0002'; end if;
  select * into existing from public.franchise_need_question_decisions where version_id = p_version_id;
  if found then
    if existing.decided_by = actor and existing.decision = p_decision then
      return jsonb_build_object('outcome', 'FRANCHISE_NEED_QUESTION_DECIDED', 'version_id', p_version_id, 'decision', existing.decision, 'replayed', true);
    end if;
    raise exception 'FRANCHISE_NEED_QUESTION_ALREADY_DECIDED' using errcode = '55000';
  end if;
  -- Four eyes: the proposer never decides their own proposal, even when they hold a Matricia role.
  if v_version.proposed_by = actor then
    raise exception 'FRANCHISE_NEED_QUESTION_SELF_APPROVAL_DENIED' using errcode = '42501';
  end if;
  insert into public.franchise_need_question_decisions(version_id, decision, reason, decided_by)
    values (p_version_id, p_decision, btrim(p_reason), actor);
  select operator_organization_id into v_org from public.franchises where id = v_version.franchise_id;
  response := jsonb_build_object('outcome', 'FRANCHISE_NEED_QUESTION_DECIDED', 'version_id', p_version_id, 'decision', p_decision, 'replayed', false);
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (v_org, actor, 'USER', 'franchise.need_question.decided', 'franchise_need_question_version', p_version_id::text, p_correlation_id,
            jsonb_build_object('franchise_id', v_version.franchise_id, 'question_key', v_version.question_key, 'version', v_version.version, 'decision', p_decision, 'content_hash', v_version.content_hash), repeat('0', 64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (v_org, 'franchise_need_question_version', p_version_id::text, 'FranchiseNeedQuestionDecidedV1', p_correlation_id,
            response || jsonb_build_object('franchise_id', v_version.franchise_id, 'question_key', v_version.question_key), 'franchise-need-question-decided:' || p_version_id::text);
  return response;
end$$;

-- Public content read: the latest approved version of each question, unless that version retires the question.
create function public.get_franchise_need_questions_v1(p_franchise_id uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog,public as $$
 select coalesce(jsonb_agg(jsonb_build_object('key', latest.question_key, 'version', latest.version, 'domain', latest.domain_id,
          'fr', latest.question_fr, 'ar', latest.question_ar, 'options', latest.options) order by latest.question_key), '[]'::jsonb)
 from (
  select distinct on (v.question_key) v.*
  from public.franchise_need_question_versions v
  join public.franchise_need_question_decisions d on d.version_id = v.id and d.decision = 'APPROVED'
  where v.franchise_id = p_franchise_id
  order by v.question_key, v.version desc
 ) latest
 where not latest.is_retired
$$;

-- The franchise that brought the caller's client organization into the network, if any (optionally for one organization).
create function public.my_prediagnostic_franchise_v1(p_organization_id uuid default null) returns uuid
language sql stable security definer set search_path=pg_catalog,public as $$
 select r.source_franchise_id
 from public.franchise_network_referrals r
 join public.organization_memberships m on m.organization_id = r.target_organization_id and m.user_id = auth.uid()
 where auth.uid() is not null and r.prospect_type = 'CLIENT' and (p_organization_id is null or r.target_organization_id = p_organization_id)
 order by r.created_at limit 1
$$;

-- Published services of the common catalogue, for the author's situation picker (library, code and names only).
create function public.list_franchise_need_question_services_v1(p_franchise_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
begin
 if auth.uid() is null or not private.franchise_need_question_author_v1(p_franchise_id, auth.uid()) then
  raise exception 'FRANCHISE_NEED_QUESTION_DENIED' using errcode = '42501';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('library', l.code, 'code', s.code, 'name_fr', v.name_fr, 'name_ar', v.name_ar) order by l.code, v.name_fr)
   from public.catalog_services s
   join public.catalog_libraries l on l.id = s.library_id and l.code in ('IT','COM','ACC','LEGAL','HR','INS','LOG','BTP','QHSE','SALES')
   join public.catalog_service_versions v on v.id = s.current_published_version_id), '[]'::jsonb);
end$$;

alter table public.franchise_need_question_versions enable row level security;
alter table public.franchise_need_question_decisions enable row level security;
revoke all on public.franchise_need_question_versions, public.franchise_need_question_decisions from public, anon, authenticated, service_role;
grant select on public.franchise_need_question_versions, public.franchise_need_question_decisions to authenticated;
create policy franchise_need_question_versions_read on public.franchise_need_question_versions for select to authenticated
  using(private.franchise_need_question_author_v1(franchise_id, auth.uid()) or private.prediagnostic_rules_read_access(auth.uid()));
create policy franchise_need_question_decisions_read on public.franchise_need_question_decisions for select to authenticated
  using(exists(select 1 from public.franchise_need_question_versions v where v.id = version_id));

revoke all on function private.prevent_franchise_need_question_change(), private.franchise_need_question_author_v1(uuid, uuid),
  private.franchise_need_question_options_ok_v1(jsonb),
  public.propose_franchise_need_question_v1(uuid, text, text, text, text, jsonb, boolean, text, text, uuid),
  public.decide_franchise_need_question_v1(uuid, text, text, text, uuid),
  public.get_franchise_need_questions_v1(uuid), public.my_prediagnostic_franchise_v1(uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.franchise_need_question_author_v1(uuid, uuid) to authenticated;
grant execute on function public.propose_franchise_need_question_v1(uuid, text, text, text, text, jsonb, boolean, text, text, uuid) to authenticated;
grant execute on function public.decide_franchise_need_question_v1(uuid, text, text, text, uuid) to authenticated;
grant execute on function public.get_franchise_need_questions_v1(uuid) to anon, authenticated;
grant execute on function public.my_prediagnostic_franchise_v1(uuid) to authenticated;

revoke all on function public.list_franchise_need_question_services_v1(uuid) from public, anon, authenticated, service_role;
grant execute on function public.list_franchise_need_question_services_v1(uuid) to authenticated;

-- The prediagnostic of a client that a franchise brought into the network adds that franchise's approved questions to the
-- common rules, asked first. One database function builds the merged document, so what the web serves and what the save command
-- validates are the same rules. Each situation points to one service with a moderate weight (+2).
-- Identifiers follow the public prediagnostic format: a question is F + five letters derived from the franchise and the
-- question key, then -S1; a situation is a letter from a to f.
create function private.prediagnostic_rules_with_franchise_v1(p_rules jsonb, p_franchise_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public as $$
declare
 v_result jsonb := p_rules;
 q jsonb;
 v_index integer;
 v_question jsonb;
 v_orders jsonb;
begin
 if p_franchise_id is null or p_rules is null then return p_rules; end if;
 for q in select value from jsonb_array_elements(public.get_franchise_need_questions_v1(p_franchise_id)) loop
  select d.ordinality - 1 into v_index from jsonb_array_elements(v_result->'domains') with ordinality d(value, ordinality) where d.value->>'id' = q->>'domain';
  continue when v_index is null;
  v_question := jsonb_build_object('id', 'F' || translate(substr(md5(p_franchise_id::text || '/' || (q->>'key')), 1, 5), '0123456789abcdef', 'ABCDEFGHIJKLMNOP') || '-S1', 'kind', 'S', 'fr', q->>'fr', 'ar', q->>'ar',
   'options', (select jsonb_agg(jsonb_build_object('id', chr(96 + o.ordinality::integer), 'fr', o.value->>'fr', 'ar', o.value->>'ar',
      'effects', jsonb_build_array(jsonb_build_object('service', o.value->>'service_code', 'delta', 2)),
      'exclude', '[]'::jsonb, 'urgent', false, 'closesCategory', false) order by o.ordinality)
     from jsonb_array_elements(q->'options') with ordinality o(value, ordinality)));
  v_result := jsonb_set(v_result, array['domains', v_index::text, 'questions'], (v_result->'domains'->v_index->'questions') || jsonb_build_array(v_question));
  -- Territory questions come first in every question order of the domain, so that a client of the franchise is always asked them.
  select coalesce(jsonb_object_agg(e.key, jsonb_build_array(v_question->'id') || e.value), '{}'::jsonb) into v_orders
    from jsonb_each(coalesce(v_result->'domains'->v_index->'orders', '{}'::jsonb)) e;
  v_result := jsonb_set(v_result, array['domains', v_index::text, 'orders'], v_orders);
 end loop;
 return v_result;
end$$;

create function private.prediagnostic_franchise_of_organization_v1(p_organization_id uuid) returns uuid
language sql stable security definer set search_path=pg_catalog,public as $$
 select r.source_franchise_id from public.franchise_network_referrals r
 where r.target_organization_id = p_organization_id and r.prospect_type = 'CLIENT' order by r.created_at limit 1
$$;

-- Same envelope as get_prediagnostic_rules_v1(), with the franchise's approved questions added. Public content only.
create function public.get_prediagnostic_rules_for_franchise_v1(p_franchise_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare base jsonb := public.get_prediagnostic_rules_v1();
begin
 if base is null then return null; end if;
 return jsonb_set(base, '{rules}', private.prediagnostic_rules_with_franchise_v1(base->'rules', p_franchise_id));
end$$;

-- The save command now validates the answers against the common rules plus the questions of the franchise that brought the
-- organization (derived in the database from the network referral, never from the request).
create or replace function public.save_prediagnostic_intake_v3(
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
  v_rules jsonb;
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
  v_rules := private.prediagnostic_rules_with_franchise_v1(v_rule.rules, private.prediagnostic_franchise_of_organization_v1(p_organization_id));
  v_domain := p_state->>'domain';
  if p_locale not in ('fr','ar') or p_idempotency_key !~ '^[0-9a-f]{64}$'
     or jsonb_typeof(p_state) <> 'object' or pg_column_size(p_state) > 8192
     or exists (select 1 from jsonb_object_keys(p_state) k where k not in ('domain','sector','size','answers','general_answers','declined_domains','start'))
     or v_domain not in ('general','finance','digital','customers','legal_risk','team','operations','quality')
     or not exists (select 1 from jsonb_array_elements(v_rules->'sectors') s where s->>'code' = p_state->>'sector')
     or not exists (select 1 from jsonb_array_elements(v_rules->'sizes') s where s->>'code' = p_state->>'size')
     or not private.prediagnostic_answers_valid_v1(p_state->'answers', v_rules, v_domain)
     or not private.prediagnostic_answers_valid_v1(coalesce(p_state->'general_answers', '[]'), v_rules, 'general')
     or (v_domain = 'general' and jsonb_array_length(coalesce(p_state->'general_answers', '[]')) > 0)
     or jsonb_array_length(p_state->'answers') + jsonb_array_length(coalesce(p_state->'general_answers', '[]')) = 0
     or jsonb_typeof(coalesce(p_state->'declined_domains', '[]')) <> 'array'
     or exists (select 1 from jsonb_array_elements(coalesce(p_state->'declined_domains', '[]')) d
       where d #>> '{}' not in ('finance','digital','customers','legal_risk','team','operations','quality'))
     or (p_state ? 'start' and (jsonb_typeof(p_state->'start') <> 'string' or p_state->>'start' !~ '^[A-Z][A-Z_]{1,30}$'))
     or not private.prediagnostic_result_valid_v1(p_result, p_needs, v_rules,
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

revoke all on function private.prediagnostic_rules_with_franchise_v1(jsonb, uuid), private.prediagnostic_franchise_of_organization_v1(uuid),
  public.get_prediagnostic_rules_for_franchise_v1(uuid) from public, anon, authenticated, service_role;
grant execute on function public.get_prediagnostic_rules_for_franchise_v1(uuid) to anon, authenticated;

commit;
