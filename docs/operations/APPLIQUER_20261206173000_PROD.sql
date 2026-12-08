-- Migrations 20261206173000 et 20261206180000 (catalogue) : à exécuter en entier dans Supabase SQL Editor (production).
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
begin;

-- Catalogue: a service's review now covers all of its subcategory links.
--
-- Before: submit_franchise_catalog_service and the catalogue decision only moved the
-- PRIMARY link with the service (DRAFT -> IN_REVIEW -> APPROVED). SECONDARY links had
-- no review path, so a release containing one could never pass
-- private.validate_catalog_release_tree (INCOMPLETE_CATALOG_RELEASE): every seeded
-- library (ACC, BTP, COM, HR, INS, IT, LEGAL, LOG, QHSE, SALES) stayed in DRAFT.
-- After: the same four-eyes change request (submit by one actor, decision by another,
-- AR translation confirmation) carries every non-archived current link of the service.
-- Repair: SECONDARY link versions left in DRAFT while their service version had already
-- been approved through a reviewed change request follow that approved decision, with
-- one SYSTEM audit event per repaired link.

CREATE OR REPLACE FUNCTION public.submit_franchise_catalog_service(p_service_id uuid, p_version_id uuid, p_expected_identity_row_version integer, p_expected_version_row_version integer, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions', 'private'
AS $function$
declare
  v_actor uuid := auth.uid();
  v_identity public.catalog_services%rowtype;
  v_version public.catalog_service_versions%rowtype;
  v_org uuid;
  v_hash text;
  v_command uuid;
  v_replay jsonb;
  v_request uuid;
  v_response jsonb;
begin
  if p_service_id is null or p_version_id is null
     or p_expected_identity_row_version is null or p_expected_identity_row_version < 1
     or p_expected_version_row_version is null or p_expected_version_row_version < 1
  then
    raise exception 'INVALID_CATALOG_CHANGE' using errcode = '22023';
  end if;
  if v_actor is null then
    raise exception 'CATALOG_SCOPE_DENIED' using errcode = '42501';
  end if;
  select * into v_identity from public.catalog_services where id = p_service_id;
  if not found or not private.has_library_permission(v_identity.library_id, 'CATALOG_SUBMIT', v_actor) then
    raise exception 'CATALOG_SCOPE_DENIED' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('catalog-object:SERVICE:' || p_service_id::text, 0));
  select * into v_identity from public.catalog_services where id = p_service_id for update;
  select * into v_version from public.catalog_service_versions where id = p_version_id and service_id = p_service_id for update;
  if not found then
    raise exception 'CATALOG_VERSION_NOT_FOUND' using errcode = 'P0002';
  end if;
  perform private.assert_catalog_permission_locked(v_identity.library_id, 'CATALOG_SUBMIT', v_actor);
  if v_version.sensitive and auth.jwt()->>'aal' is distinct from 'aal2' then
    raise exception 'CATALOG_SENSITIVE_MFA_REQUIRED' using errcode = '42501';
  end if;
  v_hash := private.canonical_request_hash(jsonb_build_object(
    'operation', 'catalog.service.submit.v1',
    'service_id', p_service_id,
    'version_id', p_version_id,
    'expected_identity', p_expected_identity_row_version,
    'expected_version', p_expected_version_row_version
  ));
  select b.command_id, b.response_body into v_command, v_replay
    from private.begin_catalog_command(v_actor, 'catalog.service.submit', p_idempotency_key, v_hash) b;
  if v_replay is not null then
    return v_replay;
  end if;
  if v_identity.row_version is distinct from p_expected_identity_row_version
     or v_version.row_version is distinct from p_expected_version_row_version
  then
    raise exception 'STALE_CATALOG_VERSION' using errcode = 'PT409';
  end if;
  if p_version_id is distinct from coalesce(v_identity.current_draft_version_id, v_identity.current_published_version_id) then
    raise exception 'CATALOG_VERSION_NOT_CURRENT' using errcode = '55000';
  end if;
  if v_version.status is distinct from 'DRAFT' or not(v_identity.status='DRAFT'or(v_identity.status='PUBLISHED'and v_identity.current_published_version_id is distinct from p_version_id and exists(select 1 from public.catalog_service_versions published where published.id=v_identity.current_published_version_id and published.service_id=p_service_id and published.status='PUBLISHED')))then
    raise exception 'INVALID_CATALOG_VERSION_STATE' using errcode = '55000';
  end if;
  insert into public.catalog_change_requests(library_id, target_type, target_id, target_version_id, sensitive, requested_by)
  values (v_identity.library_id, 'SERVICE', p_service_id, p_version_id, v_version.sensitive, v_actor)
  returning id into v_request;
  update public.catalog_service_versions set status = 'IN_REVIEW', row_version = row_version + 1 where id = p_version_id;
  update public.catalog_services set status=case when current_published_version_id is not null then 'PUBLISHED'else 'IN_REVIEW'end,row_version=row_version+1 where id=p_service_id;
  update public.catalog_service_subcategory_link_versions lv
     set status = 'IN_REVIEW', row_version = lv.row_version + 1
    from public.catalog_service_subcategory_links l
   where l.service_id = p_service_id
     and l.status not in ('RETIRED', 'ARCHIVED')
     and lv.link_id = l.id
     and lv.id = l.current_version_id
     and lv.status = 'DRAFT';
  update public.catalog_service_subcategory_links
     set status = 'IN_REVIEW', row_version = row_version + 1
   where service_id = p_service_id and status = 'DRAFT';
  select steward_organization_id into v_org from public.catalog_libraries where id = v_identity.library_id;
  v_response := jsonb_build_object(
    'outcome', 'CATALOG_CHANGE_SUBMITTED',
    'change_request_id', v_request,
    'object_type', 'SERVICE',
    'object_id', p_service_id,
    'version_id', p_version_id,
    'identity_row_version', p_expected_identity_row_version + 1,
    'version_row_version', p_expected_version_row_version + 1,
    'sensitive', v_version.sensitive,
    'command_id', v_command
  );
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, previous_hash, event_hash)
  values (
    v_org, v_actor, 'USER', 'catalog.change.submitted', 'catalog_change_request', v_request::text, p_correlation_id,
    jsonb_build_object('object_type', 'SERVICE', 'object_id', p_service_id, 'version_id', p_version_id, 'sensitive', v_version.sensitive, 'command_id', v_command),
    v_version.content_hash, repeat('0', 64)
  );
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key, causation_id)
  values (
    v_org, 'catalog_change_request', v_request::text, 'CatalogChangeSubmittedV1', p_correlation_id,
    jsonb_build_object('change_request_id', v_request, 'object_type', 'SERVICE', 'object_id', p_service_id, 'version_id', p_version_id, 'sensitive', v_version.sensitive),
    p_idempotency_key, v_command
  );
  perform private.finish_catalog_command(v_actor, 'catalog.service.submit', p_idempotency_key, v_response);
  return v_response;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.decide_catalog_change_before_questionnaire_bundle(p_change_request_id uuid, p_decision text, p_reason text, p_expected_row_version integer, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions', 'private'
AS $function$
declare
  v_actor uuid := auth.uid();
  v_change public.catalog_change_requests%rowtype;
  v_org uuid;
  v_hash text;
  v_command uuid;
  v_replay jsonb;
  v_status text;
  v_before_hash text;
  v_after_hash text;
  v_response jsonb;
begin
  if p_change_request_id is null or p_decision is null or p_decision not in ('APPROVE', 'REJECT')
     or p_expected_row_version is null or p_expected_row_version < 1
     or length(btrim(coalesce(p_reason, ''))) not between 3 and 1000
  then
    raise exception 'INVALID_CATALOG_DECISION' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('catalog-change:' || p_change_request_id::text, 0));
  select * into v_change from public.catalog_change_requests where id = p_change_request_id for update;
  if not found then
    raise exception 'CATALOG_CHANGE_NOT_FOUND' using errcode = 'P0002';
  end if;
  begin
    perform private.assert_catalog_central_aal2_locked(v_actor);
  exception
    when insufficient_privilege then
      raise exception 'CATALOG_APPROVAL_DENIED' using errcode = '42501';
  end;
  perform private.assert_catalog_permission_locked(v_change.library_id, 'CATALOG_APPROVE', v_actor);
  if v_change.requested_by = v_actor then
    raise exception 'CATALOG_SELF_APPROVAL_DENIED' using errcode = '42501';
  end if;
  v_hash := private.canonical_request_hash(jsonb_build_object(
    'operation', 'catalog.change.decide.v2',
    'change_request_id', p_change_request_id,
    'decision', p_decision,
    'reason', btrim(p_reason),
    'expected', p_expected_row_version
  ));
  select b.command_id, b.response_body into v_command, v_replay
    from private.begin_catalog_command(v_actor, 'catalog.change.decide', p_idempotency_key, v_hash) b;
  if v_replay is not null then
    return v_replay;
  end if;
  if v_change.status is distinct from 'IN_REVIEW' or v_change.row_version is distinct from p_expected_row_version then
    raise exception 'STALE_CATALOG_VERSION' using errcode = 'PT409';
  end if;
  perform private.assert_catalog_permission_locked(v_change.library_id, 'CATALOG_APPROVE', v_actor);
  v_status := case when p_decision = 'APPROVE' then 'APPROVED' else 'DRAFT' end;
  if v_change.target_type = 'LIBRARY' then
    select pv.content_hash into v_before_hash from public.catalog_libraries i left join public.catalog_library_versions pv on pv.id = i.current_published_version_id where i.id = v_change.target_id;
    perform 1 from public.catalog_library_versions where id = v_change.target_version_id and library_id = v_change.library_id and status = 'IN_REVIEW' for update;
    update public.catalog_library_versions set status = v_status, row_version = row_version + 1 where id = v_change.target_version_id and library_id = v_change.library_id and status = 'IN_REVIEW' returning content_hash into v_after_hash;
    update public.catalog_libraries set status = v_status, row_version = row_version + 1, updated_at = clock_timestamp() where id = v_change.target_id;
  elsif v_change.target_type = 'CATEGORY' then
    select pv.content_hash into v_before_hash from public.catalog_categories i left join public.catalog_category_versions pv on pv.id = i.current_published_version_id where i.id = v_change.target_id;
    perform 1 from public.catalog_category_versions where id = v_change.target_version_id and category_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' for update;
    update public.catalog_category_versions set status = v_status, row_version = row_version + 1 where id = v_change.target_version_id and category_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' returning content_hash into v_after_hash;
    update public.catalog_categories set status = v_status, row_version = row_version + 1 where id = v_change.target_id;
  elsif v_change.target_type = 'SUBCATEGORY' then
    select pv.content_hash into v_before_hash from public.catalog_subcategories i left join public.catalog_subcategory_versions pv on pv.id = i.current_published_version_id where i.id = v_change.target_id;
    perform 1 from public.catalog_subcategory_versions where id = v_change.target_version_id and subcategory_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' for update;
    update public.catalog_subcategory_versions set status = v_status, row_version = row_version + 1 where id = v_change.target_version_id and subcategory_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' returning content_hash into v_after_hash;
    update public.catalog_subcategories set status = v_status, row_version = row_version + 1 where id = v_change.target_id;
  elsif v_change.target_type = 'SERVICE' then
    select pv.content_hash into v_before_hash from public.catalog_services i left join public.catalog_service_versions pv on pv.id = i.current_published_version_id where i.id = v_change.target_id;
    perform 1 from public.catalog_service_versions where id = v_change.target_version_id and service_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' for update;
    update public.catalog_service_versions set status = v_status, row_version = row_version + 1 where id = v_change.target_version_id and service_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' returning content_hash into v_after_hash;
    update public.catalog_services set status=case when current_published_version_id is not null then 'PUBLISHED'else v_status end,row_version=row_version+1 where id=v_change.target_id;
    update public.catalog_service_subcategory_link_versions lv
       set status = v_status, row_version = lv.row_version + 1
      from public.catalog_service_subcategory_links l
     where l.service_id = v_change.target_id
       and l.status not in ('RETIRED', 'ARCHIVED')
       and lv.link_id = l.id
       and lv.id = l.current_version_id
       and lv.status = 'IN_REVIEW';
    update public.catalog_service_subcategory_links
       set status = v_status, row_version = row_version + 1
     where service_id = v_change.target_id and status = 'IN_REVIEW';
  elsif v_change.target_type = 'QUESTIONNAIRE' then
    select pv.snapshot_hash into v_before_hash from public.questionnaires i left join public.questionnaire_versions pv on pv.id = i.current_published_version_id where i.id = v_change.target_id;
    perform 1 from public.questionnaire_versions where id = v_change.target_version_id and questionnaire_id = v_change.target_id and library_id = v_change.library_id and status = 'CENTRAL_REVIEW' for update;
    update public.questionnaire_versions
       set status = case when p_decision = 'APPROVE' then 'APPROVED' else 'DRAFT' end, row_version = row_version + 1
     where id = v_change.target_version_id and questionnaire_id = v_change.target_id and library_id = v_change.library_id and status = 'CENTRAL_REVIEW'
     returning snapshot_hash into v_after_hash;
    update public.questionnaires set row_version = row_version + 1 where id = v_change.target_id;
    v_status := case when p_decision = 'APPROVE' then 'APPROVED' else 'DRAFT' end;
  elsif v_change.target_type = 'RULE' then
    select pv.compiled_hash into v_before_hash from public.question_rules i left join public.question_rule_versions pv on pv.id = i.current_published_version_id where i.id = v_change.target_id;
    perform 1 from public.question_rule_versions where id = v_change.target_version_id and rule_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' for update;
    update public.question_rule_versions
       set status = v_status, row_version = row_version + 1
     where id = v_change.target_version_id and rule_id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW'
     returning compiled_hash into v_after_hash;
    update public.question_rules set row_version = row_version + 1 where id = v_change.target_id;
  elsif v_change.target_type = 'RELEASE' then
    select r.snapshot_hash into v_before_hash from public.catalog_libraries l left join public.catalog_releases r on r.id = l.current_release_id where l.id = v_change.library_id;
    perform 1 from public.catalog_releases where id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' for update;
    if p_decision = 'APPROVE' then
      update public.catalog_releases set status = 'APPROVED', approved_by = v_actor, approved_at = clock_timestamp(), row_version = row_version + 1 where id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' returning snapshot_hash into v_after_hash;
    else
      update public.catalog_releases set status = 'DRAFT', approved_by = null, approved_at = null, row_version = row_version + 1 where id = v_change.target_id and library_id = v_change.library_id and status = 'IN_REVIEW' returning snapshot_hash into v_after_hash;
    end if;
  else
    raise exception 'UNSUPPORTED_CATALOG_CHANGE_TARGET' using errcode = '0A000';
  end if;
  if v_after_hash is null then
    raise exception 'INVALID_CATALOG_VERSION_STATE' using errcode = '55000';
  end if;
  update public.catalog_change_requests
    set status = case when p_decision = 'APPROVE' then 'APPROVED' else 'REJECTED' end,
        reviewed_by = v_actor,
        reviewed_at = clock_timestamp(),
        review_comment = btrim(p_reason),
        row_version = row_version + 1
  where id = p_change_request_id;
  select steward_organization_id into v_org from public.catalog_libraries where id = v_change.library_id;
  insert into public.catalog_approvals(change_request_id, library_id, decision, before_hash, after_hash, comment, decided_by, correlation_id)
  values (p_change_request_id, v_change.library_id, case when p_decision = 'APPROVE' then 'APPROVED' else 'REJECTED' end, v_before_hash, v_after_hash, btrim(p_reason), v_actor, p_correlation_id);
  v_response := jsonb_build_object(
    'outcome', case when p_decision = 'APPROVE' then 'CATALOG_CHANGE_APPROVED' else 'CATALOG_CHANGE_REJECTED' end,
    'change_request_id', p_change_request_id,
    'object_type', v_change.target_type,
    'object_id', v_change.target_id,
    'version_id', v_change.target_version_id,
    'change_row_version', p_expected_row_version + 1,
    'target_status', v_status,
    'command_id', v_command
  );
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, previous_hash, event_hash)
  values (
    v_org, v_actor, 'USER', case when p_decision = 'APPROVE' then 'catalog.change.approved' else 'catalog.change.rejected' end,
    'catalog_change_request', p_change_request_id::text, p_correlation_id,
    jsonb_build_object('object_type', v_change.target_type, 'object_id', v_change.target_id, 'version_id', v_change.target_version_id, 'reason', btrim(p_reason), 'command_id', v_command),
    null, repeat('0', 64)
  );
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key, causation_id)
  values (
    v_org, 'catalog_change_request', p_change_request_id::text,
    case when p_decision = 'APPROVE' then 'CatalogChangeApprovedV1' else 'CatalogChangeRejectedV1' end,
    p_correlation_id,
    jsonb_build_object('change_request_id', p_change_request_id, 'object_type', v_change.target_type, 'object_id', v_change.target_id, 'version_id', v_change.target_version_id),
    p_idempotency_key, v_command
  );
  perform private.finish_catalog_command(v_actor, 'catalog.change.decide', p_idempotency_key, v_response);
  return v_response;
