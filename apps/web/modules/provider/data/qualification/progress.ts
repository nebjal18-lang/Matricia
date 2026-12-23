/**
 * Single, coherent provider folder state computed from data (never in the UI).
 *
 * Rules (PROVIDER_SPACE_CONTENT_ANALYSIS_2026-12-04 §1.5, §2.14, §3.2):
 * - the folder is "under_review" only when every qualification step is done;
 *   an incomplete folder is always "incomplete", whatever the stored status;
 * - the company step is done once the legal identity was sent for review or is
 *   verified: a saved but unsent identity is still the provider's turn;
 * - a questionnaire step is done when a session was submitted, or when none is
 *   published for the declared services; without any service it stays open,
 *   because the services decide which questionnaire applies;
 * - an unsigned partner contract with running missions is reported as
 *   "required_for_new" (missions continue, new consultations wait), never as a
 *   blanket block that contradicts the missions list;
 * - no declared service while missions run is reported as "declare_from_missions".
 */

export type ProviderQualificationStepId = "company" | "services" | "documents" | "questionnaire" | "capacity" | "contract";

export type ProviderQualificationStep = { id: ProviderQualificationStepId; done: boolean };

export type ProviderFolderState = "incomplete" | "under_review" | "information_required" | "qualified" | "restricted";

export type ProviderPartnerContractState = "signed" | "pending" | "to_sign" | "required_for_new" | "expired";

export type ProviderServicesState = "declared" | "none" | "declare_from_missions";

/** Legal identity as the provider left it: "saved" is filled in but not sent to Matricia. */
export type ProviderIdentityProgress = "missing" | "saved" | "submitted" | "verified";

export type ProviderQualificationProgressInput = {
  profileExists: boolean;
  /** Unknown (null or absent) for members who may not read the legal identity: the profile decides. */
  identity?: ProviderIdentityProgress | null | undefined;
  overallStatus: string | null;
  serviceCount: number;
  /** Declared intervention regions; the matching excludes a provider without any (audit PR-6). Unknown when absent. */
  regionCount?: number | null | undefined;
  documentCount: number;
  requiredDocumentsComplete?: boolean | undefined;
  capacityDeclared: boolean;
  questionnaire: { published: number; submitted: number } | null;
  partnerContractStatus: string | null;
  activeMissions: number;
};

export type ProviderQualificationProgress = {
  steps: ProviderQualificationStep[];
  completed: number;
  total: number;
  percent: number;
  nextStep: ProviderQualificationStepId | null;
  folderState: ProviderFolderState;
  partnerContract: ProviderPartnerContractState;
  services: ProviderServicesState;
};

const RESTRICTED = new Set(["SUSPENDED", "TERMINATED", "FINANCIAL_RESTRICTED", "QUALITY_RESTRICTED", "COMPLIANCE_RESTRICTED"]);
const QUALIFIED = new Set(["ACTIVE", "PARTIALLY_QUALIFIED", "APPROVED", "CONDITIONAL"]);

export function computeProviderQualificationProgress(input: ProviderQualificationProgressInput): ProviderQualificationProgress {
  const documentsDone = input.requiredDocumentsComplete ?? input.documentCount > 0;
  // The questionnaire depends on the declared services: never "done" before a service exists.
  // With a service, nothing published means nothing required (same condition as the questionnaire panel).
  const questionnaireDone = (input.questionnaire?.submitted ?? 0) > 0
    || (input.serviceCount > 0 && (input.questionnaire === null || input.questionnaire.published === 0));
  const companyDone = input.profileExists && (input.identity == null || input.identity === "submitted" || input.identity === "verified");
  const steps: ProviderQualificationStep[] = [
    { id: "company", done: companyDone },
    // A service without any intervention region never receives a request: both are needed.
    { id: "services", done: input.serviceCount > 0 && (input.regionCount === null || input.regionCount === undefined || input.regionCount > 0) },
    { id: "documents", done: documentsDone },
    { id: "questionnaire", done: questionnaireDone },
    { id: "capacity", done: input.serviceCount > 0 && input.capacityDeclared },
    // The partner contract also gates new consultations, so it counts as a step.
    { id: "contract", done: (input.partnerContractStatus ?? "") === "SIGNED" },
  ];
  // A saved identity can only be sent with the required documents: ask for them first.
  const waitsForDocuments = !companyDone && input.profileExists && input.identity === "saved" && !documentsDone;
  const nextStep = waitsForDocuments ? "documents" : steps.find((step) => !step.done)?.id ?? null;
  const completed = steps.filter((step) => step.done).length;
  const total = steps.length;
  const status = input.overallStatus ?? "";
  let folderState: ProviderFolderState;
  if (RESTRICTED.has(status)) folderState = "restricted";
  else if (QUALIFIED.has(status)) folderState = "qualified";
  else if (completed < total) folderState = "incomplete";
  else if (status === "INFORMATION_REQUIRED") folderState = "information_required";
  else folderState = "under_review";

  const contract = input.partnerContractStatus ?? "NOT_SIGNED";
  let partnerContract: ProviderPartnerContractState;
  if (contract === "SIGNED") partnerContract = "signed";
  else if (contract === "PENDING") partnerContract = "pending";
  else if (contract === "EXPIRED" || contract === "TERMINATED") partnerContract = "expired";
  else partnerContract = input.activeMissions > 0 ? "required_for_new" : "to_sign";

  const services: ProviderServicesState = input.serviceCount > 0 ? "declared" : input.activeMissions > 0 ? "declare_from_missions" : "none";

  return {
    steps,
    completed,
    total,
    percent: Math.round((completed / total) * 100),
    nextStep,
    folderState,
    partnerContract,
    services,
  };
}
