-- A contract version can only produce its unsigned source document when its
-- content hash is canonical (private.recompute_signature_document_version_hash_v1).
-- Legacy or directly inserted versions are refused by the download endpoint with
-- SIGNATURE_CANONICAL_DOCUMENT_SOURCE_REQUIRED. This read lets the interface offer
-- the download only when it can succeed. It reveals nothing beyond a boolean, and
-- only for versions of contracts the caller is already a party to.
begin;

create or replace function public.contract_signature_source_availability_v1(
  p_contract_version_ids uuid[]
)
returns table(contract_version_id uuid, available boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select v.id,
         private.recompute_signature_document_version_hash_v1(v.id) is not null
  from (select distinct requested.id
        from unnest(coalesce(p_contract_version_ids, '{}'::uuid[])) as requested(id)
        limit 200) as ids
  join public.contract_versions v on v.id = ids.id
  where auth.uid() is not null
    and private.contract_party_access(v.contract_id, auth.uid());
$$;

comment on function public.contract_signature_source_availability_v1(uuid[]) is
  'Per contract version the caller can read: whether its canonical source document can be produced. At most 200 ids.';

revoke all on function public.contract_signature_source_availability_v1(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.contract_signature_source_availability_v1(uuid[]) to authenticated;

notify pgrst, 'reload schema';

commit;
