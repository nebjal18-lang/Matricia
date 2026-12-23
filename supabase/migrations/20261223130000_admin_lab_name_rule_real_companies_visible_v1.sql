-- Une entreprise réelle n'est jamais masquée des files d'administration à cause de son nom.
-- L'ancienne règle écartait « Demo Conseil SARL », « Client Test Maroc » ou « P12 Logistique » :
-- elles ne pouvaient jamais être validées. Seuls restent reconnus les identifiants techniques,
-- les libellés exacts des jeux de recette et la marque de la plateforme accompagnée de
-- « démo / test / recette / validation ». Même règle que isTestOrganizationName côté application.
begin;

create or replace function public.admin_lab_organization_name_v1(p_name text)
returns boolean
language sql
immutable
parallel safe
set search_path = pg_catalog, public
as $$
  select coalesce(
    nullif(btrim(p_name), '') is not null
    and (
      btrim(p_name) ~* '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
      or btrim(p_name) ~* '\y(?=[0-9a-f]*[0-9])(?=[0-9a-f]*[a-f])[0-9a-f]{12,32}\y'
      or btrim(p_name) ~* '^p[0-9]{2}([[:space:]]+[a-z])?$'
      or btrim(p_name) ~* '^p[0-9]{2}[[:space:]]+(r[oô]les|e2e)(?![[:alpha:]])'
      or btrim(p_name) ~* '^p[0-9]{2}(?![[:alpha:]]).*(provider[[:space:]]+cible|cible[[:space:]]+provider|fixture|seed)'
      or btrim(p_name) ~* '^(client[[:space:]]+test|عميل[[:space:]]+اختبار)([[:space:]]+[a-z0-9])?$'
      or btrim(p_name) ~* '^test[[:space:]]+local(?![[:alpha:]])'
      or btrim(p_name) ~* '(^|[^[:alpha:]])recette[[:space:]]+locale(?![[:alpha:]])'
      or btrim(p_name) ~* '^demo[[:space:]]+(client|provider)(?![[:alpha:]]).*[^[:alpha:]]film(?![[:alpha:]])'
      or btrim(p_name) ~* '^comparatif[[:space:]]+d[eé]mo(?![[:alpha:]])'
      or btrim(p_name) ~* '^prestataire[[:space:]]*[-–][[:space:]]*biblioth'
      or btrim(p_name) ~* '(^|[^[:alpha:]])biblioth[eè]que[[:space:]]+concurrence(?![[:alpha:]])'
      or (
        btrim(p_name) ~* '(^|[^[:alpha:]])matricia(?![[:alpha:]])'
        and btrim(p_name) ~* '(^|[^[:alpha:]])(d[eé]mo|test|recette|validation)(?![[:alpha:]])'
      )
    ),
    false
  );
$$;

commit;