end;
$function$
;


do $repair$
declare
  r record;
begin
  for r in
    select lv.id as version_id, l.id as link_id, l.library_id, cr.id as change_request_id, lib.steward_organization_id
      from public.catalog_service_subcategory_links l
      join public.catalog_service_subcategory_link_versions lv on lv.id = l.current_version_id and lv.link_id = l.id
      join public.catalog_libraries lib on lib.id = l.library_id
      join lateral (
        select v.id from public.catalog_service_versions v
         where v.service_id = l.service_id and v.status in ('APPROVED', 'PUBLISHED')
         order by v.version desc limit 1
      ) sv on true
      join lateral (
        select c.id from public.catalog_change_requests c
         where c.target_type = 'SERVICE' and c.target_id = l.service_id and c.target_version_id = sv.id and c.status = 'APPROVED'
         order by c.requested_at desc limit 1
      ) cr on true
     where l.link_type = 'SECONDARY' and l.status not in ('RETIRED', 'ARCHIVED') and lv.status = 'DRAFT'
       and not exists (select 1 from public.catalog_service_versions d where d.service_id = l.service_id and d.status in ('DRAFT', 'IN_REVIEW'))
  loop
    update public.catalog_service_subcategory_link_versions set status = 'APPROVED', row_version = row_version + 1 where id = r.version_id and status = 'DRAFT';
    update public.catalog_service_subcategory_links set status = 'APPROVED', row_version = row_version + 1 where id = r.link_id and status = 'DRAFT';
    insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (r.steward_organization_id, null, 'SYSTEM', 'catalog.link.secondary_review_repaired', 'catalog_service_subcategory_link_version', r.version_id::text, extensions.gen_random_uuid(),
            jsonb_build_object('link_id', r.link_id, 'library_id', r.library_id, 'service_change_request_id', r.change_request_id, 'migration', '20261206173000_catalog_secondary_link_review_v1'),
            encode(extensions.digest('catalog.link.secondary_review_repaired:' || r.version_id::text || ':' || r.change_request_id::text, 'sha256'), 'hex'));
  end loop;
end
$repair$;

insert into supabase_migrations.schema_migrations(version, name) values ('20261206173000', 'catalog_secondary_link_review_v1') on conflict do nothing;

-- Catalogue question metadata repair (Gold Master baseline).
-- 1. commit_catalog_import stored the TABLE/REPEATER structured schema from the
--    payload's validation_schema: the import now sends a separate structured_schema.
-- 2. Imported DRAFT questions whose metadata the questionnaire review refuses
--    (QUESTIONNAIRE_QUESTION_METADATA_INVALID) are repaired from the versioned template
--    definitions in scripts/catalog-import/question-template-metadata.json:
--    snake_case validation keys become camelCase, TABLE questions get their
--    columns, choice questions without options get their template options.
--    Only DRAFT versions change; published history stays immutable.

