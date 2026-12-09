-- Lecture seule. Vérifie si des fonctions ont été créées depuis des fichiers en CRLF (Windows,
-- core.autocrlf=true). Dans ce cas, les migrations qui corrigent un corps de fonction par
-- replace(definition, E'...\n...') n'ont rien remplacé, sans erreur.
-- À exécuter dans l'éditeur SQL Supabase. Ne modifie rien : la transaction est annulée à la fin.

begin transaction read only;

-- 1. Nombre de fonctions dont le corps contient un retour chariot (CR).
select n.nspname as schema, count(*) as fonctions_avec_cr
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private') and position(E'\r' in p.prosrc) > 0
group by n.nspname
order by n.nspname;

-- 2. Correctif connu (20261031241200_admin_canonical_organization_identity) :
--    une re-validation ne doit pas émettre un second TrialStartedV1.
--    Attendu : correctif_applique = true.
select p.oid::regprocedure as fonction,
       p.prosrc like '%''VERIFIED''and v_trial_created%' as correctif_applique
from pg_proc p
where p.proname = 'decide_client_compliance';

-- 3. Organisations ayant reçu plus d'un TrialStartedV1 (effet du correctif manquant).
select count(*) as organisations_avec_plusieurs_trial_started
from (
  select organization_id
  from public.event_outbox
  where event_type = 'TrialStartedV1'
  group by organization_id
  having count(*) > 1
) doublons;

rollback;
