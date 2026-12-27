-- PR 61 : SEULEMENT la onzième migration (fermeture automatique de l'alerte de retard de revue).
-- Les dix premières doivent déjà être appliquées, la dixième en particulier : sinon le script s'arrête avec
-- MIGRATION_11_PREREQUIS_MANQUANT sans rien modifier. Si cette migration est déjà appliquée, il s'arrête avec
-- MIGRATION_11_DEJA_APPLIQUEE sans rien modifier non plus. Elle ne touche aucune donnée : elle corrige
-- seulement la fonction sweep_admin_exceptions.
do $guard$
declare
  def text;
begin
  if to_regprocedure('public.sweep_admin_exceptions()') is null then
    raise exception 'MIGRATION_11_PREREQUIS_MANQUANT';
  end if;
  def := pg_get_functiondef('public.sweep_admin_exceptions()'::regprocedure);
  if position('PROVIDER_REVIEW_AUTO_CLOSED' in def) > 0 then
    raise exception 'MIGRATION_11_DEJA_APPLIQUEE';
  end if;
  if position('PROVIDER_REVIEW_OVERDUE' in def) = 0 then
    raise exception 'MIGRATION_11_PREREQUIS_MANQUANT';
  end if;
end
$guard$;
-- ============================================================
-- 20261216116000_provider_review_overdue_auto_close_v1.sql
-- ============================================================
-- Plan de correction globale 4.6 (suite) : fermeture automatique de l'alerte « dossier société sous-traitant
-- en retard de revue ».
--
-- Le balayage des exceptions ouvre un élément de travail PROVIDER_REVIEW_OVERDUE par dossier en retard.
-- Jusqu'ici l'élément restait ouvert après la décision de l'administrateur : il fallait le fermer à la main.
-- Désormais, à chaque balayage, tout élément PROVIDER_REVIEW_OVERDUE encore ouvert (ouvert, pris en charge
-- ou en attente d'information) dont le dossier n'est plus en retard est résolu :
--   * le dossier a été décidé (il n'est plus en revue)            -> cause DECIDED
--   * le délai a été allongé et l'échéance n'est plus dépassée     -> cause DEADLINE_MOVED
-- Un dossier redemandé après une décision a une autre date de début de revue, donc une autre clé : il
-- obtient son propre élément s'il est de nouveau en retard.
--
-- Chaque fermeture est tracée comme une résolution humaine : événement de l'élément, audit
-- (admin.work_item.auto_resolved), événement sortant AdminWorkItemResolvedV1. L'acteur est
-- l'administrateur qui a lancé le balayage (le contrôle d'appelant du balayage reste le premier acte).
-- Un élément d'une organisation archivée par fusion (ORGANIZATION_ARCHIVED_BY_MERGE) n'est pas touché.
--
-- Corrigé en place ; échoue bruyamment si le texte visé a bougé, sans effet s'il est déjà en place.
begin;
do $migration$
declare
  def text;
  patched text;
  declare_anchor constant text := E'  existing uuid;\nbegin\n  if actor is null';
  declare_branch constant text := E'  existing uuid;\n  closed integer := 0;\nbegin\n  if actor is null';
  loop_anchor constant text := E'  for rec in\n    select ''FINANCE''::text as source_kind';
  close_block constant text :=
       E'  -- provider review auto close (plan 4.6): resolve overdue alerts whose dossier is decided or no longer late\n'
    || E'  declare\n'
    || E'    stale record;\n'
    || E'    stale_payload jsonb;\n'
    || E'    stale_correlation uuid;\n'
    || E'  begin\n'
    || E'    for stale in\n'
    || E'      with deadlines as (\n'
    || E'        select d.provider_organization_id::text || '':'' || floor(extract(epoch from d.review_started_at))::bigint::text as resource_id,\n'
    || E'               d.review_due_at\n'
    || E'        from public.list_provider_review_deadlines_v1() d\n'
    || E'      )\n'
    || E'      select w.id, w.organization_id, w.status, dl.review_due_at is null as decided\n'
    || E'      from public.admin_work_items w\n'
    || E'      left join deadlines dl on dl.resource_id = w.resource_id\n'
    || E'      where w.source_kind = ''EXCEPTION'' and w.resource_type = ''PROVIDER_REVIEW_OVERDUE''\n'
    || E'        and w.status in (''OPEN'', ''CLAIMED'', ''WAITING_INFORMATION'')\n'
    || E'        and (dl.review_due_at is null or dl.review_due_at >= clock_timestamp())\n'
    || E'        and (w.organization_id is null or not exists (select 1 from public.organization_aliases_v1 al where al.source_organization_id = w.organization_id))\n'
    || E'      order by w.created_at, w.id\n'
    || E'      for update of w\n'
    || E'    loop\n'
    || E'        stale_correlation := extensions.gen_random_uuid();\n'
    || E'        update public.admin_work_items\n'
    || E'           set status = ''RESOLVED'', resolution_code = ''PROVIDER_REVIEW_AUTO_CLOSED'',\n'
    || E'               resolution_reason = case when stale.decided then ''Dossier décidé : l''''alerte de retard est close automatiquement.''\n'
    || E'                                        else ''Échéance de revue non dépassée : l''''alerte de retard est close automatiquement.'' end,\n'
    || E'               resolution_evidence = jsonb_build_object(''automatic'', true, ''cause'', case when stale.decided then ''DECIDED'' else ''DEADLINE_MOVED'' end),\n'
    || E'               updated_at = clock_timestamp(), row_version = row_version + 1\n'
    || E'         where id = stale.id;\n'
    || E'        insert into public.admin_work_item_events (work_item_id, event_type, from_status, to_status, actor_user_id, reason, evidence_snapshot, correlation_id)\n'
    || E'        values (stale.id, ''AUTOMATIC_RESOLUTION'', stale.status, ''RESOLVED'', actor,\n'
    || E'                case when stale.decided then ''Dossier décidé : alerte de retard close automatiquement'' else ''Échéance non dépassée : alerte de retard close automatiquement'' end,\n'
    || E'                jsonb_build_object(''automatic'', true, ''cause'', case when stale.decided then ''DECIDED'' else ''DEADLINE_MOVED'' end), stale_correlation);\n'
    || E'        stale_payload := jsonb_build_object(''outcome'', ''ADMIN_WORK_ITEM_RESOLVED'', ''work_item_id'', stale.id,\n'
    || E'                                            ''resolution_code'', ''PROVIDER_REVIEW_AUTO_CLOSED'', ''automatic'', true);\n'
    || E'        insert into public.audit_events (organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)\n'
    || E'        values (stale.organization_id, actor, ''USER'', ''admin.work_item.auto_resolved'', ''admin_work_item'', stale.id::text, stale_correlation,\n'
    || E'                jsonb_build_object(''resolution_code'', ''PROVIDER_REVIEW_AUTO_CLOSED'', ''cause'', case when stale.decided then ''DECIDED'' else ''DEADLINE_MOVED'' end), repeat(''0'', 64));\n'
    || E'        insert into public.event_outbox (organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)\n'
    || E'        values (stale.organization_id, ''admin_work_item'', stale.id::text, ''AdminWorkItemResolvedV1'', stale_correlation, stale_payload, ''sweep-close:'' || stale.id::text);\n'
    || E'        closed := closed + 1;\n'
    || E'    end loop;\n'
    || E'  end;\n';
  return_anchor constant text := E'  return jsonb_build_object(''outcome'', ''ADMIN_EXCEPTIONS_SWEPT'', ''opened'', opened, ''skipped'', skipped);';
  return_branch constant text := E'  return jsonb_build_object(''outcome'', ''ADMIN_EXCEPTIONS_SWEPT'', ''opened'', opened, ''skipped'', skipped, ''closed'', closed);';
begin
  def := replace(pg_get_functiondef('public.sweep_admin_exceptions()'::regprocedure), E'\r', '');
  if position('PROVIDER_REVIEW_AUTO_CLOSED' in def) > 0 then
    return;
  end if;
  if position('PROVIDER_REVIEW_OVERDUE' in def) = 0 then
    raise exception 'SWEEP_AUTO_CLOSE_PREREQUISITE_MISSING' using errcode = 'P0001';
  end if;
  if length(def) - length(replace(def, declare_anchor, '')) <> length(declare_anchor)
     or length(def) - length(replace(def, loop_anchor, '')) <> length(loop_anchor)
     or length(def) - length(replace(def, return_anchor, '')) <> length(return_anchor) then
    raise exception 'SWEEP_ADMIN_EXCEPTIONS_PATCH_TARGET_CHANGED' using errcode = 'P0001';
  end if;
  patched := replace(def, declare_anchor, declare_branch);
  patched := replace(patched, loop_anchor, close_block || loop_anchor);
  patched := replace(patched, return_anchor, return_branch);
  execute patched;
end
$migration$;
commit;

-- ============================================================
-- Historique Supabase : à exécuter SEULEMENT si vous collez les blocs dans l'éditeur SQL
-- (la commande supabase db push l'écrit toute seule). Sans danger si une ligne existe déjà.
-- ============================================================
begin;
insert into supabase_migrations.schema_migrations(version,name) values
 ('20261216116000','provider_review_overdue_auto_close_v1')
on conflict (version) do nothing;
commit;
