-- Un compte de test est désigné par une case explicite, jamais par son nom.
-- Seuls SUPER_ADMIN et MATRICIA_ADMIN la modifient ; chaque changement est audité.
begin;

alter table public.organizations add column is_test_account boolean not null default false;
comment on column public.organizations.is_test_account is
  'Compte de recette, masqué des listes de pilotage. Modifiable seulement par set_organization_test_account_v1.';

-- Reprise unique : les comptes de recette déjà masqués par l'ancienne règle de nom le restent.
with flagged as (
  update public.organizations
  set is_test_account = true
  where public.admin_lab_organization_name_v1(display_name) or public.admin_lab_organization_name_v1(legal_name)
  returning id
)
insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
select id, null, 'SYSTEM', 'organization.test_account.backfilled', 'organization', id::text, extensions.gen_random_uuid(),
  jsonb_build_object('reason', 'reprise de l''ancienne règle de nom'), repeat('0', 64)
from flagged;

create or replace function public.admin_case_is_lab_fixture_v1(p_organization_id uuid, p_compliance_case_id uuid, p_profile_version integer)
 returns boolean
 language sql
 stable security definer
 set search_path to 'pg_catalog', 'public'
as $function$
  select coalesce(
    private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','READ_ONLY_AUDITOR'])
    and (select o.is_test_account from public.organizations o where o.id = p_organization_id),
    false
  );
$function$;
revoke all on function public.admin_case_is_lab_fixture_v1(uuid, uuid, integer) from public, anon;
grant execute on function public.admin_case_is_lab_fixture_v1(uuid, uuid, integer) to authenticated;

drop function public.admin_lab_organization_name_v1(text);

-- Comptes de test, pour les rôles de pilotage seulement (vide pour les autres). « names » ne contient que
-- les noms qu'aucune organisation non cochée ne porte : une file sans identifiant ne masque donc jamais une vraie entreprise.
create function public.list_test_accounts_v1()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'pg_catalog', 'public', 'private'
as $function$
begin
  if not (
    private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','FINANCE_MANAGER','DISPUTE_MANAGER','LIBRARY_MANAGER','SUPPORT_AGENT','SECURITY_ADMIN','READ_ONLY_AUDITOR'])
    or exists (
      select 1 from public.franchises f
      where private.has_franchise_role(f.id, array['FRANCHISE_OWNER','FRANCHISE_MANAGER','FRANCHISE_ACCOUNTING','FRANCHISE_VIEWER','FRANCHISE_EXPERT','FRANCHISE_PROVIDER_MANAGER'], auth.uid())
    )
  ) then
    return jsonb_build_object('ids', '[]'::jsonb, 'names', '[]'::jsonb);
  end if;
  return jsonb_build_object(
    'ids', coalesce((select jsonb_agg(o.id order by o.id) from public.organizations o where o.is_test_account), '[]'::jsonb),
    'names', coalesce((
      select jsonb_agg(n.name order by n.name)
      from (
        select btrim(v.name) as name from public.organizations o cross join lateral (values (o.display_name), (o.legal_name)) v(name) where o.is_test_account
        except
        select btrim(v.name) from public.organizations o cross join lateral (values (o.display_name), (o.legal_name)) v(name) where not o.is_test_account
      ) n
    ), '[]'::jsonb)
  );
end
$function$;
revoke all on function public.list_test_accounts_v1() from public, anon;
grant execute on function public.list_test_accounts_v1() to authenticated;

create function public.set_organization_test_account_v1(
  p_organization_id uuid,
  p_is_test boolean,
  p_reason text,
  p_idempotency_key text,
  p_correlation_id uuid default extensions.gen_random_uuid()
) returns boolean
 language plpgsql
 security definer
 set search_path to 'pg_catalog', 'private'
as $function$
declare
  v_actor uuid := auth.uid();
  v_organization public.organizations%rowtype;
  v_existing public.idempotency_keys%rowtype;
  v_hash text;
  v_payload jsonb;
begin
  if v_actor is null or not private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN'], v_actor) then
    raise exception 'TEST_ACCOUNT_ADMIN_REQUIRED' using errcode = '42501';
  end if;
  if p_is_test is null
    or length(btrim(coalesce(p_reason, ''))) not between 3 and 500
    or length(coalesce(p_idempotency_key, '')) not between 8 and 200 then
    raise exception 'INVALID_TEST_ACCOUNT_REQUEST' using errcode = '22023';
  end if;

  select * into v_organization from public.organizations where id = p_organization_id for update;
  if not found then raise exception 'ORGANIZATION_NOT_FOUND' using errcode = 'P0002'; end if;

  v_hash := private.canonical_request_hash(jsonb_build_object(
    'operation', 'organization.test_account.set.v1', 'organization_id', p_organization_id, 'is_test', p_is_test, 'reason', btrim(p_reason)));
  select * into v_existing from public.idempotency_keys
  where organization_id = p_organization_id and operation_scope = 'organization.test_account.set' and key = p_idempotency_key;
  if found then
    if v_existing.request_hash <> v_hash then raise exception 'IDEMPOTENCY_PAYLOAD_MISMATCH' using errcode = '22000'; end if;
    return (v_existing.response_body->>'is_test_account')::boolean;
  end if;

  v_payload := jsonb_build_object('organization_id', p_organization_id, 'is_test_account', p_is_test,
    'previous', v_organization.is_test_account, 'reason', btrim(p_reason));
  insert into public.idempotency_keys(organization_id, operation_scope, key, request_hash, status, response_code, response_body, created_by, completed_at, expires_at)
  values (p_organization_id, 'organization.test_account.set', p_idempotency_key, v_hash, 'COMPLETED', 200, v_payload, v_actor, clock_timestamp(), clock_timestamp() + interval '7 days');

  if v_organization.is_test_account is distinct from p_is_test then
    update public.organizations set is_test_account = p_is_test where id = p_organization_id;
    insert into public.audit_events(organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
    values (p_organization_id, v_actor, 'USER', 'organization.test_account.changed', 'organization', p_organization_id::text, p_correlation_id, v_payload, repeat('0', 64));
    insert into public.event_outbox(organization_id, aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
    values (p_organization_id, 'organization', p_organization_id::text, 'OrganizationTestAccountChangedV1', p_correlation_id, v_payload, p_idempotency_key);
  end if;
  return p_is_test;
end
$function$;
revoke all on function public.set_organization_test_account_v1(uuid, boolean, text, text, uuid) from public, anon;
grant execute on function public.set_organization_test_account_v1(uuid, boolean, text, text, uuid) to authenticated;

commit;
