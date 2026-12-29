-- Suite de 20261225130000 : les autres règles de lecture rejouaient elles aussi la vérification du rôle
-- plateforme pour chaque ligne (environ 1 ms par ligne sur les devis et les questionnaires). Quand les
-- arguments sont des constantes (liste de rôles, utilisateur courant), le résultat est le même pour toutes les
-- lignes : l'appel passe dans une sous-requête scalaire, évaluée une seule fois par requête. Qui peut lire
-- quoi ne change pas. Seules les règles de lecture sont concernées ; un appel qui dépend d'une colonne de la
-- ligne est laissé tel quel.

do $migration$
declare
  policy_row record;
  rewritten text;
  previous_path text := current_setting('search_path');
begin
  -- Chemin vide : la règle est relue et réécrite avec tous les noms qualifiés.
  perform set_config('search_path', '', true);
  for policy_row in
    select tablename, policyname, qual from pg_catalog.pg_policies
    where schemaname = 'public' and cmd = 'SELECT' and qual ~ 'private\.has_platform_role\(ARRAY'
  loop
    -- Les appels déjà placés dans une sous-requête sont mis de côté pour ne pas être enveloppés deux fois.
    rewritten := replace(policy_row.qual, 'SELECT private.has_platform_role(', 'SELECT {déjà}(');
    rewritten := regexp_replace(rewritten,
      'private\.has_platform_role\((ARRAY\[[^\]]*\](, (auth\.uid\(\)|\( SELECT auth\.uid\(\) AS uid\)))?)\)',
      '( SELECT private.has_platform_role(\1))', 'g');
    rewritten := replace(rewritten, 'SELECT {déjà}(', 'SELECT private.has_platform_role(');
    if rewritten <> policy_row.qual then
      execute format('alter policy %I on public.%I using (%s)', policy_row.policyname, policy_row.tablename, rewritten);
    end if;
  end loop;
  perform set_config('search_path', previous_path, true);
end
$migration$;
