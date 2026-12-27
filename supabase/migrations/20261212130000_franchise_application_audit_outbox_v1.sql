-- Candidatures franchise : audit et Event Outbox sur chaque changement de statut
-- (plan de correction globale 4.3, écart G5).
-- Toutes les fonctions qui font avancer une candidature (dépôt, revue, liaison d'organisation,
-- mandat, invitation, proposition de franchise) écrivent déjà une ligne immuable dans
-- franchise_application_events. Ce déclencheur reprend chaque ligne dans audit_events et dans
-- event_outbox, au même endroit et dans la même transaction, sans modifier ces fonctions.
-- Aucune donnée personnelle du candidat (nom, e-mail, IP) n'est copiée : identifiants et statuts seulement.
begin;

create or replace function private.franchise_application_event_audit_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
declare
  v_organization uuid;
  v_correlation uuid := extensions.gen_random_uuid();
begin
  select application.organization_id into v_organization from public.franchise_applications application where application.id = new.application_id;
  insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
  values (v_organization, new.actor_user_id, case when new.actor_user_id is null then 'SYSTEM' else 'USER' end,
    'franchise.application.status_changed', 'franchise_application', new.application_id::text, v_correlation,
    jsonb_build_object('event_id', new.id, 'from_status', new.from_status, 'to_status', new.to_status, 'reason', new.reason, 'idempotency_key', new.idempotency_key),
    repeat('0', 64));
  insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
  values (v_organization, 'franchise_application', new.application_id::text, 'FranchiseApplicationStatusChangedV1', v_correlation,
    jsonb_build_object('application_id', new.application_id, 'event_id', new.id, 'from_status', new.from_status, 'to_status', new.to_status),
    'franchise-application-event:' || new.id::text);
  return null;
end
$function$;
revoke all on function private.franchise_application_event_audit_v1() from public, anon, authenticated;

create trigger franchise_application_events_audit_outbox
after insert on public.franchise_application_events
for each row execute function private.franchise_application_event_audit_v1();

commit;
