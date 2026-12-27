-- PR 61 : SEULEMENT la dixième migration (délai de revue en jours ouvrés, administrable, avec alerte).
-- Les neuf premières sont déjà appliquées : ne pas les rejouer. Cette migration n'est PAS rejouable :
-- si elle a déjà été appliquée, le script s'arrête avec MIGRATION_10_DEJA_APPLIQUEE sans rien modifier.
-- Elle exige la migration 5 (colonne review_requested_at) et l'existence de sweep_admin_exceptions et du calcul
-- de jours ouvrés des litiges ; sinon elle s'arrête avec MIGRATION_10_PREREQUIS_MANQUANT.
do $guard$
begin
  if to_regclass('public.provider_review_sla_versions_v1') is not null then
    raise exception 'MIGRATION_10_DEJA_APPLIQUEE';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'provider_profiles' and column_name = 'review_requested_at')
     or to_regprocedure('public.sweep_admin_exceptions()') is null
     or to_regprocedure('private.dispute_business_deadline_v1(timestamptz,integer,jsonb)') is null then
    raise exception 'MIGRATION_10_PREREQUIS_MANQUANT';
  end if;
end
$guard$;
-- ============================================================
-- 20261216115000_provider_review_sla_business_days_v1.sql
-- ============================================================
-- Plan de correction globale 4.6 : délai de revue d'un dossier société sous-traitant en jours ouvrés,
-- administrable par versions, avec une alerte dans les éléments de travail de l'administration.
--
-- 1. Table versionnée du délai annoncé (jours ouvrés, seuil d'échéance proche, jours fériés). Une
--    version n'est jamais modifiée ni supprimée : un changement ajoute une version.
-- 2. Calendrier : lundi à vendredi, fuseau Africa/Casablanca, jours fériés saisis par l'administrateur
--    (les fêtes mobiles ne sont pas codées en dur). Calcul réutilisé de private.dispute_business_deadline_v1.
-- 3. Lecture du délai pour tout utilisateur connecté, échéance calculée côté base pour chaque dossier en
--    revue visible de l'appelant (fonction INVOKER : la RLS s'applique).
-- 4. Changement du délai réservé aux rôles SUPER_ADMIN et MATRICIA_ADMIN, audité, idempotent.
-- 5. Le balayage des exceptions (sweep_admin_exceptions) ouvre un élément de travail par dossier dont
--    l'échéance est dépassée ; une nouvelle soumission du dossier ouvre un nouvel élément.
begin;

create table public.provider_review_sla_versions_v1 (
  id uuid primary key default extensions.gen_random_uuid(),
  version integer not null unique check (version > 0),
  business_days integer not null check (business_days between 1 and 30),
  warning_percent integer not null check (warning_percent between 50 and 95),
  holidays jsonb not null default '[]'::jsonb check (jsonb_typeof(holidays) = 'array' and jsonb_array_length(holidays) <= 400),
  reason text not null check (length(btrim(reason)) between 3 and 1000),
  idempotency_key text unique check (idempotency_key is null or length(idempotency_key) between 8 and 200),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  check (version = 1 or created_by is not null)
);
alter table public.provider_review_sla_versions_v1 enable row level security;
revoke all on public.provider_review_sla_versions_v1 from public, anon, authenticated;

create function private.provider_review_sla_immutable_v1() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  raise exception 'PROVIDER_REVIEW_SLA_VERSION_IMMUTABLE' using errcode = '55000';
end $$;
revoke all on function private.provider_review_sla_immutable_v1() from public, anon, authenticated, service_role;
create trigger provider_review_sla_versions_immutable
  before update or delete on public.provider_review_sla_versions_v1
  for each row execute function private.provider_review_sla_immutable_v1();

insert into public.provider_review_sla_versions_v1 (version, business_days, warning_percent, holidays, reason, created_by)
values (1, 2, 75, '[]'::jsonb, 'Valeur initiale : 2 jours ouvrés (48 h hors week-end), échéance proche à 75 %.', null)
on conflict (version) do nothing;

