-- Compteurs réseau de la checklist « Prêt à lancer ? » de l'accueil admin.
-- Remplace le calcul côté UI limité aux 50 organisations de la page de supervision.
-- Exclut les organisations archivées ou suspendues et les organisations de test/démo.

-- Reprend les règles de nom de selectable-organizations.ts / directory-presentation.ts
-- (isAdminLabOrganizationName). Toute évolution doit être faite des deux côtés.
create function private.organization_is_fixture_name_v1(p_name text,p_legal_name text)returns boolean
language sql immutable set search_path=pg_catalog as $$
 select exists(
  select 1 from unnest(array[coalesce(btrim(p_name),''),coalesce(btrim(p_legal_name),'')])v(value)
  where v.value<>'' and(
   v.value~*'^lot ?[0-9]+\M'
   or v.value~*'^test\M'
   or v.value~*'\mtest +local\M'
   or v.value~*'^gm[0-9]+ +local\M'
   or v.value~*'\mrecette +locale\M'
   or v.value~*'\msynth[eé]tique\M'
   or v.value~*'^p[0-9]{2} +(r[oô]les|e2e)\M'
   or v.value~*'^p[0-9]{2} +provider\M'
   or(v.value~*'\m[0-9a-f]{12,32}\M' and (regexp_match(v.value,'[0-9a-f]{12,32}','i'))[1]~'[0-9]' and (regexp_match(v.value,'[0-9a-f]{12,32}','i'))[1]~*'[a-f]')
   or v.value~*'\me2e\M'
   or v.value~*'p0[0-9][ _-]?e2e'
   or v.value~*'^(p[0-9]{2}( +[[:alnum:]]+)?|client +test( +[[:alnum:]]+)?|عميل +اختبار( +[[:alnum:]]+)?)$'
   or v.value~*'\m(démo|demo)\M'
   or v.value~*'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
   or v.value~*'^prestataire *[-–] *biblioth'
   or v.value~*'\mbiblioth[eè]que concurrence\M'
  ))
  or(coalesce(btrim(p_name),'')~*'^p[0-9]{2}\M' and(coalesce(p_name,'')||' '||coalesce(p_legal_name,''))~*'provider +cible|cible +provider|fixture|seed')
$$;
revoke all on function private.organization_is_fixture_name_v1(text,text)from public,anon,authenticated,service_role;

create function public.get_admin_network_readiness_counts_v1()returns jsonb
language plpgsql stable security definer set search_path=pg_catalog,public,private as $$
declare
 actor uuid:=auth.uid();
 result jsonb;
begin
 if actor is null or coalesce(auth.jwt()->>'aal','')<>'aal2' or not private.has_platform_role(
  array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','FINANCE_MANAGER','DISPUTE_MANAGER','LIBRARY_MANAGER','READ_ONLY_AUDITOR'],actor)
 then
  raise exception 'ADMIN_NETWORK_READINESS_DENIED' using errcode='42501';
 end if;
 with live as(
  select o.id,o.status,private.administration_organization_roles_v1(o.id)roles
  from public.organizations o
  where o.status in('PENDING','ACTIVE')and not private.organization_is_fixture_name_v1(o.display_name,o.legal_name)
 )
 select jsonb_build_object(
  'active_franchises',count(*)filter(where 'FRANCHISE'=any(roles)and status='ACTIVE'),
  'clients',count(*)filter(where 'CLIENT'=any(roles)),
  'providers',count(*)filter(where 'PROVIDER'=any(roles)),
  'verified_clients',count(*)filter(where 'CLIENT'=any(roles)and exists(select 1 from public.client_compliance_cases c where c.organization_id=live.id and c.status='VERIFIED')),
  'verified_providers',count(*)filter(where 'PROVIDER'=any(roles)and private.provider_current_identity_is_verified_v1(live.id)))
 into result from live;
 return result;
end;
$$;
revoke all on function public.get_admin_network_readiness_counts_v1()from public,anon,service_role;
grant execute on function public.get_admin_network_readiness_counts_v1()to authenticated;
