-- La liste des sous-traitants appelait la base une fois par service et une fois par sous-traitant.
-- Ces deux lectures groupées appellent les fonctions unitaires existantes : mêmes contrôles d'accès, un seul
-- aller-retour par paquet. SECURITY INVOKER : elles n'ajoutent aucun droit. Une ligne refusée donne une valeur
-- vide, comme l'appel unitaire en erreur, sans faire échouer le paquet. Le paquet est borné pour rester sous le
-- délai maximal d'une requête.

create function public.list_provider_service_eligibilities_v1(p_provider_service_ids uuid[])
returns jsonb
language plpgsql
stable
security invoker
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_row record;
  v_eligibility jsonb;
  v_keys text[] := '{}';
  v_values jsonb[] := '{}';
begin
  if coalesce(cardinality(p_provider_service_ids), 0) > 200 then
    raise exception 'PROVIDER_LIST_BATCH_TOO_LARGE' using errcode = '22023';
  end if;
  for v_row in
    select s.id, s.provider_organization_id, s.service_id
    from public.provider_services s
    where s.id = any(p_provider_service_ids)
  loop
    begin
      v_eligibility := public.explain_provider_service_eligibility(v_row.provider_organization_id, v_row.service_id);
    exception when others then
      v_eligibility := null;
    end;
    v_keys := v_keys || v_row.id::text;
    v_values := array_append(v_values, v_eligibility);
  end loop;
  return coalesce((select jsonb_object_agg(pair.key, pair.value) from unnest(v_keys, v_values) as pair(key, value)), '{}'::jsonb);
end
$function$;

create function public.list_providers_billing_intents_v1(p_provider_organization_ids uuid[])
returns jsonb
language plpgsql
stable
security invoker
set search_path to 'pg_catalog', 'public'
as $function$
declare
  v_organization uuid;
  v_intents jsonb;
  v_keys text[] := '{}';
  v_values jsonb[] := '{}';
begin
  if coalesce(cardinality(p_provider_organization_ids), 0) > 200 then
    raise exception 'PROVIDER_LIST_BATCH_TOO_LARGE' using errcode = '22023';
  end if;
  for v_organization in select distinct requested from unnest(p_provider_organization_ids) as requested loop
    begin
      v_intents := public.list_my_provider_billing_intents(v_organization);
    exception when others then
      v_intents := null;
    end;
    v_keys := v_keys || v_organization::text;
    v_values := array_append(v_values, v_intents);
  end loop;
  return coalesce((select jsonb_object_agg(pair.key, pair.value) from unnest(v_keys, v_values) as pair(key, value)), '{}'::jsonb);
end
$function$;

revoke all on function public.list_provider_service_eligibilities_v1(uuid[]) from public, anon, service_role;
revoke all on function public.list_providers_billing_intents_v1(uuid[]) from public, anon, service_role;
grant execute on function public.list_provider_service_eligibilities_v1(uuid[]) to authenticated;
grant execute on function public.list_providers_billing_intents_v1(uuid[]) to authenticated;