create function private.provider_review_calendar_v1(p_version integer, p_holidays jsonb) returns jsonb
language sql stable set search_path = pg_catalog as $$
  select jsonb_build_object('business_calendar', jsonb_build_object(
    'version', 'PROVIDER_REVIEW_SLA_V' || p_version::text,
    'time_zone', 'Africa/Casablanca',
    'working_iso_days', jsonb_build_array(1, 2, 3, 4, 5),
    'holidays', coalesce(p_holidays, '[]'::jsonb)))
$$;
revoke all on function private.provider_review_calendar_v1(integer, jsonb) from public, anon, authenticated, service_role;

create function private.provider_review_due_at_v1(p_start timestamptz, p_policy public.provider_review_sla_versions_v1) returns timestamptz
language sql stable set search_path = pg_catalog, private as $$
  select private.dispute_business_deadline_v1(p_start, p_policy.business_days, private.provider_review_calendar_v1(p_policy.version, p_policy.holidays))
$$;
revoke all on function private.provider_review_due_at_v1(timestamptz, public.provider_review_sla_versions_v1) from public, anon, authenticated, service_role;

create function public.get_provider_review_sla_v1() returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, public, private, extensions as $$
declare p public.provider_review_sla_versions_v1%rowtype;
begin
  if auth.uid() is null then
    raise exception 'PROVIDER_REVIEW_SLA_READ_DENIED' using errcode = '42501';
  end if;
  select * into p from public.provider_review_sla_versions_v1 order by version desc limit 1;
  return jsonb_build_object('version', p.version, 'business_days', p.business_days, 'warning_percent', p.warning_percent,
    'time_zone', 'Africa/Casablanca', 'holidays', p.holidays);
end $$;

create function public.provider_review_due_at_v1(p_start timestamptz) returns timestamptz
language plpgsql stable security definer set search_path = pg_catalog, public, private, extensions as $$
declare p public.provider_review_sla_versions_v1%rowtype;
begin
  if auth.uid() is null then
    raise exception 'PROVIDER_REVIEW_SLA_READ_DENIED' using errcode = '42501';
  end if;
  if p_start is null then
    return null;
  end if;
  select * into p from public.provider_review_sla_versions_v1 order by version desc limit 1;
  return private.provider_review_due_at_v1(p_start, p);
end $$;

create function public.list_provider_review_deadlines_v1()
returns table (provider_organization_id uuid, review_started_at timestamptz, review_due_at timestamptz)
language sql stable security invoker set search_path = pg_catalog, public as $$
  select p.provider_organization_id,
         coalesce(p.review_requested_at, p.updated_at),
         public.provider_review_due_at_v1(coalesce(p.review_requested_at, p.updated_at))
  from public.provider_profiles p
  where p.company_status = 'UNDER_REVIEW'
$$;

create function public.set_provider_review_sla_v1(
  p_business_days integer, p_warning_percent integer, p_holidays jsonb, p_reason text, p_idempotency_key text
) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, private, extensions as $$
declare
  a uuid := auth.uid();
  prior public.provider_review_sla_versions_v1%rowtype;
  held jsonb;
  next_version integer;
  new_id uuid;
