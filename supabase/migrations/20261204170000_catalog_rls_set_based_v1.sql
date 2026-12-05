-- Catalogue read performance: the read policies evaluated
-- private.can_read_catalog_release() once per catalog_release_items row and
-- private.has_catalog_library_scope() once per catalog row (about 2 s to read
-- 478 service versions). Both predicates are now computed once per statement
-- as sets, with exactly the same rules, and the policies test membership.
begin;

-- Same rule as private.can_read_catalog_release, evaluated for every release at once.
create function private.readable_catalog_release_ids_v1(p_actor_id uuid default auth.uid()) returns setof uuid
language sql stable security definer set search_path=pg_catalog as $$
 select r.id from public.catalog_releases r
 where r.status='PUBLISHED'
   and statement_timestamp()>=r.effective_from and (r.effective_until is null or statement_timestamp()<r.effective_until)
   and ((r.audience->>'kind'='PUBLIC') or (r.audience->>'kind'='ORGANIZATIONS' and exists(
     select 1 from public.organization_memberships m join public.organizations o on o.id=m.organization_id and o.status='ACTIVE'
     where m.user_id=p_actor_id and m.status='ACTIVE'
       and coalesce(r.audience->'organization_ids','[]'::jsonb) ? m.organization_id::text)))
$$;

-- Libraries for which private.has_catalog_library_scope(library, actor) holds.
-- The platform branch of has_library_permission does not depend on the library,
-- so it is evaluated once; otherwise only libraries the actor can possibly be
-- scoped to (mandates of the actor's organizations, active franchises) are
-- checked with the original predicate.
create function private.scoped_catalog_library_ids_v1(p_actor_id uuid default auth.uid()) returns setof uuid
language sql stable security definer set search_path=pg_catalog,public,private as $$
 with platform as (
  select exists(select 1 from public.platform_user_roles r join public.catalog_permission_policies p on p.role_code=r.role_code
   where r.user_id=p_actor_id and r.revoked_at is null and private.has_platform_role(array[r.role_code],p_actor_id)
     and p.permission_code='CATALOG_VIEW_DRAFT' and p.active and statement_timestamp()>=p.valid_from and(p.valid_until is null or statement_timestamp()<p.valid_until)) as allowed
 )
 select l.id from public.catalog_libraries l, platform where p_actor_id is not null and platform.allowed
 union
 select candidate.library_id from (
  select x.library_id from public.catalog_library_mandates x
  join public.organization_memberships m on m.organization_id=x.organization_id and m.user_id=p_actor_id and m.status='ACTIVE'
  union
  select f.library_id from public.franchises f where f.status='ACTIVE' and f.library_id is not null
 ) candidate
 where p_actor_id is not null and candidate.library_id is not null and private.has_catalog_library_scope(candidate.library_id,p_actor_id)
$$;

revoke all on function private.readable_catalog_release_ids_v1(uuid),private.scoped_catalog_library_ids_v1(uuid) from public,anon,service_role;
grant execute on function private.readable_catalog_release_ids_v1(uuid),private.scoped_catalog_library_ids_v1(uuid) to authenticated;

create index if not exists catalog_release_items_library_version_idx on public.catalog_release_items(library_id,version_id);
create index if not exists catalog_release_items_library_object_idx on public.catalog_release_items(library_id,object_type,object_id);

alter policy catalog_approvals_read on public.catalog_approvals using (library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_changes_read on public.catalog_change_requests using (library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_libraries_read on public.catalog_libraries using (current_release_id = any(array(select private.readable_catalog_release_ids_v1())) or id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_release_items_read on public.catalog_release_items using (release_id = any(array(select private.readable_catalog_release_ids_v1())) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_releases_read on public.catalog_releases using (id = any(array(select private.readable_catalog_release_ids_v1())) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));

alter policy catalog_categories_read on public.catalog_categories using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_categories.library_id and i.object_type='CATEGORY' and i.object_id=catalog_categories.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_subcategories_read on public.catalog_subcategories using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_subcategories.library_id and i.object_type='SUBCATEGORY' and i.object_id=catalog_subcategories.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_services_read on public.catalog_services using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_services.library_id and i.object_type='SERVICE' and i.object_id=catalog_services.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_links_read on public.catalog_service_subcategory_links using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_service_subcategory_links.library_id and i.object_type='SERVICE_SUBCATEGORY_LINK' and i.object_id=catalog_service_subcategory_links.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));

alter policy catalog_category_versions_read on public.catalog_category_versions using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_category_versions.library_id and i.version_id=catalog_category_versions.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_library_versions_read on public.catalog_library_versions using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_library_versions.library_id and i.version_id=catalog_library_versions.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_subcategory_versions_read on public.catalog_subcategory_versions using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_subcategory_versions.library_id and i.version_id=catalog_subcategory_versions.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_service_versions_read on public.catalog_service_versions using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_service_versions.library_id and i.version_id=catalog_service_versions.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));
alter policy catalog_link_versions_read on public.catalog_service_subcategory_link_versions using (exists(select 1 from public.catalog_release_items i where i.library_id=catalog_service_subcategory_link_versions.library_id and i.version_id=catalog_service_subcategory_link_versions.id and i.release_id = any(array(select private.readable_catalog_release_ids_v1()))) or library_id = any(array(select private.scoped_catalog_library_ids_v1())));

commit;
