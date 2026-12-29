-- Les règles de lecture rejouaient la vérification du rôle pour chaque ligne : 260 ms pour 484 documents, et
-- la liste des sous-traitants aurait dépassé le délai maximal d'une requête vers 15 000 documents. La même
-- vérification, identique pour toutes les lignes, est maintenant faite une seule fois par requête, grâce à la
-- sous-requête scalaire. Qui peut lire quoi ne change pas : mêmes fonctions, mêmes rôles, mêmes conditions.

alter policy audit_events_central_read on public.audit_events
  using ((select private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','FINANCE_MANAGER','DISPUTE_MANAGER','READ_ONLY_AUDITOR'])));

alter policy provider_document_families_scoped_read on public.provider_document_families
  using ((select private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','READ_ONLY_AUDITOR']))
    or private.is_active_org_member(provider_organization_id));

alter policy provider_finance_legal_family_read on public.provider_document_families
  using (document_kind = any (array['LEGAL','FISCAL']) and (select private.provider_billing_legal_reviewer_v1()));

alter policy provider_document_versions_scoped_read on public.provider_document_versions
  using ((select private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','READ_ONLY_AUDITOR']))
    or private.is_active_org_member(provider_organization_id));

alter policy provider_finance_legal_version_read on public.provider_document_versions
  using ((select private.provider_billing_legal_reviewer_v1()) and exists (
    select 1 from public.provider_document_families f
    where f.id = provider_document_versions.family_id and f.document_kind = any (array['LEGAL','FISCAL'])));

alter policy provider_document_scan_scoped_read on public.provider_document_scan_jobs
  using ((select private.has_platform_role(array['SUPER_ADMIN','MATRICIA_ADMIN','COMPLIANCE_MANAGER','READ_ONLY_AUDITOR'], auth.uid()))
    or private.is_active_org_member(provider_organization_id, auth.uid()));

alter policy provider_finance_legal_scan_read on public.provider_document_scan_jobs
  using ((select private.provider_billing_legal_reviewer_v1()) and exists (
    select 1 from public.provider_document_versions v
    join public.provider_document_families f on f.id = v.family_id
    where v.storage_object_path = provider_document_scan_jobs.storage_object_path and f.document_kind = any (array['LEGAL','FISCAL'])));