begin
  if a is null or not private.has_platform_role(array['SUPER_ADMIN', 'MATRICIA_ADMIN'], a) then
    raise exception 'PROVIDER_REVIEW_SLA_WRITE_DENIED' using errcode = '42501';
  end if;
  if p_business_days is null or p_business_days not between 1 and 30
     or p_warning_percent is null or p_warning_percent not between 50 and 95
     or length(btrim(coalesce(p_reason, ''))) not between 3 and 1000
     or length(coalesce(p_idempotency_key, '')) not between 8 and 200
     or jsonb_typeof(p_holidays) is distinct from 'array' or jsonb_array_length(p_holidays) > 400 then
    raise exception 'INVALID_PROVIDER_REVIEW_SLA' using errcode = '22023';
  end if;
  begin
    perform private.dispute_business_calendar_v1(private.provider_review_calendar_v1(0, p_holidays));
  exception when sqlstate '22023' or sqlstate '22007' or sqlstate '22008' then
    raise exception 'INVALID_PROVIDER_REVIEW_SLA' using errcode = '22023';
  end;
  select coalesce(jsonb_agg(to_jsonb(d) order by d), '[]'::jsonb) into held
  from (select distinct h #>> '{}' as d from jsonb_array_elements(p_holidays) h) t;
  perform pg_advisory_xact_lock(hashtext('provider_review_sla_versions_v1'));
  select * into prior from public.provider_review_sla_versions_v1 where idempotency_key = p_idempotency_key;
  if found then
    if prior.business_days is distinct from p_business_days or prior.warning_percent is distinct from p_warning_percent
       or prior.holidays is distinct from held then
      raise exception 'IDEMPOTENCY_KEY_REUSED' using errcode = '22023';
    end if;
    return jsonb_build_object('outcome', 'PROVIDER_REVIEW_SLA_REPLAYED', 'version', prior.version);
  end if;
  select coalesce(max(version), 0) + 1 into next_version from public.provider_review_sla_versions_v1;
  insert into public.provider_review_sla_versions_v1 (version, business_days, warning_percent, holidays, reason, idempotency_key, created_by)
  values (next_version, p_business_days, p_warning_percent, held, btrim(p_reason), p_idempotency_key, a)
  returning id into new_id;
  insert into public.audit_events (organization_id, actor_user_id, actor_type, action, resource_type, resource_id, correlation_id, metadata, event_hash)
  values (null, a, 'USER', 'admin.provider_review_sla.changed', 'provider_review_sla_version', new_id::text, extensions.gen_random_uuid(),
          jsonb_build_object('version', next_version, 'business_days', p_business_days, 'warning_percent', p_warning_percent,
                             'holiday_count', jsonb_array_length(held)), repeat('0', 64));
  return jsonb_build_object('outcome', 'PROVIDER_REVIEW_SLA_CHANGED', 'version', next_version);
end $$;

revoke all on function public.get_provider_review_sla_v1(), public.provider_review_due_at_v1(timestamptz),
  public.list_provider_review_deadlines_v1(), public.set_provider_review_sla_v1(integer, integer, jsonb, text, text) from public, anon;
grant execute on function public.get_provider_review_sla_v1(), public.provider_review_due_at_v1(timestamptz),
  public.list_provider_review_deadlines_v1(), public.set_provider_review_sla_v1(integer, integer, jsonb, text, text) to authenticated;

-- Balayage des exceptions : un élément de travail par dossier en revue dont l'échéance est dépassée.
-- Corrigé en place ; échoue bruyamment si le texte visé a bougé, sans effet s'il est déjà en place.
do $migration$
declare
  def text;
  anchor constant text := E'    from public.subscriptions s\n    where s.status = ''PAST_DUE''\n  loop';
  branch constant text := E'    from public.subscriptions s\n    where s.status = ''PAST_DUE''\n'
    || E'    union all\n'
    || E'    select ''EXCEPTION'', ''PROVIDER_REVIEW_OVERDUE'',\n'
    || E'           d.provider_organization_id::text || '':'' || floor(extract(epoch from d.review_started_at))::bigint::text,\n'
    || E'           d.provider_organization_id, ''HIGH'',\n'
    || E'           ''Dossier société sous-traitant en retard de revue'', ''ملف شركة مقدم الخدمة متأخر في المراجعة'',\n'
    || E'           jsonb_build_object(''kind'', ''PROVIDER_REVIEW_OVERDUE'', ''review_started_at'', d.review_started_at, ''review_due_at'', d.review_due_at)\n'
    || E'    from public.list_provider_review_deadlines_v1() d\n'
    || E'    where d.review_due_at < clock_timestamp()\n'
    || E'  loop';
begin
  def := replace(pg_get_functiondef('public.sweep_admin_exceptions()'::regprocedure), E'\r', '');
  if position('PROVIDER_REVIEW_OVERDUE' in def) > 0 then
    return;
  end if;
  if length(def) - length(replace(def, anchor, '')) <> length(anchor) then
    raise exception 'SWEEP_ADMIN_EXCEPTIONS_PATCH_TARGET_CHANGED' using errcode = 'P0001';
  end if;
  execute replace(def, anchor, branch);
end
$migration$;

commit;

-- ============================================================
-- Historique Supabase : à exécuter SEULEMENT si vous collez les blocs dans l'éditeur SQL
-- (la commande supabase db push l'écrit toute seule). Sans danger si une ligne existe déjà.
-- ============================================================
begin;
insert into supabase_migrations.schema_migrations(version,name) values
 ('20261216115000','provider_review_sla_business_days_v1')
on conflict (version) do nothing;
commit;
