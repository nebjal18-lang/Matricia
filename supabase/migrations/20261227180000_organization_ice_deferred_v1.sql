-- ICE deferred to the compliance file (decision of 2026-12-27).
-- An organization may now be created without an ICE. The ICE stays required to
-- save the compliance profile (ACTIVE_ICE_REQUIRED) and must be VERIFIED before
-- the compliance case is verified, so it is still in place before any contract
-- or payment. When an ICE is given at creation, the collision rule is unchanged:
-- an existing ICE turns the request into a join request, never into ownership.
begin;

do $$declare definition text;begin
 select pg_get_functiondef('public.create_or_request_organization(text,text,text,text,text,uuid)'::regprocedure)into definition;
 definition:=replace(definition,chr(13),'');
 if strpos(definition,'  v_ice:=private.normalize_ice(p_ice);'||chr(10)||'  if length(v_ice) not between 8 and 32 then')=0
  or strpos(definition,'perform pg_advisory_xact_lock(hashtextextended(''identity.ice.''||v_ice,0));')=0
  or strpos(definition,'    insert into public.organization_identifiers(organization_id,identifier_type,normalized_value,verification_status,is_active) values(v_org,''ICE'',v_ice,''PENDING'',true);')=0
 then raise exception'ORGANIZATION_ICE_DEFERRED_PATCH_TARGET_MISSING';end if;
 definition:=replace(definition,
  '  v_ice:=private.normalize_ice(p_ice);'||chr(10)||'  if length(v_ice) not between 8 and 32 then',
  '  v_ice:=nullif(private.normalize_ice(p_ice),'''');'||chr(10)||'  if v_ice is not null and length(v_ice) not between 8 and 32 then');
 definition:=replace(definition,
  'perform pg_advisory_xact_lock(hashtextextended(''identity.ice.''||v_ice,0));',
  'perform pg_advisory_xact_lock(hashtextextended(coalesce(''identity.ice.''||v_ice,''identity.actor.''||v_actor::text),0));');
 definition:=replace(definition,
  '    insert into public.organization_identifiers(organization_id,identifier_type,normalized_value,verification_status,is_active) values(v_org,''ICE'',v_ice,''PENDING'',true);',
  '    if v_ice is not null then insert into public.organization_identifiers(organization_id,identifier_type,normalized_value,verification_status,is_active) values(v_org,''ICE'',v_ice,''PENDING'',true);end if;');
 execute definition;
end$$;

-- Self-service: an owner or manager records the ICE of an organization that has none.
create function public.register_organization_ice_v1(p_organization_id uuid,p_ice text,p_correlation_id uuid default extensions.gen_random_uuid())
returns jsonb language plpgsql security definer set search_path=pg_catalog,extensions,private as $$
declare actor uuid:=auth.uid();ice text;current_ice text;org public.organizations%rowtype;
begin
 if actor is null then raise exception'UNAUTHENTICATED'using errcode='42501';end if;
 if p_organization_id is null or p_correlation_id is null then raise exception'INVALID_REQUEST'using errcode='22023';end if;
 ice:=nullif(private.normalize_ice(p_ice),'');
 if ice is null or length(ice)not between 8 and 32 then raise exception'INVALID_ICE'using errcode='22023';end if;
 if not private.has_org_role(p_organization_id,array['CLIENT_OWNER','CLIENT_ADMIN','PROVIDER_OWNER','PROVIDER_MANAGER','FRANCHISE_OWNER','FRANCHISE_MANAGER'],actor)then raise exception'FORBIDDEN'using errcode='42501';end if;
 select*into org from public.organizations where id=p_organization_id and status not in('SUSPENDED','ARCHIVED')for update;
 if not found then raise exception'ORGANIZATION_NOT_ELIGIBLE'using errcode='55000';end if;
 perform pg_advisory_xact_lock(hashtextextended('identity.ice.'||ice,0));
 select normalized_value::text into current_ice from public.organization_identifiers where organization_id=org.id and identifier_type='ICE'and is_active;
 if current_ice=ice then return jsonb_build_object('outcome','ICE_ALREADY_REGISTERED','organization_id',org.id);end if;
 if current_ice is not null then raise exception'ICE_CHANGE_REQUIRES_REVIEW'using errcode='55000';end if;
 if exists(select 1 from public.organization_identifiers where identifier_type='ICE'and is_active and normalized_value=ice)then raise exception'ORGANIZATION_ICE_ALREADY_EXISTS'using errcode='23505';end if;
 insert into public.organization_identifiers(organization_id,identifier_type,normalized_value,verification_status,is_active)values(org.id,'ICE',ice,'PENDING',true);
 insert into public.audit_events(organization_id,actor_user_id,actor_type,action,resource_type,resource_id,correlation_id,metadata,previous_hash,event_hash)
  values(org.id,actor,'USER','organization.ice.registered','organization',org.id::text,p_correlation_id,jsonb_build_object('ice_hash',encode(extensions.digest(ice,'sha256'),'hex')),null,repeat('0',64));
 insert into public.event_outbox(organization_id,aggregate_type,aggregate_id,event_type,correlation_id,payload)
  values(org.id,'organization',org.id::text,'OrganizationIceRegisteredV1',p_correlation_id,jsonb_build_object('organization_id',org.id));
 return jsonb_build_object('outcome','ICE_REGISTERED','organization_id',org.id);
end$$;
revoke all on function public.register_organization_ice_v1(uuid,text,uuid)from public,anon,authenticated,service_role;
grant execute on function public.register_organization_ice_v1(uuid,text,uuid)to authenticated;

notify pgrst,'reload schema';
commit;
