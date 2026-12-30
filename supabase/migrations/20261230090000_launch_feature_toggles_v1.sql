-- Fonctions gelées au lancement : ouverture et fermeture depuis le tableau de bord admin.
-- Historique immuable ; l'état d'une fonction est sa dernière décision. Sans décision, le réglage de
-- déploiement MATRICIA_OPEN_FEATURES s'applique.
create table private.launch_feature_decisions_v1 (
  id bigint generated always as identity primary key,
  feature_code text not null check (feature_code in ('CREDITS','REWARDS','FAVORITES')),
  is_open boolean not null,
  decided_by uuid not null references auth.users(id),
  decided_at timestamptz not null default clock_timestamp()
);
create trigger launch_feature_decisions_immutable before update or delete on private.launch_feature_decisions_v1
  for each row execute function private.prevent_update_delete();
alter table private.launch_feature_decisions_v1 enable row level security;
revoke all on private.launch_feature_decisions_v1 from public, anon, authenticated, service_role;

create function public.get_launch_feature_settings_v1()
returns jsonb language sql stable security definer set search_path = pg_catalog, private as $$
  select coalesce(jsonb_object_agg(latest.feature_code, latest.is_open), '{}'::jsonb)
  from (select distinct on (feature_code) feature_code, is_open
        from private.launch_feature_decisions_v1 order by feature_code, id desc) latest
$$;
revoke all on function public.get_launch_feature_settings_v1() from public, anon, authenticated, service_role;
grant execute on function public.get_launch_feature_settings_v1() to authenticated;

create function public.set_launch_feature_v1(p_feature text, p_open boolean, p_idempotency_key text)
returns jsonb language plpgsql security definer set search_path = pg_catalog, public, private as $$
declare a uuid := auth.uid(); h text; result jsonb; correlation uuid := extensions.gen_random_uuid();
begin
  if a is null or not private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN'], a)
    or not exists (select 1 from public.get_my_account_security_requirement() s where s.requirement_satisfied)
  then raise exception 'LAUNCH_FEATURE_DENIED' using errcode = '42501'; end if;
  if p_feature is null or p_feature not in ('CREDITS','REWARDS','FAVORITES') or p_open is null
  then raise exception 'LAUNCH_FEATURE_INVALID' using errcode = '22023'; end if;
  h := private.canonical_request_hash(jsonb_build_object('feature', p_feature, 'open', p_open));
  result := private.begin_admin_command('platform.launch_feature.set', p_idempotency_key, h, a);
  if result is not null then return result; end if;
  insert into private.launch_feature_decisions_v1(feature_code, is_open, decided_by) values (p_feature, p_open, a);
  result := jsonb_build_object('outcome', 'LAUNCH_FEATURE_SET', 'feature', p_feature, 'open', p_open);
  insert into public.audit_events(actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
  values (a, 'USER', 'platform.launch_feature.set', 'launch_feature', p_feature, correlation, result, repeat('0', 64));
  insert into public.event_outbox(aggregate_type, aggregate_id, event_type, correlation_id, payload, idempotency_key)
  values ('launch_feature', p_feature, 'LaunchFeatureSetV1', correlation, result, 'launch_feature:' || correlation::text);
  perform private.finish_admin_command('platform.launch_feature.set', p_idempotency_key, a, result);
  return result;
end $$;
revoke all on function public.set_launch_feature_v1(text, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.set_launch_feature_v1(text, boolean, text) to authenticated;

notify pgrst, 'reload schema';
