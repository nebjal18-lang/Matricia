-- Franchise read performance: 18 read policies called private.franchise_access()
-- once per row (about 0.9 ms each, 300 ms to read the 327 franchises). The same
-- rule is now evaluated once per statement as a set. Platform roles see every
-- franchise exactly as before; otherwise only franchises operated by one of the
-- actor's active organizations can satisfy has_franchise_role, and each of
-- them is still checked with the original private.franchise_access().
begin;

create function private.accessible_franchise_ids_v1(p_actor uuid default auth.uid()) returns setof uuid
language sql stable security definer set search_path=pg_catalog,private as $$
 select f.id from public.franchises f
 where p_actor is not null and private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','FINANCE_MANAGER','LIBRARY_MANAGER','READ_ONLY_AUDITOR'],p_actor)
 union
 select f.id from public.franchises f
 join public.organization_memberships m on m.organization_id=f.operator_organization_id and m.user_id=p_actor and m.status='ACTIVE'
 where private.franchise_access(f.id,p_actor)
$$;
revoke all on function private.accessible_franchise_ids_v1(uuid) from public,anon,service_role;
grant execute on function private.accessible_franchise_ids_v1(uuid) to authenticated;

alter policy franchise_approval_requests_scoped_read on public.franchise_approval_requests using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_catalog_evidence_scoped_read on public.franchise_catalog_change_evidence using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_conflicts_scoped_read on public.franchise_conflict_disclosures using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_plans_scoped_read on public.franchise_corrective_plan_versions using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_favoritism_scoped_read on public.franchise_favoritism_reviews using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_followup_job_scoped_read on public.franchise_followup_jobs using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_followup_policy_scoped_read on public.franchise_followup_policy_versions using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_followup_preference_scoped_read on public.franchise_followup_preference_versions using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_governance_events_scoped_read on public.franchise_governance_events using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_evidence_scoped_read on public.franchise_governance_evidence using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_invitations_scoped_read on public.franchise_invitations using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_mandates_scoped_read on public.franchise_mandate_versions using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_network_invitations_read on public.franchise_network_invitations using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_alerts_scoped_read on public.franchise_performance_alerts using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_objectives_scoped_read on public.franchise_performance_objective_versions using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_scores_scoped_read on public.franchise_performance_score_snapshots using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchise_territories_scoped_read on public.franchise_territory_versions using (franchise_id = any(array(select private.accessible_franchise_ids_v1())));
alter policy franchises_scoped_read on public.franchises using (id = any(array(select private.accessible_franchise_ids_v1())));

commit;