CREATE OR REPLACE FUNCTION public.commit_catalog_import(p_batch_id uuid, p_expected_row_version integer, p_idempotency_key text, p_correlation_id uuid DEFAULT extensions.gen_random_uuid())
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'extensions', 'private'
AS $function$
declare v_actor uuid:=private.assert_catalog_baseline_actor();v_batch public.catalog_import_batches%rowtype;v_hash text;v_existing public.catalog_command_keys%rowtype;
 v_row record;v_child record;v_payload jsonb;v_library_id uuid;v_id uuid;v_version_id uuid;v_parent_id uuid;v_service_id uuid;v_subcategory_id uuid;
 v_release_id uuid;v_questionnaire_id uuid;v_questionnaire_version_id uuid;v_question_id uuid;v_question_version_id uuid;v_section_id uuid;v_rule_id uuid;v_rule_version_id uuid;
 v_code text;v_qcode text;v_section text;v_phase text;v_sort integer;v_snapshot text;v_response jsonb;v_command uuid;v_existing_hash text;
begin
 if p_batch_id is null or p_expected_row_version is null or p_expected_row_version<1 or coalesce(length(p_idempotency_key),0) not between 8 and 200 or p_correlation_id is null then raise exception 'INVALID_CATALOG_IMPORT_COMMIT' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('catalog-import:'||p_batch_id::text,0));select * into v_batch from public.catalog_import_batches where id=p_batch_id for update;
 if not found or v_batch.created_by<>v_actor then raise exception 'CATALOG_IMPORT_NOT_FOUND' using errcode='P0002';end if;
 v_hash:=private.canonical_request_hash(jsonb_build_object('operation','catalog.import.commit.v1','batch_id',p_batch_id,'expected',p_expected_row_version));
 select * into v_existing from public.catalog_command_keys where actor_user_id=v_actor and operation_scope='catalog.import.commit' and key=p_idempotency_key;
 if found then if v_existing.request_hash<>v_hash then raise exception 'IDEMPOTENCY_PAYLOAD_MISMATCH' using errcode='22000';end if;return v_existing.response_body;end if;
 if v_batch.row_version<>p_expected_row_version then raise exception 'STALE_CATALOG_IMPORT' using errcode='PT409';end if;
 if v_batch.status<>'READY' or exists(select 1 from public.catalog_import_errors where batch_id=p_batch_id) then raise exception 'CATALOG_IMPORT_NOT_READY' using errcode='55000';end if;
 select * into v_row from public.catalog_import_rows where batch_id=p_batch_id and entity_type='LIBRARY';
 if not found then raise exception 'CATALOG_BASELINE_LIBRARY_MISSING' using errcode='22000';end if;
 v_payload:=v_row.payload;v_code:=v_payload->>'code';
 v_library_id:=private.catalog_baseline_uuid('catalog-library',v_code);v_version_id:=private.catalog_baseline_uuid('catalog-library-version',v_code||':1');
 perform pg_advisory_xact_lock(hashtextextended('catalog-import-materialize-library:'||v_code,0));
 if exists(select 1 from public.catalog_libraries where code=v_code or id=v_library_id) then raise exception 'CATALOG_BASELINE_TARGET_ALREADY_EXISTS' using errcode='22000';end if;
 update public.catalog_import_batches set status='IMPORTING',row_version=row_version+1 where id=p_batch_id;
 insert into public.catalog_libraries(id,code,slug,status,steward_organization_id,created_by)
 values(v_library_id,v_code,private.catalog_baseline_slug(v_code),'DRAFT',v_batch.steward_organization_id,v_actor);
 insert into public.catalog_library_versions(id,library_id,version,status,name_fr,name_ar,description_fr,description_ar,icon_key,sort_order,change_reason,content_hash,sensitive,created_by,code,slug)
 values(v_version_id,v_library_id,1,'DRAFT',v_payload->>'name_fr',v_payload->>'name_fr',v_payload->>'description_fr',v_payload->>'description_fr','library-'||private.catalog_baseline_slug(v_code),(v_payload->>'order')::integer,'Import baseline Gold Master',v_row.row_hash,false,v_actor,v_code,private.catalog_baseline_slug(v_code));
 select content_hash into v_existing_hash from public.catalog_library_versions where id=v_version_id and library_id=v_library_id;if v_existing_hash is distinct from v_row.row_hash then raise exception 'CATALOG_BASELINE_VERSION_CONFLICT' using errcode='22000';end if;
 update public.catalog_libraries set current_draft_version_id=v_version_id where id=v_library_id and current_draft_version_id is null;

 for v_row in select * from public.catalog_import_rows where batch_id=p_batch_id and entity_type='CATEGORY' order by (payload->>'order')::integer,business_key loop
  v_payload:=v_row.payload;v_code:=v_row.business_key;v_id:=private.catalog_baseline_uuid('catalog-category',v_code);v_version_id:=private.catalog_baseline_uuid('catalog-category-version',v_code||':1');
  if exists(select 1 from public.catalog_categories where library_id=v_library_id and code=v_code and id<>v_id) then raise exception 'CATALOG_BASELINE_IDENTITY_CONFLICT' using errcode='23505';end if;
  insert into public.catalog_categories(id,library_id,code,slug,status,created_by) values(v_id,v_library_id,v_code,private.catalog_baseline_slug(v_code),'DRAFT',v_actor);
  insert into public.catalog_category_versions(id,category_id,library_id,version,status,name_fr,name_ar,description_fr,description_ar,sort_order,change_reason,content_hash,created_by,code,slug)
  values(v_version_id,v_id,v_library_id,1,'DRAFT',v_payload->>'name_fr',v_payload->>'name_fr',v_payload->>'description_fr',v_payload->>'description_fr',(v_payload->>'order')::integer,'Import baseline Gold Master',v_row.row_hash,v_actor,v_code,private.catalog_baseline_slug(v_code));
  select content_hash into v_existing_hash from public.catalog_category_versions where id=v_version_id and category_id=v_id;if v_existing_hash is distinct from v_row.row_hash then raise exception 'CATALOG_BASELINE_VERSION_CONFLICT' using errcode='22000';end if;
  update public.catalog_categories set current_draft_version_id=v_version_id where id=v_id and current_draft_version_id is null;
 end loop;

 for v_row in select * from public.catalog_import_rows where batch_id=p_batch_id and entity_type='SUBCATEGORY' order by (payload->>'order')::integer,business_key loop
  v_payload:=v_row.payload;v_code:=v_row.business_key;v_id:=private.catalog_baseline_uuid('catalog-subcategory',v_code);v_version_id:=private.catalog_baseline_uuid('catalog-subcategory-version',v_code||':1');v_parent_id:=private.catalog_baseline_uuid('catalog-category',v_payload->>'macro_category_code');
  if exists(select 1 from public.catalog_subcategories where library_id=v_library_id and code=v_code and id<>v_id) then raise exception 'CATALOG_BASELINE_IDENTITY_CONFLICT' using errcode='23505';end if;
  insert into public.catalog_subcategories(id,library_id,category_id,code,slug,status,created_by) values(v_id,v_library_id,v_parent_id,v_code,private.catalog_baseline_slug(v_code),'DRAFT',v_actor);
  insert into public.catalog_subcategory_versions(id,subcategory_id,library_id,version,status,name_fr,name_ar,description_fr,description_ar,sort_order,change_reason,content_hash,created_by,category_id,code,slug)
  values(v_version_id,v_id,v_library_id,1,'DRAFT',v_payload->>'name_fr',v_payload->>'name_fr',v_payload->>'description_fr',v_payload->>'description_fr',(v_payload->>'order')::integer,'Import baseline Gold Master',v_row.row_hash,v_actor,v_parent_id,v_code,private.catalog_baseline_slug(v_code));
  select content_hash into v_existing_hash from public.catalog_subcategory_versions where id=v_version_id and subcategory_id=v_id;if v_existing_hash is distinct from v_row.row_hash then raise exception 'CATALOG_BASELINE_VERSION_CONFLICT' using errcode='22000';end if;
  update public.catalog_subcategories set current_draft_version_id=v_version_id where id=v_id and current_draft_version_id is null;
 end loop;

 for v_row in select * from public.catalog_import_rows where batch_id=p_batch_id and entity_type='SERVICE' order by (payload->>'order')::integer,business_key loop
  v_payload:=v_row.payload;v_code:=v_row.business_key;v_id:=private.catalog_baseline_uuid('catalog-service',v_code);v_version_id:=private.catalog_baseline_uuid('catalog-service-version',v_code||':1');v_parent_id:=private.catalog_baseline_uuid('catalog-subcategory',v_payload->>'subcategory_code');
  if exists(select 1 from public.catalog_services where code=v_code and id<>v_id) then raise exception 'CATALOG_BASELINE_IDENTITY_CONFLICT' using errcode='23505';end if;
  insert into public.catalog_services(id,library_id,primary_subcategory_id,code,slug,status,created_by) values(v_id,v_library_id,v_parent_id,v_code,private.catalog_baseline_slug(v_code),'DRAFT',v_actor);
  insert into public.catalog_service_versions(id,service_id,library_id,version,status,name_fr,name_ar,short_description_fr,short_description_ar,long_description_fr,long_description_ar,service_type,unit_label_fr,unit_label_ar,credit_eligible,volume_eligible,recurring_eligible,sort_order,fulfillment_config,change_reason,content_hash,sensitive,created_by,primary_subcategory_id,code,slug)
  values(v_version_id,v_id,v_library_id,1,'DRAFT',v_payload->>'name_fr',v_payload->>'name_fr',v_payload->>'description_fr',v_payload->>'description_fr',v_payload->>'description_fr',v_payload->>'description_fr',v_payload->>'service_type',v_payload->>'unit_label_fr',v_payload->>'unit_label_fr',coalesce((v_payload->>'credit_eligible')::boolean,false),coalesce((v_payload->>'volume_eligible')::boolean,false),coalesce((v_payload->>'recurring_eligible')::boolean,false),(v_payload->>'order')::integer,jsonb_build_object('standard_deliverables_fr',v_payload->>'standard_deliverables_fr','standard_proof_fr',v_payload->>'standard_proof_fr'),'Import baseline Gold Master',v_row.row_hash,jsonb_array_length(coalesce(v_payload->'central_approval_flags','[]'::jsonb))>0,v_actor,v_parent_id,v_code,private.catalog_baseline_slug(v_code));
  select content_hash into v_existing_hash from public.catalog_service_versions where id=v_version_id and service_id=v_id;if v_existing_hash is distinct from v_row.row_hash then raise exception 'CATALOG_BASELINE_VERSION_CONFLICT' using errcode='22000';end if;
  update public.catalog_services set current_draft_version_id=v_version_id where id=v_id and current_draft_version_id is null;
 end loop;

 for v_row in select * from public.catalog_import_rows where batch_id=p_batch_id and entity_type='SERVICE_SUBCATEGORY_LINK' order by business_key loop
  v_payload:=v_row.payload;v_service_id:=private.catalog_baseline_uuid('catalog-service',v_payload->>'service_code');v_subcategory_id:=private.catalog_baseline_uuid('catalog-subcategory',v_payload->>'subcategory_code');
  v_id:=private.catalog_baseline_uuid('catalog-link',(v_payload->>'service_code')||':'||(v_payload->>'subcategory_code'));v_version_id:=private.catalog_baseline_uuid('catalog-link-version',(v_payload->>'service_code')||':'||(v_payload->>'subcategory_code')||':1');
  insert into public.catalog_service_subcategory_links(id,service_id,subcategory_id,library_id,link_type,status,created_by) values(v_id,v_service_id,v_subcategory_id,v_library_id,v_payload->>'link_type','DRAFT',v_actor);
  insert into public.catalog_service_subcategory_link_versions(id,link_id,library_id,version,status,change_reason,content_hash,created_by,service_id,subcategory_id,link_type)
  values(v_version_id,v_id,v_library_id,1,'DRAFT','Import baseline Gold Master',v_row.row_hash,v_actor,v_service_id,v_subcategory_id,v_payload->>'link_type');
  select content_hash into v_existing_hash from public.catalog_service_subcategory_link_versions where id=v_version_id and link_id=v_id;if v_existing_hash is distinct from v_row.row_hash then raise exception 'CATALOG_BASELINE_VERSION_CONFLICT' using errcode='22000';end if;
  update public.catalog_service_subcategory_links set current_version_id=v_version_id where id=v_id and current_version_id is null;
 end loop;

 v_release_id:=private.catalog_baseline_uuid('catalog-release',v_batch.baseline_key);
 insert into public.catalog_releases(id,library_id,release_key,status,source_bundle_hash,requires_central_approval,created_by)
 values(v_release_id,v_library_id,upper(replace(v_batch.baseline_key,':','_')),'DRAFT',v_batch.bundle_hash,true,v_actor);
 if not exists(select 1 from public.catalog_releases where id=v_release_id and library_id=v_library_id and release_key=upper(replace(v_batch.baseline_key,':','_')) and source_bundle_hash=v_batch.bundle_hash and status='DRAFT' and snapshot_hash is null and based_on_release_id is null and rollback_target_release_id is null and requires_central_approval and created_by=v_actor and approved_by is null and published_by is null and audience='{"kind":"PUBLIC"}'::jsonb and effective_until is null and lease_token is null and last_lease_token is null and lease_worker_id is null and leased_until is null and next_attempt_at is null and terminal_at is null and publish_attempts=0 and last_error_code is null and approved_at is null and published_at is null and retired_at is null and row_version=1) then raise exception 'CATALOG_BASELINE_RELEASE_CONFLICT' using errcode='22000';end if;
 v_sort:=0;
 for v_row in select * from public.catalog_import_rows where batch_id=p_batch_id and entity_type<>'QUESTION' order by case entity_type when 'LIBRARY'then 1 when 'CATEGORY'then 2 when 'SUBCATEGORY'then 3 when 'SERVICE'then 4 else 5 end,(payload->>'order')::integer nulls last,business_key loop
  v_sort:=v_sort+1;v_payload:=v_row.payload;
  if v_row.entity_type='LIBRARY' then v_id:=v_library_id;v_version_id:=private.catalog_baseline_uuid('catalog-library-version',v_row.business_key||':1');
  elsif v_row.entity_type='CATEGORY' then v_id:=private.catalog_baseline_uuid('catalog-category',v_row.business_key);v_version_id:=private.catalog_baseline_uuid('catalog-category-version',v_row.business_key||':1');
  elsif v_row.entity_type='SUBCATEGORY' then v_id:=private.catalog_baseline_uuid('catalog-subcategory',v_row.business_key);v_version_id:=private.catalog_baseline_uuid('catalog-subcategory-version',v_row.business_key||':1');
  elsif v_row.entity_type='SERVICE' then v_id:=private.catalog_baseline_uuid('catalog-service',v_row.business_key);v_version_id:=private.catalog_baseline_uuid('catalog-service-version',v_row.business_key||':1');
  else v_id:=private.catalog_baseline_uuid('catalog-link',(v_payload->>'service_code')||':'||(v_payload->>'subcategory_code'));v_version_id:=private.catalog_baseline_uuid('catalog-link-version',(v_payload->>'service_code')||':'||(v_payload->>'subcategory_code')||':1');end if;
  insert into public.catalog_release_items(release_id,library_id,object_type,object_id,version_id,content_hash,sort_order) values(v_release_id,v_library_id,v_row.entity_type,v_id,v_version_id,v_row.row_hash,v_sort);
 end loop;

 for v_row in select distinct payload->>'phase' phase,case when payload->>'phase'='RFQ' then payload->>'service_code' else null end service_code from public.catalog_import_rows where batch_id=p_batch_id and entity_type='QUESTION' order by phase,service_code nulls first loop
  v_phase:=v_row.phase;v_qcode:=case when v_phase='RFQ' then 'RFQ_'||v_row.service_code when v_phase='DIAGNOSTIC' then 'DIAGNOSTIC_'||v_batch.library_code else 'PROVIDER_'||v_batch.library_code end;
  v_questionnaire_id:=private.catalog_baseline_uuid('questionnaire',v_batch.library_code||':'||v_qcode);v_questionnaire_version_id:=private.catalog_baseline_uuid('questionnaire-version',v_batch.library_code||':'||v_qcode||':1');
  select encode(digest(convert_to(coalesce(jsonb_agg(q.row_hash order by (q.payload->>'order')::integer,q.business_key)::text,'[]'),'UTF8'),'sha256'),'hex') into v_snapshot from public.catalog_import_rows q where q.batch_id=p_batch_id and q.entity_type='QUESTION' and q.payload->>'phase'=v_phase and (v_phase<>'RFQ' or q.payload->>'service_code'=v_row.service_code);
  insert into public.questionnaires(id,library_id,code,status,created_by) values(v_questionnaire_id,v_library_id,v_qcode,'DRAFT',v_actor);
  insert into public.questionnaire_versions(id,questionnaire_id,library_id,catalog_release_id,version,status,title_fr,title_ar,description_fr,description_ar,audience,engine_version,policy_version,snapshot_hash,change_reason,created_by)
  values(v_questionnaire_version_id,v_questionnaire_id,v_library_id,v_release_id,1,'DRAFT',replace(v_qcode,'_',' '),replace(v_qcode,'_',' '),'Questionnaire baseline Gold Master','Questionnaire baseline Gold Master',case when v_phase='PROVIDER_QUALIFICATION'then 'PROVIDER' else 'CLIENT'end,'1.0.0','1.0.0',v_snapshot,'Import baseline Gold Master',v_actor);
  select snapshot_hash into v_existing_hash from public.questionnaire_versions where id=v_questionnaire_version_id and questionnaire_id=v_questionnaire_id;if v_existing_hash is distinct from v_snapshot then raise exception 'CATALOG_BASELINE_QUESTIONNAIRE_CONFLICT' using errcode='22000';end if;
  update public.questionnaires set current_draft_version_id=v_questionnaire_version_id where id=v_questionnaire_id and current_draft_version_id is null;
  v_sort:=0;
  for v_child in select payload->>'section' section,min((payload->>'order')::integer) first_order from public.catalog_import_rows where batch_id=p_batch_id and entity_type='QUESTION' and payload->>'phase'=v_phase and (v_phase<>'RFQ' or payload->>'service_code'=v_row.service_code) group by payload->>'section' order by first_order,section loop
   v_sort:=v_sort+1;v_section:=v_child.section;v_section_id:=private.catalog_baseline_uuid('questionnaire-section',v_questionnaire_version_id::text||':'||v_section);
   insert into public.questionnaire_sections(id,questionnaire_version_id,section_key,label_fr,label_ar,sort_order,content_hash)
   values(v_section_id,v_questionnaire_version_id,'SECTION_'||upper(substr(encode(digest(convert_to(v_section,'UTF8'),'sha256'),'hex'),1,16)),v_section,v_section,v_sort,encode(digest(convert_to(to_jsonb(v_section)::text,'UTF8'),'sha256'),'hex'));
  end loop;
  for v_child in select * from public.catalog_import_rows where batch_id=p_batch_id and entity_type='QUESTION' and payload->>'phase'=v_phase and (v_phase<>'RFQ' or payload->>'service_code'=v_row.service_code) order by (payload->>'order')::integer,business_key loop
   v_payload:=v_child.payload;v_question_id:=private.catalog_baseline_uuid('question',v_child.business_key);v_question_version_id:=private.catalog_baseline_uuid('question-version',v_child.business_key||':1');v_section_id:=private.catalog_baseline_uuid('questionnaire-section',v_questionnaire_version_id::text||':'||(v_payload->>'section'));
   insert into public.question_bank_questions(id,library_id,question_key,scope,status,created_by) values(v_question_id,v_library_id,v_child.business_key,case when v_phase='RFQ'then 'SERVICE'else 'LIBRARY'end,'DRAFT',v_actor);
   insert into public.question_versions(id,question_id,library_id,version,status,label_fr,label_ar,help_fr,help_ar,answer_type,data_key,required_by_default,required_for_quote,options,validation_schema,structured_schema,visibility_rule,sensitivity,nullable,weight,maximum_score,template_key,content_hash,change_reason,created_by,source_phase,source_service_id,source_import_batch_id,source_file,source_line_number,source_row_hash)
   values(v_question_version_id,v_question_id,v_library_id,1,'DRAFT',v_payload->>'label_fr',v_payload->>'label_fr',nullif(v_payload->>'help_fr',''),nullif(v_payload->>'help_fr',''),v_payload->>'answer_type',v_payload->>'data_key',(v_payload->>'required')::boolean,(v_payload->>'required_for_quote')::boolean,v_payload->'options',v_payload->'validation_schema',case when v_payload->>'answer_type'in('TABLE','REPEATER')then v_payload->'structured_schema'else null end,case when v_payload->'condition'='{}'::jsonb then null else v_payload->'condition'end,v_payload->>'sensitivity',false,(v_payload->>'weight')::numeric,(v_payload->>'max_score')::numeric,nullif(v_payload->>'template_key',''),v_child.row_hash,'Import baseline Gold Master',v_actor,v_phase,case when v_phase='RFQ'then private.catalog_baseline_uuid('catalog-service',v_payload->>'service_code')else null end,p_batch_id,v_child.source_file,v_child.line_number,v_child.row_hash);
   select content_hash into v_existing_hash from public.question_versions where id=v_question_version_id and question_id=v_question_id;if v_existing_hash is distinct from v_child.row_hash then raise exception 'CATALOG_BASELINE_QUESTION_CONFLICT' using errcode='22000';end if;
   update public.question_bank_questions set current_draft_version_id=v_question_version_id where id=v_question_id and current_draft_version_id is null;
   insert into public.questionnaire_version_questions(questionnaire_version_id,library_id,section_id,question_version_id,sort_order,required_override) values(v_questionnaire_version_id,v_library_id,v_section_id,v_question_version_id,(v_payload->>'order')::integer,null);
  end loop;
 end loop;

 if not exists(select 1 from public.catalog_import_rows r join public.catalog_libraries i on i.id=private.catalog_baseline_uuid('catalog-library',r.business_key) join public.catalog_library_versions v on v.id=private.catalog_baseline_uuid('catalog-library-version',r.business_key||':1') and v.library_id=i.id where r.batch_id=p_batch_id and r.entity_type='LIBRARY' and i.id=v_library_id and i.code=r.business_key and i.slug=private.catalog_baseline_slug(r.business_key) and i.status='DRAFT' and i.steward_organization_id=v_batch.steward_organization_id and i.current_draft_version_id=v.id and v.version=1 and v.status='DRAFT' and v.code=r.business_key and v.slug=private.catalog_baseline_slug(r.business_key) and v.name_fr=r.payload->>'name_fr' and v.name_ar=r.payload->>'name_fr' and v.description_fr=r.payload->>'description_fr' and v.description_ar=r.payload->>'description_fr' and v.icon_key='library-'||private.catalog_baseline_slug(r.business_key) and v.sort_order=(r.payload->>'order')::integer and not v.sensitive and v.content_hash=r.row_hash and v.translation_review_status='PENDING') then
  raise exception 'CATALOG_BASELINE_LIBRARY_MISMATCH' using errcode='22000';
 end if;
 if exists(select 1 from public.catalog_import_rows r left join public.catalog_categories i on i.id=private.catalog_baseline_uuid('catalog-category',r.business_key) left join public.catalog_category_versions v on v.id=private.catalog_baseline_uuid('catalog-category-version',r.business_key||':1') where r.batch_id=p_batch_id and r.entity_type='CATEGORY' and (i.id is null or i.library_id is distinct from v_library_id or i.code is distinct from r.business_key or i.slug is distinct from private.catalog_baseline_slug(r.business_key) or i.status is distinct from 'DRAFT' or i.current_draft_version_id is distinct from v.id or v.category_id is distinct from i.id or v.library_id is distinct from v_library_id or v.version is distinct from 1 or v.status is distinct from 'DRAFT' or v.code is distinct from r.business_key or v.slug is distinct from private.catalog_baseline_slug(r.business_key) or v.name_fr is distinct from r.payload->>'name_fr' or v.name_ar is distinct from r.payload->>'name_fr' or v.description_fr is distinct from r.payload->>'description_fr' or v.description_ar is distinct from r.payload->>'description_fr' or v.icon_key is not null or v.visibility_rules is distinct from '{}'::jsonb or v.sensitive or v.sort_order is distinct from (r.payload->>'order')::integer or v.content_hash is distinct from r.row_hash or v.translation_review_status is distinct from 'PENDING')) then raise exception 'CATALOG_BASELINE_CATEGORY_MISMATCH' using errcode='22000';end if;
 if exists(select 1 from public.catalog_import_rows r left join public.catalog_subcategories i on i.id=private.catalog_baseline_uuid('catalog-subcategory',r.business_key) left join public.catalog_subcategory_versions v on v.id=private.catalog_baseline_uuid('catalog-subcategory-version',r.business_key||':1') where r.batch_id=p_batch_id and r.entity_type='SUBCATEGORY' and (i.id is null or i.library_id is distinct from v_library_id or i.category_id is distinct from private.catalog_baseline_uuid('catalog-category',r.payload->>'macro_category_code') or i.code is distinct from r.business_key or i.slug is distinct from private.catalog_baseline_slug(r.business_key) or i.status is distinct from 'DRAFT' or i.current_draft_version_id is distinct from v.id or v.subcategory_id is distinct from i.id or v.library_id is distinct from v_library_id or v.category_id is distinct from i.category_id or v.version is distinct from 1 or v.status is distinct from 'DRAFT' or v.code is distinct from r.business_key or v.slug is distinct from private.catalog_baseline_slug(r.business_key) or v.name_fr is distinct from r.payload->>'name_fr' or v.name_ar is distinct from r.payload->>'name_fr' or v.description_fr is distinct from r.payload->>'description_fr' or v.description_ar is distinct from r.payload->>'description_fr' or v.icon_key is not null or v.visibility_rules is distinct from '{}'::jsonb or v.sensitive or v.sort_order is distinct from (r.payload->>'order')::integer or v.content_hash is distinct from r.row_hash or v.translation_review_status is distinct from 'PENDING')) then raise exception 'CATALOG_BASELINE_SUBCATEGORY_MISMATCH' using errcode='22000';end if;
 if exists(select 1 from public.catalog_import_rows r left join public.catalog_services i on i.id=private.catalog_baseline_uuid('catalog-service',r.business_key) left join public.catalog_service_versions v on v.id=private.catalog_baseline_uuid('catalog-service-version',r.business_key||':1') where r.batch_id=p_batch_id and r.entity_type='SERVICE' and (i.id is null or i.library_id is distinct from v_library_id or i.primary_subcategory_id is distinct from private.catalog_baseline_uuid('catalog-subcategory',r.payload->>'subcategory_code') or i.code is distinct from r.business_key or i.slug is distinct from private.catalog_baseline_slug(r.business_key) or i.status is distinct from 'DRAFT' or i.current_draft_version_id is distinct from v.id or v.service_id is distinct from i.id or v.library_id is distinct from v_library_id or v.primary_subcategory_id is distinct from i.primary_subcategory_id or v.version is distinct from 1 or v.status is distinct from 'DRAFT' or v.code is distinct from r.business_key or v.slug is distinct from private.catalog_baseline_slug(r.business_key) or v.name_fr is distinct from r.payload->>'name_fr' or v.name_ar is distinct from r.payload->>'name_fr' or v.short_description_fr is distinct from r.payload->>'description_fr' or v.short_description_ar is distinct from r.payload->>'description_fr' or v.long_description_fr is distinct from r.payload->>'description_fr' or v.long_description_ar is distinct from r.payload->>'description_fr' or v.service_type is distinct from r.payload->>'service_type' or v.unit_label_fr is distinct from r.payload->>'unit_label_fr' or v.unit_label_ar is distinct from r.payload->>'unit_label_fr' or v.credit_eligible is distinct from (r.payload->>'credit_eligible')::boolean or v.volume_eligible is distinct from (r.payload->>'volume_eligible')::boolean or v.recurring_eligible is distinct from (r.payload->>'recurring_eligible')::boolean or v.fulfillment_config is distinct from jsonb_build_object('standard_deliverables_fr',r.payload->>'standard_deliverables_fr','standard_proof_fr',r.payload->>'standard_proof_fr') or v.sensitive is distinct from (jsonb_array_length(r.payload->'central_approval_flags')>0) or v.sort_order is distinct from (r.payload->>'order')::integer or v.content_hash is distinct from r.row_hash or v.translation_review_status is distinct from 'PENDING')) then raise exception 'CATALOG_BASELINE_SERVICE_MISMATCH' using errcode='22000';end if;
 if exists(select 1 from public.catalog_import_rows r left join public.catalog_service_subcategory_links i on i.id=private.catalog_baseline_uuid('catalog-link',(r.payload->>'service_code')||':'||(r.payload->>'subcategory_code')) left join public.catalog_service_subcategory_link_versions v on v.id=private.catalog_baseline_uuid('catalog-link-version',(r.payload->>'service_code')||':'||(r.payload->>'subcategory_code')||':1') where r.batch_id=p_batch_id and r.entity_type='SERVICE_SUBCATEGORY_LINK' and (i.id is null or i.library_id is distinct from v_library_id or i.service_id is distinct from private.catalog_baseline_uuid('catalog-service',r.payload->>'service_code') or i.subcategory_id is distinct from private.catalog_baseline_uuid('catalog-subcategory',r.payload->>'subcategory_code') or i.link_type is distinct from r.payload->>'link_type' or i.status is distinct from 'DRAFT' or i.current_version_id is distinct from v.id or v.link_id is distinct from i.id or v.library_id is distinct from v_library_id or v.service_id is distinct from i.service_id or v.subcategory_id is distinct from i.subcategory_id or v.link_type is distinct from i.link_type or v.version is distinct from 1 or v.status is distinct from 'DRAFT' or v.content_hash is distinct from r.row_hash)) then raise exception 'CATALOG_BASELINE_LINK_MISMATCH' using errcode='22000';end if;
 if exists(with expected as(select r.*,row_number()over(order by case entity_type when 'LIBRARY'then 1 when 'CATEGORY'then 2 when 'SUBCATEGORY'then 3 when 'SERVICE'then 4 else 5 end,(payload->>'order')::integer nulls last,business_key)::integer expected_sort from public.catalog_import_rows r where batch_id=p_batch_id and entity_type<>'QUESTION') select 1 from expected r full join (select * from public.catalog_release_items where release_id=v_release_id) i on i.object_type=r.entity_type and i.object_id=case r.entity_type when 'LIBRARY'then private.catalog_baseline_uuid('catalog-library',r.business_key) when 'CATEGORY'then private.catalog_baseline_uuid('catalog-category',r.business_key) when 'SUBCATEGORY'then private.catalog_baseline_uuid('catalog-subcategory',r.business_key) when 'SERVICE'then private.catalog_baseline_uuid('catalog-service',r.business_key) else private.catalog_baseline_uuid('catalog-link',(r.payload->>'service_code')||':'||(r.payload->>'subcategory_code')) end where r.id is null or i.release_id is null or i.library_id is distinct from v_library_id or i.version_id is distinct from case r.entity_type when 'LIBRARY'then private.catalog_baseline_uuid('catalog-library-version',r.business_key||':1') when 'CATEGORY'then private.catalog_baseline_uuid('catalog-category-version',r.business_key||':1') when 'SUBCATEGORY'then private.catalog_baseline_uuid('catalog-subcategory-version',r.business_key||':1') when 'SERVICE'then private.catalog_baseline_uuid('catalog-service-version',r.business_key||':1') else private.catalog_baseline_uuid('catalog-link-version',(r.payload->>'service_code')||':'||(r.payload->>'subcategory_code')||':1') end or i.content_hash is distinct from r.row_hash or i.sort_order is distinct from r.expected_sort) then raise exception 'CATALOG_BASELINE_RELEASE_ITEMS_MISMATCH' using errcode='22000';end if;
 if exists(select 1 from public.catalog_import_rows r left join public.question_bank_questions q on q.id=private.catalog_baseline_uuid('question',r.business_key) left join public.question_versions v on v.id=private.catalog_baseline_uuid('question-version',r.business_key||':1') where r.batch_id=p_batch_id and r.entity_type='QUESTION' and (q.id is null or q.library_id is distinct from v_library_id or q.question_key is distinct from r.business_key or q.scope is distinct from case when r.payload->>'phase'='RFQ'then 'SERVICE'else 'LIBRARY'end or q.source_question_id is not null or q.status is distinct from 'DRAFT' or q.current_draft_version_id is distinct from v.id or q.current_published_version_id is not null or q.created_by is distinct from v_actor or q.archived_at is not null or q.row_version<>1 or v.question_id is distinct from q.id or v.library_id is distinct from v_library_id or v.version is distinct from 1 or v.status is distinct from 'DRAFT' or v.translation_review_status is distinct from 'PENDING' or v.translation_reviewer_user_id is not null or v.translation_reviewed_at is not null or v.translation_review_proof_hash is not null or v.translation_review_version<>0 or v.label_fr is distinct from r.payload->>'label_fr' or v.label_ar is distinct from r.payload->>'label_fr' or v.help_fr is distinct from nullif(r.payload->>'help_fr','') or v.help_ar is distinct from nullif(r.payload->>'help_fr','') or v.why_we_ask_fr is not null or v.why_we_ask_ar is not null or v.answer_type is distinct from r.payload->>'answer_type' or v.data_key is distinct from r.payload->>'data_key' or v.required_by_default is distinct from (r.payload->>'required')::boolean or v.required_for_quote is distinct from (r.payload->>'required_for_quote')::boolean or v.required_for_publication or v.options is distinct from r.payload->'options' or v.validation_schema is distinct from r.payload->'validation_schema' or v.structured_schema is distinct from case when r.payload->>'answer_type'in('TABLE','REPEATER')then r.payload->'structured_schema'else null end or v.visibility_rule is not null or v.default_value is not null or v.prefill_source is not null or v.sensitivity is distinct from r.payload->>'sensitivity' or v.nullable or v.weight is distinct from (r.payload->>'weight')::numeric or v.maximum_score is distinct from (r.payload->>'max_score')::numeric or v.template_key is distinct from nullif(r.payload->>'template_key','') or v.validity_interval is not null or v.content_hash is distinct from r.row_hash or v.change_reason<>'Import baseline Gold Master' or v.created_by is distinct from v_actor or v.published_at is not null or v.superseded_at is not null or v.row_version<>1 or v.source_phase is distinct from r.payload->>'phase' or v.source_service_id is distinct from case when r.payload->>'phase'='RFQ'then private.catalog_baseline_uuid('catalog-service',r.payload->>'service_code')else null end or v.source_import_batch_id is distinct from p_batch_id or v.source_file is distinct from r.source_file or v.source_line_number is distinct from r.line_number or v.source_row_hash is distinct from r.row_hash)) then raise exception 'CATALOG_BASELINE_QUESTION_MISMATCH' using errcode='22000';end if;
 if exists(with base as(select q.payload->>'phase' phase,case when q.payload->>'phase'='RFQ'then q.payload->>'service_code'else null end service_code,q.payload,q.business_key,q.row_hash from public.catalog_import_rows q where q.batch_id=p_batch_id and q.entity_type='QUESTION'),expected as(select phase,service_code,case when phase='RFQ'then 'RFQ_'||service_code when phase='DIAGNOSTIC'then 'DIAGNOSTIC_'||v_batch.library_code else 'PROVIDER_'||v_batch.library_code end qcode,encode(digest(convert_to(jsonb_agg(row_hash order by (payload->>'order')::integer,business_key)::text,'UTF8'),'sha256'),'hex') snapshot from base group by phase,service_code),resolved as(select e.*,private.catalog_baseline_uuid('questionnaire',v_batch.library_code||':'||e.qcode) qid,private.catalog_baseline_uuid('questionnaire-version',v_batch.library_code||':'||e.qcode||':1') qvid from expected e) select 1 from resolved e left join public.questionnaires q on q.id=e.qid left join public.questionnaire_versions v on v.id=e.qvid where q.id is null or q.library_id is distinct from v_library_id or q.code is distinct from e.qcode or q.status is distinct from 'DRAFT' or q.current_draft_version_id is distinct from e.qvid or q.current_published_version_id is not null or q.created_by is distinct from v_actor or q.archived_at is not null or q.row_version<>1 or v.questionnaire_id is distinct from e.qid or v.library_id is distinct from v_library_id or v.catalog_release_id is distinct from v_release_id or v.version is distinct from 1 or v.status is distinct from 'DRAFT' or v.title_fr is distinct from replace(e.qcode,'_',' ') or v.title_ar is distinct from replace(e.qcode,'_',' ') or v.description_fr<>'Questionnaire baseline Gold Master' or v.description_ar<>'Questionnaire baseline Gold Master' or v.audience is distinct from case when e.phase='PROVIDER_QUALIFICATION'then 'PROVIDER'else 'CLIENT'end or v.engine_version<>'1.0.0' or v.policy_version<>'1.0.0' or v.snapshot_hash is distinct from e.snapshot or v.sensitive or v.translation_review_status is distinct from 'PENDING' or v.translation_reviewer_user_id is not null or v.translation_reviewed_at is not null or v.translation_review_proof_hash is not null or v.translation_review_version<>0 or v.change_reason<>'Import baseline Gold Master' or v.created_by is distinct from v_actor or v.published_at is not null or v.superseded_at is not null or v.row_version<>1) then raise exception 'CATALOG_BASELINE_QUESTIONNAIRE_PAYLOAD_MISMATCH' using errcode='22000';end if;
 if exists(with grouped as(select payload->>'phase' phase,case when payload->>'phase'='RFQ'then payload->>'service_code'else null end service_code,payload->>'section' section,min((payload->>'order')::integer) first_order from public.catalog_import_rows where batch_id=p_batch_id and entity_type='QUESTION' group by payload->>'phase',case when payload->>'phase'='RFQ'then payload->>'service_code'else null end,payload->>'section'),expected as(select g.*,case when phase='RFQ'then 'RFQ_'||service_code when phase='DIAGNOSTIC'then 'DIAGNOSTIC_'||v_batch.library_code else 'PROVIDER_'||v_batch.library_code end qcode,row_number()over(partition by phase,service_code order by first_order,section)::integer sort_order from grouped g),resolved as(select e.*,private.catalog_baseline_uuid('questionnaire-version',v_batch.library_code||':'||qcode||':1') qvid from expected e) select 1 from resolved e left join public.questionnaire_sections s on s.id=private.catalog_baseline_uuid('questionnaire-section',e.qvid::text||':'||e.section) where s.id is null or s.questionnaire_version_id is distinct from e.qvid or s.label_fr is distinct from e.section or s.label_ar is distinct from e.section or s.sort_order is distinct from e.sort_order or s.content_hash is distinct from encode(digest(convert_to(to_jsonb(e.section)::text,'UTF8'),'sha256'),'hex')) then raise exception 'CATALOG_BASELINE_SECTION_MISMATCH' using errcode='22000';end if;
 if exists(select 1 from public.catalog_import_rows r left join public.questionnaire_version_questions x on x.questionnaire_version_id=private.catalog_baseline_uuid('questionnaire-version',v_batch.library_code||':'||(case when r.payload->>'phase'='RFQ'then 'RFQ_'||(r.payload->>'service_code') when r.payload->>'phase'='DIAGNOSTIC'then 'DIAGNOSTIC_'||v_batch.library_code else 'PROVIDER_'||v_batch.library_code end)||':1') and x.question_version_id=private.catalog_baseline_uuid('question-version',r.business_key||':1') where r.batch_id=p_batch_id and r.entity_type='QUESTION' and (x.questionnaire_version_id is null or x.library_id is distinct from v_library_id or x.section_id is distinct from private.catalog_baseline_uuid('questionnaire-section',x.questionnaire_version_id::text||':'||(r.payload->>'section')) or x.sort_order is distinct from (r.payload->>'order')::integer or x.required_override is not null)) then raise exception 'CATALOG_BASELINE_QUESTION_LINK_MISMATCH' using errcode='22000';end if;
 if (select count(*) from public.questionnaire_version_questions x join public.questionnaire_versions v on v.id=x.questionnaire_version_id where v.catalog_release_id=v_release_id) is distinct from (v_batch.expected_counts->>'total_questions')::bigint or exists(select 1 from public.questionnaire_versions v where v.catalog_release_id=v_release_id and (v.library_id is distinct from v_library_id or v.status is distinct from 'DRAFT' or v.translation_review_status is distinct from 'PENDING')) then raise exception 'CATALOG_BASELINE_QUESTIONNAIRE_MISMATCH' using errcode='22000';end if;

 update public.catalog_import_rows set validation_status='IMPORTED' where batch_id=p_batch_id;
 v_command:=extensions.gen_random_uuid();
 update public.catalog_import_batches set status='IMPORTED',library_id=v_library_id,candidate_release_id=v_release_id,imported_at=clock_timestamp(),
  import_report=coalesce(import_report,'{}'::jsonb)||jsonb_build_object('candidate_release_id',v_release_id,'translation_status','PENDING','published',false),row_version=row_version+2 where id=p_batch_id returning * into v_batch;
 v_response:=jsonb_build_object('outcome','CATALOG_IMPORT_COMMITTED','batch_id',p_batch_id,'library_id',v_library_id,'candidate_release_id',v_release_id,'status','IMPORTED','translation_status','PENDING','published',false,'actual_counts',v_batch.actual_counts,'row_version',v_batch.row_version,'command_id',v_command);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,previous_hash,event_hash) values(v_batch.steward_organization_id,v_actor,'USER','catalog.import.committed','catalog_import_batch',p_batch_id::text,p_correlation_id,jsonb_build_object('library_id',v_library_id,'candidate_release_id',v_release_id,'bundle_hash',v_batch.bundle_hash,'actual_counts',v_batch.actual_counts,'translation_status','PENDING','command_id',v_command),null,repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload,idempotency_key,causation_id) values(v_batch.steward_organization_id,'catalog_import_batch',p_batch_id::text,'CatalogImportCommittedV1',p_correlation_id,jsonb_build_object('batch_id',p_batch_id,'library_id',v_library_id,'candidate_release_id',v_release_id,'bundle_hash',v_batch.bundle_hash,'actual_counts',v_batch.actual_counts,'translation_status','PENDING'),p_idempotency_key,v_command);
 insert into public.catalog_command_keys(actor_user_id,operation_scope,key,request_hash,response_body,completed_at) values(v_actor,'catalog.import.commit',p_idempotency_key,v_hash,v_response,clock_timestamp());return v_response;
