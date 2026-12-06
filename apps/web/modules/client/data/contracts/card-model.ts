import type { ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";

type Contract = ContractMissionDashboard["contracts"][number];
type Mission = ContractMissionDashboard["missions"][number];

const OPEN_MILESTONES = new Set(["PENDING", "IN_PROGRESS", "SUBMITTED"]);

export type ContractCardModel = {
  title: string;
  providerName: string | null;
  nextDue: { title: string; dueAt: string } | null;
};

/** Business-facing summary of a contract card: object, provider and next due milestone. Never exposes identifiers. */
export function toContractCard(contract: Contract, mission: Mission | undefined, locale: "fr" | "ar"): ContractCardModel {
  const providerName = contract.providerOrganizationName?.trim() || null;
  const deliverable = contract.items.find((item) => item.type === "DELIVERABLE");
  const deliverableLabel = deliverable?.label.trim() ?? "";
  const title = contract.title?.trim()
    || mission?.title?.trim()
    || deliverableLabel
    || (providerName
      ? (locale === "ar" ? `عقد مع ${providerName}` : `Contrat avec ${providerName}`)
      : (locale === "ar" ? "عقد خدمة" : "Contrat de prestation"));
  const nextDue = (mission?.milestones ?? [])
    .filter((milestone) => !milestone.retired && OPEN_MILESTONES.has(milestone.status) && milestone.dueAt)
    .sort((a, b) => String(a.dueAt).localeCompare(String(b.dueAt)))[0];
  return { title, providerName, nextDue: nextDue ? { title: nextDue.title, dueAt: nextDue.dueAt as string } : null };
}
