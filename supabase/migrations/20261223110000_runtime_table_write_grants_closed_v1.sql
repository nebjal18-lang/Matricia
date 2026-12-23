-- Ces quatre tables de configuration gouvernée gardaient des droits d'écriture pour les rôles d'exécution.
-- La RLS bloque INSERT, UPDATE et DELETE, mais TRUNCATE ne passe pas par la RLS.
-- Les écritures légitimes passent par des fonctions SECURITY DEFINER, qui ne dépendent pas de ces droits.
revoke insert, update, delete, truncate, references, trigger
  on public.credit_pack_definitions,
     public.credit_pack_versions,
     public.credit_promotion_versions,
     public.platform_parameter_versions
  from public, anon, authenticated;
