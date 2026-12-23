-- Restriction financière automatique à l'impayé et réactivation automatique au paiement
-- (plan de correction globale 2.5, Gold Master §20.7).
-- Une facture Matricia échue (échéance standard J+7, donc J+8) avec un solde restant place le
-- sous-traitant en restriction financière : plus de nouvelles opportunités, accès conservé aux
-- missions, factures, paiements et litiges existants. Le paiement intégral lève la restriction
-- automatiquement, sauf si une décision humaine de restriction financière reste en vigueur.
-- Les décisions humaines (decide_provider_restriction) ne sont jamais modifiées par ce mécanisme.
begin;

create table private.provider_overdue_holds_v1(
  id uuid primary key default extensions.gen_random_uuid(),
  provider_organization_id uuid not null references public.provider_profiles(provider_organization_id) on delete restrict,
  applied_at timestamptz not null default clock_timestamp(),
  previous_financial_status text not null check(previous_financial_status in ('OK','RESTRICTED')),
  previous_overall_status text not null,
  released_at timestamptz,
  correlation_id uuid not null,
  check(released_at is null or released_at>=applied_at)
);
create unique index provider_overdue_holds_active_uidx on private.provider_overdue_holds_v1(provider_organization_id) where released_at is null;
alter table private.provider_overdue_holds_v1 enable row level security;
revoke all on table private.provider_overdue_holds_v1 from public, anon, authenticated;

-- Applique ou lève la restriction d'un sous-traitant selon ses factures échues. Idempotente.
create or replace function private.sync_provider_overdue_financial_hold_v1(p_provider_organization_id uuid, p_correlation_id uuid default extensions.gen_random_uuid())
returns text
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_match public.provider_match_profiles%rowtype;
  v_hold private.provider_overdue_holds_v1%rowtype;
  v_overall text;
  v_overdue boolean;
  v_human_financial boolean;
  v_other_status text;
begin
  perform pg_advisory_xact_lock(hashtextextended('provider-overdue-hold:' || p_provider_organization_id::text, 0));
  select * into v_match from public.provider_match_profiles where provider_organization_id = p_provider_organization_id;
  if v_match.provider_organization_id is null then
    return 'UNCHANGED';
  end if;
  select overall_status into v_overall from public.provider_profiles where provider_organization_id = p_provider_organization_id;
  v_overdue := private.provider_has_overdue_matricia_invoice(p_provider_organization_id);
  select * into v_hold from private.provider_overdue_holds_v1 where provider_organization_id = p_provider_organization_id and released_at is null;

  if v_overdue and v_hold.id is null then
    insert into private.provider_overdue_holds_v1(provider_organization_id, previous_financial_status, previous_overall_status, correlation_id)
    values (p_provider_organization_id, v_match.financial_status, v_overall, p_correlation_id)
    returning * into v_hold;
    if v_match.financial_status = 'OK' then
      update public.provider_match_profiles set financial_status = 'RESTRICTED', updated_at = clock_timestamp(), row_version = row_version + 1
      where provider_organization_id = p_provider_organization_id;
    end if;
    if v_overall = 'ACTIVE' then
      update public.provider_profiles set overall_status = 'FINANCIAL_RESTRICTED', updated_at = clock_timestamp(), row_version = row_version + 1
      where provider_organization_id = p_provider_organization_id;
    end if;
    insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (p_provider_organization_id, null, 'SYSTEM', 'provider.financial_hold.applied', 'provider_overdue_hold', v_hold.id::text, p_correlation_id,
      jsonb_build_object('rule', 'OVERDUE_INVOICE_J_PLUS_8', 'previous_financial_status', v_match.financial_status, 'previous_overall_status', v_overall), repeat('0', 64));
    insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (p_provider_organization_id, 'provider_overdue_hold', v_hold.id::text, 'ProviderFinancialHoldAppliedV1', p_correlation_id,
      jsonb_build_object('provider_organization_id', p_provider_organization_id, 'hold_id', v_hold.id), 'provider-financial-hold-applied:' || v_hold.id::text);
    return 'APPLIED';
  end if;

  if not v_overdue and v_hold.id is not null then
    update private.provider_overdue_holds_v1 set released_at = clock_timestamp() where id = v_hold.id;
    -- Une restriction financière décidée par un humain reste en vigueur après le paiement.
    v_human_financial := exists(
      select 1 from public.provider_restriction_decisions active
      where active.provider_organization_id = p_provider_organization_id and active.service_id is null
        and active.restriction_type = 'FINANCIAL' and active.action = 'IMPOSED'
        and not exists(select 1 from public.provider_restriction_decisions newer
          where newer.provider_organization_id = active.provider_organization_id and newer.service_id is null
            and newer.restriction_type = active.restriction_type and newer.decision_version > active.decision_version));
    if not v_human_financial then
      if v_hold.previous_financial_status = 'OK' then
        update public.provider_match_profiles set financial_status = 'OK', updated_at = clock_timestamp(), row_version = row_version + 1
        where provider_organization_id = p_provider_organization_id and financial_status = 'RESTRICTED';
      end if;
      if v_overall = 'FINANCIAL_RESTRICTED' then
        select case
          when bool_or(active.restriction_type in ('SUSPENSION', 'TERMINATION_REVIEW')) then 'SUSPENDED'
          when bool_or(active.restriction_type = 'COMPLIANCE') then 'COMPLIANCE_RESTRICTED'
          when bool_or(active.restriction_type = 'QUALITY') then 'QUALITY_RESTRICTED'
        end into v_other_status
        from public.provider_restriction_decisions active
        where active.provider_organization_id = p_provider_organization_id and active.service_id is null and active.action = 'IMPOSED'
          and not exists(select 1 from public.provider_restriction_decisions newer
            where newer.provider_organization_id = active.provider_organization_id and newer.service_id is null
              and newer.restriction_type = active.restriction_type and newer.decision_version > active.decision_version);
        update public.provider_profiles set overall_status = coalesce(v_other_status, v_hold.previous_overall_status), updated_at = clock_timestamp(), row_version = row_version + 1
        where provider_organization_id = p_provider_organization_id;
      end if;
    end if;
    insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (p_provider_organization_id, null, 'SYSTEM', 'provider.financial_hold.released', 'provider_overdue_hold', v_hold.id::text, p_correlation_id,
      jsonb_build_object('rule', 'OVERDUE_INVOICE_PAID_IN_FULL', 'human_financial_restriction_kept', v_human_financial), repeat('0', 64));
    insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (p_provider_organization_id, 'provider_overdue_hold', v_hold.id::text, 'ProviderFinancialHoldReleasedV1', p_correlation_id,
      jsonb_build_object('provider_organization_id', p_provider_organization_id, 'hold_id', v_hold.id, 'human_financial_restriction_kept', v_human_financial),
      'provider-financial-hold-released:' || v_hold.id::text);
    return 'RELEASED';
  end if;

  return 'UNCHANGED';
