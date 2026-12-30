// Local fixtures insert contracts with foreign-key triggers off (session_replication_role=replica).
// The quote they name must still exist: one broken link makes every later fixture cleanup fail
// (scripts/p05-e2e/foreign-key-integrity.mjs) and prevents cloning the local database.
import { createHash, randomUUID } from "node:crypto";
import type { TransactionSql } from "postgres";

export type SelectedQuote = {
  quoteVersionId: string;
  clientOrganizationId: string;
  clientUserId: string;
  providerOrganizationId: string;
  providerUserId: string;
  priceMinor: number;
};

/** Inserts a closed request, its consultation and the selected quote, with the given quote version id. */
export async function insertSelectedQuote(tx: TransactionSql, quote: SelectedQuote): Promise<void> {
  const [service] = await tx`select s.id, s.library_id, v.content_hash from public.catalog_services s join public.catalog_service_versions v on v.id=s.current_published_version_id order by s.code limit 1`;
  if (!service) throw new Error("LOCAL_PUBLISHED_SERVICE_REQUIRED");
  const [policy] = await tx`select policy_version from public.matching_policy_versions order by policy_version limit 1`;
  if (!policy) throw new Error("LOCAL_MATCHING_POLICY_REQUIRED");
  const [request, requestVersion, run, candidate, rfq, invitation, quoteId] = Array.from({ length: 7 }, () => randomUUID()) as [string, string, string, string, string, string, string];
  const hash = (part: string) => createHash("sha256").update(`${quote.quoteVersionId}:${part}`).digest("hex");
  await tx`insert into public.service_requests(id,client_organization_id,library_id,service_id,status,created_by)values(${request},${quote.clientOrganizationId},${service.library_id},${service.id},'CONTRACTED',${quote.clientUserId})`;
  await tx`insert into public.service_request_versions(id,request_id,client_organization_id,library_id,version_number,description,urgency,currency_code,required_quote_data,required_fields_complete,catalog_snapshot_hash,questionnaire_snapshot_hash,change_reason,content_hash,created_by)
    values(${requestVersion},${request},${quote.clientOrganizationId},${service.library_id},1,'Besoin de test','NORMAL','MAD','{}',true,${service.content_hash},${hash("questionnaire")},'Donnée de test',${hash("request")},${quote.clientUserId})`;
  await tx`update public.service_requests set current_version_id=${requestVersion} where id=${request}`;
  await tx`insert into public.matching_runs(id,request_id,request_version_id,policy_version,status,target_panel_size,started_by,completed_at)values(${run},${request},${requestVersion},${policy.policy_version},'COMPLETED',1,${quote.clientUserId},now())`;
  await tx`insert into public.matching_candidates(id,matching_run_id,provider_organization_id,eligible,score_basis_points,score_explanation,rotation_component)values(${candidate},${run},${quote.providerOrganizationId},true,9000,'{}',0)`;
  await tx`insert into public.rfqs(id,request_id,request_version_id,matching_run_id,status,deadline,confidentiality_settings,invited_count,opened_by,closed_at)
    values(${rfq},${request},${requestVersion},${run},'CLOSED',now()+interval '30 days','{"mask_direct_contacts":true,"competitor_offers_visible":false}',1,${quote.clientUserId},now())`;
  await tx`insert into public.rfq_providers(id,rfq_id,provider_organization_id,matching_candidate_id,status,responded_at)values(${invitation},${rfq},${quote.providerOrganizationId},${candidate},'ACCEPTED',now())`;
  await tx`insert into public.quotes(id,rfq_id,rfq_provider_id,provider_organization_id,status,created_by)values(${quoteId},${rfq},${invitation},${quote.providerOrganizationId},'SUBMITTED',${quote.providerUserId})`;
  await tx`insert into public.quote_versions(id,quote_id,rfq_id,provider_organization_id,version_number,lifecycle_status,change_reason,currency,solution_fr,deliverables,warranty_fr,correction_terms_fr,proposed_start_date,duration_days,valid_until,subtotal_minor,tax_minor,total_minor,recurring_subtotal_minor,calculation_basis,content_hash,submitted_at,created_by)
    values(${quote.quoteVersionId},${quoteId},${rfq},${quote.providerOrganizationId},1,'SUBMITTED','Donnée de test','MAD','Solution de test',${tx.json(["Livrable de test"])},'Garantie de test','Corrections de test',current_date+7,10,now()+interval '30 days',${quote.priceMinor},0,${quote.priceMinor},0,${tx.json({ fixture: "local" })},${hash("quote")},now(),${quote.providerUserId})`;
  await tx`update public.quotes set current_version_id=${quote.quoteVersionId},selected_version_id=${quote.quoteVersionId},status='SELECTED' where id=${quoteId}`;
}
