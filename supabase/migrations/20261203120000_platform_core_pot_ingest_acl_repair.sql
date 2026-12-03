-- Reconcile a production history gap: the function body was present, but its
-- EXECUTE grants from the original migration were not. Keep the callable
-- bridge available only to authenticated actors; its internal AAL2 and
-- platform-role checks remain in force.
begin;

revoke all on function public.ingest_platform_core_pot_sources_v1(
  uuid, uuid, bigint, bigint, text, text, uuid
) from public, anon, authenticated, service_role;

grant execute on function public.ingest_platform_core_pot_sources_v1(
  uuid, uuid, bigint, bigint, text, text, uuid
) to authenticated;

notify pgrst, 'reload schema';

commit;
