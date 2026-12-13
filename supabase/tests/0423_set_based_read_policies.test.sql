begin;
set local search_path=public,private,extensions;
select plan(8);

-- The set-based helpers must return exactly the rows the original per-row predicates accept,
-- for every actor that has an organization membership or a platform role, and for no actor.
create temp table actors as
 select distinct user_id as id from (
  (select user_id from public.organization_memberships where status='ACTIVE' order by user_id limit 25)
  union all (select user_id from public.platform_user_roles where revoked_at is null limit 5)
  union all select null::uuid) a;

select is((select count(*)::int from actors a, lateral (
  (select r.id from public.catalog_releases r where private.can_read_catalog_release(r.id,a.id) except select private.readable_catalog_release_ids_v1(a.id))
  union all
  (select private.readable_catalog_release_ids_v1(a.id) except select r.id from public.catalog_releases r where private.can_read_catalog_release(r.id,a.id))) d),0,
 'readable releases equal private.can_read_catalog_release for every actor');

select is((select count(*)::int from actors a, lateral (
  (select l.id from public.catalog_libraries l where private.has_catalog_library_scope(l.id,a.id) except select private.scoped_catalog_library_ids_v1(a.id))
  union all
  (select private.scoped_catalog_library_ids_v1(a.id) except select l.id from public.catalog_libraries l where private.has_catalog_library_scope(l.id,a.id))) d),0,
 'scoped libraries equal private.has_catalog_library_scope for every actor');

select is((select count(*)::int from actors a, lateral (
  (select f.id from public.franchises f where private.franchise_access(f.id,a.id) except select private.accessible_franchise_ids_v1(a.id))
  union all
  (select private.accessible_franchise_ids_v1(a.id) except select f.id from public.franchises f where private.franchise_access(f.id,a.id))) d),0,
 'accessible franchises equal private.franchise_access for every actor');

select is((select count(*)::int from pg_policy where pg_get_expr(polqual,polrelid) like '%can_read_catalog_release(%' or pg_get_expr(polqual,polrelid) ~ 'has_catalog_library_scope\((library_)?id\)'),0,'no catalogue read policy evaluates the per-row predicates any more');
select is((select count(*)::int from pg_policy where pg_get_expr(polqual,polrelid) ~ '^private\.franchise_access\([a-z_]+\)$'),0,'no plain franchise read policy evaluates franchise_access per row');
select is((select count(*)::int from pg_policy where pg_get_expr(polqual,polrelid) like '%accessible_franchise_ids_v1%'),19,'nineteen franchise read policies use the set, including wizard drafts');
select ok(not has_function_privilege('anon','private.readable_catalog_release_ids_v1(uuid)','EXECUTE') and not has_function_privilege('anon','private.accessible_franchise_ids_v1(uuid)','EXECUTE'),'anonymous callers cannot execute the helpers');
select ok(exists(select 1 from pg_indexes where indexname='catalog_release_items_library_version_idx') and exists(select 1 from pg_indexes where indexname='catalog_release_items_library_object_idx'),'release item lookups are indexed');

select * from finish();
rollback;