end
$function$;
revoke all on function private.sync_provider_overdue_financial_hold_v1(uuid, uuid) from public, anon, authenticated;

-- Passage périodique : applique les nouvelles restrictions et lève celles dont le solde est réglé.
create or replace function private.run_provider_overdue_hold_cycle_v1(p_limit integer default 200)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_provider uuid;
  v_applied integer := 0;
  v_released integer := 0;
  v_outcome text;
begin
  if p_limit is null or p_limit not between 1 and 1000 then
    raise exception 'INVALID_OVERDUE_HOLD_PAGE' using errcode = '22023';
  end if;
  for v_provider in
    select candidate.provider_organization_id from (
      select invoice.provider_organization_id
      from public.provider_invoices invoice
      where private.provider_invoice_overdue_minor_v1(invoice.id) > 0
        and not exists(select 1 from private.provider_overdue_holds_v1 hold where hold.provider_organization_id = invoice.provider_organization_id and hold.released_at is null)
      union
      select hold.provider_organization_id from private.provider_overdue_holds_v1 hold where hold.released_at is null
    ) candidate
    order by candidate.provider_organization_id
    limit p_limit
  loop
    v_outcome := private.sync_provider_overdue_financial_hold_v1(v_provider);
    if v_outcome = 'APPLIED' then v_applied := v_applied + 1; end if;
    if v_outcome = 'RELEASED' then v_released := v_released + 1; end if;
  end loop;
  return jsonb_build_object('outcome', 'PROVIDER_OVERDUE_HOLD_CYCLE_COMPLETED', 'applied', v_applied, 'released', v_released);
end
$function$;
revoke all on function private.run_provider_overdue_hold_cycle_v1(integer) from public, anon, authenticated;

-- Réactivation immédiate : chaque allocation de paiement réévalue la restriction du sous-traitant.
create or replace function private.provider_payment_allocation_hold_sync_v1()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
begin
  perform private.sync_provider_overdue_financial_hold_v1(new.provider_organization_id);
  return null;
end
$function$;
revoke all on function private.provider_payment_allocation_hold_sync_v1() from public, anon, authenticated;
create trigger provider_payment_allocations_hold_sync
after insert on public.provider_payment_allocations
for each row execute function private.provider_payment_allocation_hold_sync_v1();

do $schedule$
begin
  if exists(select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('matricia-provider-overdue-hold-v1', '17 * * * *', 'select private.run_provider_overdue_hold_cycle_v1(200)');
  end if;
end
$schedule$;

commit;