end$function$;

do $repair$
declare
  v_tables constant jsonb := '{"RFQ_COMMON_SCOPE":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ELEMENT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"QUANTITE","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"UNITE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":80}},{"key":"PRECISIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_COMMON_LOCATIONS":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"SITE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"VILLE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":120}},{"key":"REGION","type":"SINGLE_CHOICE","nullable":false,"options":["TANGER_TETOUAN_AL_HOCEIMA","ORIENTAL","FES_MEKNES","RABAT_SALE_KENITRA","BENI_MELLAL_KHENIFRA","CASABLANCA_SETTAT","MARRAKECH_SAFI","DRAA_TAFILALET","SOUSS_MASSA","GUELMIM_OUED_NOUN","LAAYOUNE_SAKIA_EL_HAMRA","DAKHLA_OUED_ED_DAHAB"]},{"key":"INTERVENTION_SUR_PLACE","type":"YES_NO","nullable":false},{"key":"PRECISIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_COMMON_STAKEHOLDERS":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ROLE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"NOM_OU_EQUIPE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"RESPONSABILITES","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}},{"key":"VALIDE_LES_LIVRABLES","type":"YES_NO","nullable":false}]},"RFQ_COMMON_DELIVERABLES":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"LIVRABLE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"FORMAT","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":120}},{"key":"CRITERES_ACCEPTATION","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_COMMON_TIMELINE":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"JALON","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"DATE_SOUHAITEE","type":"DATE","nullable":false},{"key":"IMPERATIF","type":"YES_NO","nullable":false},{"key":"PRECISIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_FOCUS_3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"COMPOSANTE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"VOLUME","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"UNITE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":80}},{"key":"FREQUENCE","type":"SINGLE_CHOICE","nullable":false,"options":["PONCTUEL","QUOTIDIEN","HEBDOMADAIRE","MENSUEL","TRIMESTRIEL","ANNUEL"]},{"key":"PRECISIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"PROV_SERVICE_EXPERIENCE":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"REFERENCE_CLIENT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"ANNEE","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"VOLUME_REALISE","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"UNITE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":80}},{"key":"DESCRIPTION","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}}]},"RFQ_TYPE_AUDIT_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ELEMENT_ECHANTILLON","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TYPE","type":"SINGLE_CHOICE","nullable":false,"options":["SITE","PERIODE","DOSSIER","ACTIF","POPULATION"]},{"key":"DESCRIPTION","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}},{"key":"OBLIGATOIRE","type":"YES_NO","nullable":false}]},"RFQ_TYPE_IMPLEMENTATION_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"FENETRE_OU_PERIODE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TYPE","type":"SINGLE_CHOICE","nullable":false,"options":["FENETRE_AUTORISEE","INTERRUPTION_MAXIMALE","PERIODE_INTERDITE"]},{"key":"DEBUT","type":"DATE","nullable":true},{"key":"FIN","type":"DATE","nullable":true},{"key":"PRECISIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_IMPLEMENTATION_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"TEST_OU_CONTROLE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"CRITERE_ACCEPTATION","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}},{"key":"RESPONSABLE","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}},{"key":"AVANT_MISE_EN_SERVICE","type":"YES_NO","nullable":false}]},"RFQ_TYPE_MANAGED_X1":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"PRIORITE","type":"SINGLE_CHOICE","nullable":false,"options":["P1_CRITIQUE","P2_HAUTE","P3_NORMALE","P4_BASSE"]},{"key":"HORAIRES_SERVICE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"DELAI_REPONSE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":120}},{"key":"DELAI_RESOLUTION","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":120}}]},"RFQ_TYPE_MANAGED_X2":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ACTIVITE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"VOLUME_MENSUEL","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"UNITE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":80}},{"key":"PICS_ET_SAISONNALITE","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}},{"key":"CROISSANCE_PREVUE","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_MANAGED_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"INSTANCE","type":"SINGLE_CHOICE","nullable":false,"options":["COMITE_PILOTAGE","REPORTING","REVUE_PERFORMANCE","AUTRE"]},{"key":"FREQUENCE","type":"SINGLE_CHOICE","nullable":false,"options":["PONCTUEL","QUOTIDIEN","HEBDOMADAIRE","MENSUEL","TRIMESTRIEL","ANNUEL"]},{"key":"PARTICIPANTS","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"CONTENU_ATTENDU","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_MANAGED_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"CONTACT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"ROLE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"NIVEAU_ESCALADE","type":"SINGLE_CHOICE","nullable":false,"options":["N1","N2","N3","DIRECTION"]},{"key":"SITUATIONS_ALERTE_IMMEDIATE","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_LEGAL_X2":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"PARTIE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"QUALITE","type":"SINGLE_CHOICE","nullable":false,"options":["PARTIE_PRINCIPALE","BENEFICIAIRE","REPRESENTANT","TIERS"]},{"key":"RELATION_JURIDIQUE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"REPRESENTE_PAR","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}}]},"RFQ_TYPE_LEGAL_X5":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"INTERVENANT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"ROLE","type":"SINGLE_CHOICE","nullable":false,"options":["REVISION","NEGOCIATION","APPROBATION","SIGNATURE"]},{"key":"FONCTION","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}}]},"RFQ_TYPE_CREATIVE_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"FORMAT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"DIMENSIONS","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":120}},{"key":"RESOLUTION","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":120}},{"key":"VARIANTES","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"FICHIERS_SOURCES","type":"YES_NO","nullable":false}]},"RFQ_TYPE_CONSTRUCTION_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"MATERIAU_OU_EQUIPEMENT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"MARQUE_OU_GAMME","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}},{"key":"NIVEAU_FINITION","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"EQUIVALENCE_AUTORISEE","type":"YES_NO","nullable":false}]},"RFQ_TYPE_CONSTRUCTION_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"PHASE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"CONTRAINTES","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}},{"key":"HORAIRES","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}},{"key":"MESURES_SECURITE","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}}]},"RFQ_TYPE_INSURANCE_X1":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ELEMENT_EXPOSE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TYPE","type":"SINGLE_CHOICE","nullable":false,"options":["ACTIVITE","BIEN","PERSONNE","TERRITOIRE","EVENEMENT"]},{"key":"VALEUR_ESTIMEE_MAD","type":"INTEGER","nullable":true,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"DESCRIPTION","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}}]},"RFQ_TYPE_INSURANCE_X2":{"version":"1","kind":"TABLE","minRows":0,"maxRows":50,"columns":[{"key":"DATE_SINISTRE","type":"DATE","nullable":false},{"key":"NATURE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"MONTANT_MAD","type":"INTEGER","nullable":true,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"MESURES_CORRECTIVES","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_INSURANCE_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"GARANTIE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"CAPITAL_OU_LIMITE_MAD","type":"INTEGER","nullable":true,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"FRANCHISE_MAD","type":"INTEGER","nullable":true,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"PRECISIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_INSURANCE_X5":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ECHEANCE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"DATE","type":"DATE","nullable":false},{"key":"OBLIGATION_OU_URGENCE","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}}]},"RFQ_TYPE_SOFTWARE_X1":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"PROFIL_UTILISATEUR","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"NOMBRE","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"DROITS","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}},{"key":"ACTIONS_PRINCIPALES","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}}]},"RFQ_TYPE_SOFTWARE_X2":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"FONCTIONNALITE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"PRIORITE","type":"SINGLE_CHOICE","nullable":false,"options":["INDISPENSABLE","IMPORTANTE","SOUHAITABLE"]},{"key":"DESCRIPTION","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_SOFTWARE_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"SYSTEME_OU_SERVICE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TYPE","type":"SINGLE_CHOICE","nullable":false,"options":["API","BASE_DE_DONNEES","LOGICIEL","PAIEMENT","SERVICE_TIERS"]},{"key":"SENS_ECHANGE","type":"SINGLE_CHOICE","nullable":false,"options":["ENTRANT","SORTANT","BIDIRECTIONNEL"]},{"key":"PRECISIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_SOFTWARE_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"DONNEES","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"OPERATION","type":"SINGLE_CHOICE","nullable":false,"options":["CREATION","IMPORT","MIGRATION","CONSERVATION","SUPPRESSION"]},{"key":"VOLUME","type":"INTEGER","nullable":true,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"SOURCE","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}}]},"PROV_COMMON_TEAM":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ROLE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"EFFECTIF","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"ANNEES_EXPERIENCE","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"CERTIFICATIONS","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}}]},"PROV_COMMON_REFERENCES":{"version":"1","kind":"TABLE","minRows":3,"maxRows":50,"columns":[{"key":"CLIENT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"PROJET","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"ANNEE","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"MONTANT_MAD","type":"INTEGER","nullable":true,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"CONTACT_REFERENCE","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}}]},"PROV_COMMON_SLA":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"ENGAGEMENT","type":"SINGLE_CHOICE","nullable":false,"options":["REPONSE","DEMARRAGE","CORRECTION","SUPPORT"]},{"key":"DELAI","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":120}},{"key":"CONDITIONS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_PROCUREMENT_X2":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"PALIER","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TYPE","type":"SINGLE_CHOICE","nullable":false,"options":["MINIMUM","PREVISIONNEL","MAXIMUM"]},{"key":"VOLUME","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"CONDITION_TARIFAIRE","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_PROCUREMENT_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"FOURNISSEUR_PAYS_MARQUE_OU_TECHNOLOGIE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"STATUT","type":"SINGLE_CHOICE","nullable":false,"options":["IMPOSE","PREFERE","EXCLU"]},{"key":"MOTIF","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_PROCUREMENT_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"CRITERE","type":"SINGLE_CHOICE","nullable":false,"options":["PRIX","QUALITE","DELAI","CAPACITE","RISQUE","DURABILITE","SERVICE"]},{"key":"PONDERATION_POURCENT","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"COMMENTAIRE","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_HR_X1":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"POPULATION_OU_POSTE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"NIVEAU","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":120}},{"key":"TYPE_CONTRAT","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":120}},{"key":"ETABLISSEMENT","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}},{"key":"EFFECTIF","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}}]},"RFQ_TYPE_HR_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"PARTIE_PRENANTE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TYPE","type":"SINGLE_CHOICE","nullable":false,"options":["MANAGER","REPRESENTANT","SALARIE","INSTANCE"]},{"key":"MODALITE","type":"SINGLE_CHOICE","nullable":false,"options":["CONSULTATION","INFORMATION","ACCOMPAGNEMENT"]}]},"RFQ_TYPE_TRAINING_X1":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"PROFIL","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"NOMBRE_PARTICIPANTS","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"NIVEAU","type":"SINGLE_CHOICE","nullable":false,"options":["DEBUTANT","INTERMEDIAIRE","AVANCE"]},{"key":"PREREQUIS","type":"LONG_TEXT","nullable":true,"validation":{"maxLength":2000}}]},"RFQ_TYPE_TRAINING_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"MODULE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"FORMAT","type":"SINGLE_CHOICE","nullable":false,"options":["PRESENTIEL","DISTANCIEL","HYBRIDE"]},{"key":"LIEU","type":"SHORT_TEXT","nullable":true,"validation":{"maxLength":500}},{"key":"LANGUE","type":"SINGLE_CHOICE","nullable":false,"options":["FRANCAIS","ARABE","ANGLAIS","AUTRE"]},{"key":"DUREE_HEURES","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"DATE_SOUHAITEE","type":"DATE","nullable":true}]},"RFQ_TYPE_TRAINING_X4":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"EVALUATION_OU_INDICATEUR","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TYPE","type":"SINGLE_CHOICE","nullable":false,"options":["TEST","MISE_EN_SITUATION","ATTESTATION","INDICATEUR_IMPACT"]},{"key":"MOMENT","type":"SINGLE_CHOICE","nullable":false,"options":["AVANT","PENDANT","APRES"]}]},"RFQ_TYPE_RESEARCH_X1":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"POPULATION_OU_SEGMENT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"ZONE","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"CRITERES_INCLUSION","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}}]},"RFQ_TYPE_RESEARCH_X3":{"version":"1","kind":"TABLE","minRows":1,"maxRows":50,"columns":[{"key":"SEGMENT","type":"SHORT_TEXT","nullable":false,"validation":{"maxLength":500}},{"key":"TAILLE_ECHANTILLON","type":"INTEGER","nullable":false,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"MARGE_ERREUR_POURCENT","type":"INTEGER","nullable":true,"numeric":{"precision":12,"scale":0,"rounding":"HALF_EVEN"},"validation":{"minimum":"0"}},{"key":"REPRESENTATIVITE","type":"LONG_TEXT","nullable":false,"validation":{"maxLength":2000}}]}}'::jsonb;
  v_options constant jsonb := '{"RFQ_TYPE_AUDIT_X4":["SYNTHESE_DIRECTION","RAPPORT_DETAILLE","RAPPORT_ET_PLAN_ACTION","RESTITUTION_ET_ATELIER"],"PROV_COMMON_REGIONS":["TANGER_TETOUAN_AL_HOCEIMA","ORIENTAL","FES_MEKNES","RABAT_SALE_KENITRA","BENI_MELLAL_KHENIFRA","CASABLANCA_SETTAT","MARRAKECH_SAFI","DRAA_TAFILALET","SOUSS_MASSA","GUELMIM_OUED_NOUN","LAAYOUNE_SAKIA_EL_HAMRA","DAKHLA_OUED_ED_DAHAB","A_DISTANCE"]}'::jsonb;
  v_aliases constant jsonb := '{"min_length":"minLength","max_length":"maxLength","min_items":"minItems","max_items":"maxItems"}'::jsonb;
  v_invalid integer;
  r record;
