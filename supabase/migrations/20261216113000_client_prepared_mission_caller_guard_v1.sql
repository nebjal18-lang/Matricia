-- Plan de correction globale 1.5 (audit S4) : create_client_prepared_mission_v1 verrouillait la ligne
-- de n'importe quel contrat (SELECT ... FOR UPDATE, en SECURITY DEFINER donc au-dessus de la RLS)
-- avant que le droit de l'appelant soit vérifié, deux appels plus loin. Un utilisateur connecté
-- quelconque pouvait donc retenir ou attendre le verrou d'un contrat qui n'était pas le sien.
-- Le contrôle (même règle et même erreur que get_client_mission_preparation_v1 : propriétaire ou
-- administrateur client du contrat, MISSION_CREATE_DENIED, 42501) passe maintenant avant le verrou.
-- Une adresse de contrat inconnue reçoit la même erreur : pas d'oracle d'existence.
-- La fonction est corrigée en place ; la migration échoue bruyamment si le texte visé a bougé et
-- ne fait rien si le contrôle est déjà en tête.
begin;
do $migration$
declare
  def text;
  lock_stmt constant text := 'perform 1 from public.contracts where id=p_contract_id for update;';
  guard constant text := 'if auth.uid()is null or not exists(select 1 from public.contracts k where k.id=p_contract_id and private.has_org_role(k.client_organization_id,array[''CLIENT_OWNER'',''CLIENT_ADMIN'']))then raise exception''MISSION_CREATE_DENIED''using errcode=''42501'';end if;';
begin
  def := pg_get_functiondef('public.create_client_prepared_mission_v1(uuid,uuid,text,jsonb,text,uuid)'::regprocedure);
  if position(guard in def) > 0 then
    return;
  end if;
  if position(lock_stmt in def) = 0 then
    raise exception 'CLIENT_PREPARED_MISSION_GUARD_PATCH_TARGET_CHANGED';
  end if;
  execute replace(def, lock_stmt, guard || E'\n ' || lock_stmt);
end
$migration$;
commit;
