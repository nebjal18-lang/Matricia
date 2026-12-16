-- Délai de revue d'un dossier sous-traitant (plan de correction globale 4.6).
-- Date à laquelle un dossier société entre en revue : elle sert à annoncer un délai (48 h) et à
-- repérer en administration les dossiers en retard. Elle est posée par le serveur, jamais par l'UI.
--   - passage vers UNDER_REVIEW (première soumission, ou nouvelle soumission après refus/suspension) :
--     la date est (re)posée à l'instant courant ;
--   - un dossier déjà en revue garde sa date d'origine, une nouvelle soumission ne remet pas le compteur à zéro ;
--   - les dossiers déjà en revue avant cette migration n'ont pas de date : la lecture retombe sur
--     updated_at, sans réécriture des lignes existantes.
-- Aucun ledger, aucun solde, aucune donnée de production modifiée par cette migration.
begin;

alter table public.provider_profiles add column review_requested_at timestamptz;

create or replace function private.provider_profile_review_requested_at_v1()
returns trigger
language plpgsql
set search_path = pg_catalog
as $function$
begin
  if new.company_status = 'UNDER_REVIEW' then
    if tg_op = 'UPDATE' and old.company_status = 'UNDER_REVIEW' then
      new.review_requested_at := coalesce(old.review_requested_at, new.review_requested_at, old.updated_at);
    else
      new.review_requested_at := clock_timestamp();
    end if;
  end if;
  return new;
end
$function$;
revoke all on function private.provider_profile_review_requested_at_v1() from public, anon, authenticated, service_role;

create trigger provider_profile_review_requested_at
  before insert or update on public.provider_profiles
  for each row execute function private.provider_profile_review_requested_at_v1();

comment on column public.provider_profiles.review_requested_at is
  'Début de la dernière revue société ; ne compte que lorsque company_status vaut UNDER_REVIEW (null pour les dossiers antérieurs à la colonne).';

notify pgrst, 'reload schema';
commit;
