/**
 * Single, coherent provider folder state computed from data (never in the UI).
 *
 * Rules (PROVIDER_SPACE_CONTENT_ANALYSIS_2026-12-04 §1.5, §2.14, §3.2):
 * - the folder is "under_review" only when every qualification step is done;
 *   an incomplete folder is always "incomplete", whatever the stored status;
 * - a questionnaire step is done when no questionnaire is required (none
 *   published for the provider's services, the same condition the questionnaire
 *   panel shows as "Aucun questionnaire requis"), or when a session was submitted;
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

export type ProviderQualificationProgressInput = {
  profileExists: boolean;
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
  // Same condition as the questionnaire panel: nothing published means nothing required, so nothing to fill.
  const questionnaireDone = input.questionnaire === null || input.questionnaire.published === 0 || input.questionnaire.submitted > 0;
  const steps: ProviderQualificationStep[] = [
    { id: "company", done: input.profileExists },
    // A service without any intervention region never receives a request: both are needed.
    { id: "services", done: input.serviceCount > 0 && (input.regionCount === null || input.regionCount === undefined || input.regionCount > 0) },
    { id: "documents", done: documentsDone },
    { id: "questionnaire", done: questionnaireDone },
    { id: "capacity", done: input.serviceCount > 0 && input.capacityDeclared },
    // The partner contract also gates new consultations, so it counts as a step.
    { id: "contract", done: (input.partnerContractStatus ?? "") === "SIGNED" },
  ];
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
    nextStep: steps.find((step) => !step.done)?.id ?? null,
    folderState,
    partnerContract,
    services,
  };
}