begin
  create temporary table question_metadata_repair on commit drop as
  select v.id, v.library_id,
         (select coalesce(jsonb_object_agg(coalesce(v_aliases->>e.key, e.key), e.value), '{}'::jsonb) from jsonb_each(v.validation_schema) e) as validation_schema,
         case when v.answer_type in ('SINGLE_CHOICE','MULTIPLE_CHOICE') and jsonb_array_length(v.options) = 0 and v_options ? v.template_key then v_options->v.template_key else v.options end as options,
         case when v.answer_type in ('TABLE','REPEATER') and v_tables ? v.template_key then v_tables->v.template_key else v.structured_schema end as structured_schema
    from public.question_versions v
   where v.status = 'DRAFT'
     and v.template_key is not null
     and not private.is_valid_question_metadata(v);

  update public.question_versions v
     set validation_schema = r2.validation_schema,
         options = r2.options,
         structured_schema = r2.structured_schema,
         content_hash = encode(extensions.digest(v.content_hash || ':question-metadata-repair-v1:' || r2.validation_schema::text || r2.options::text || coalesce(r2.structured_schema::text, ''), 'sha256'), 'hex')
    from question_metadata_repair r2
   where v.id = r2.id;

  select count(*) into v_invalid
    from public.question_versions v join question_metadata_repair r2 on r2.id = v.id
   where not private.is_valid_question_metadata(v);
  if v_invalid > 0 then
    raise exception 'QUESTION_METADATA_REPAIR_INCOMPLETE:%', v_invalid using errcode = 'P0001';
  end if;

  for r in
    select l.steward_organization_id, r2.library_id, count(*)::integer as repaired
      from question_metadata_repair r2 join public.catalog_libraries l on l.id = r2.library_id
     group by l.steward_organization_id, r2.library_id
  loop
    insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (r.steward_organization_id, null, 'SYSTEM', 'catalog.question.metadata_repaired', 'catalog_library', r.library_id::text, extensions.gen_random_uuid(),
            jsonb_build_object('library_id', r.library_id, 'repaired_question_versions', r.repaired, 'migration', '20261206180000_catalog_question_metadata_repair_v1'),
            encode(extensions.digest('catalog.question.metadata_repaired:' || r.library_id::text || ':' || r.repaired::text, 'sha256'), 'hex'));
  end loop;
end
$repair$;

insert into supabase_migrations.schema_migrations(version, name) values ('20261206180000', 'catalog_question_metadata_repair_v1') on conflict do nothing;

commit;

-- Vérification : doit renvoyer 2 lignes.
select version, name from supabase_migrations.schema_migrations where version in ('20261206173000', '20261206180000') order by version;
