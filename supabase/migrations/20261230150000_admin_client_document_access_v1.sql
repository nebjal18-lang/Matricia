-- The people who decide on a client document could never open it: authorize_client_bound_document only
-- knows the client's own roles, and only documents that are already verified. A reviewer had to decide blind.
--
-- This is a separate grant, so the client rule stays exactly as it was:
--   * same platform roles as review_client_compliance_document (strong authentication included in the helper);
--   * only a file whose latest scan is clean and matches the declared content;
--   * every opening leaves an audit event, distinct from the client's own downloads.
create or replace function public.authorize_admin_client_document_v1(p_document_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private, extensions
as $$
declare
  v_actor uuid := auth.uid();
  v_document public.client_compliance_documents%rowtype;
begin
  if v_actor is null then raise exception 'UNAUTHENTICATED' using errcode = '42501'; end if;
  if not private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER'], v_actor) then
    raise exception 'CLIENT_DOCUMENT_DENIED' using errcode = '42501';
  end if;
  select d.* into v_document
  from public.client_compliance_documents d
  where d.id = p_document_id
    and d.scan_status = 'CLEAN'
    and exists (
      select 1 from private.client_document_scan_results scan
      where scan.id = d.current_scan_result_id
        and scan.document_id = d.id
        and scan.organization_id = d.organization_id
        and scan.result = 'CLEAN'
        and scan.computed_sha256 = d.declared_sha256
    );
  if not found then raise exception 'CLIENT_DOCUMENT_DENIED' using errcode = '42501'; end if;
  insert into public.audit_events(
    organization_id, actor_user_id, actor_type, action, resource_type,
    resource_id, correlation_id, metadata, event_hash
  ) values (
    v_document.organization_id, v_actor, 'USER', 'client.document.opened_by_reviewer',
    'client_compliance_document', v_document.id::text, extensions.gen_random_uuid(),
    jsonb_build_object('document_version', v_document.version, 'document_status', v_document.status), repeat('0', 64)
  );
  return jsonb_build_object(
    'outcome', 'CLIENT_DOCUMENT_AUTHORIZED',
    'document_id', v_document.id,
    'bucket', v_document.storage_bucket,
    'object_path', v_document.storage_object_path,
    'file_name', v_document.original_file_name,
    'mime_type', v_document.declared_mime_type,
    'size_bytes', v_document.declared_size_bytes
  );
end;
$$;

revoke all on function public.authorize_admin_client_document_v1(uuid) from public, anon;
grant execute on function public.authorize_admin_client_document_v1(uuid) to authenticated, service_role;
comment on function public.authorize_admin_client_document_v1(uuid) is
  'Opens one scanned client document for the platform roles that review it; audited, never used for tenant access.';
