import type { ContractMissionDashboard } from "@/modules/shared/lib/contracts-missions/model";

type Contract = ContractMissionDashboard["contracts"][number];
type Mission = ContractMissionDashboard["missions"][number];

const OPEN_MILESTONES = new Set(["PENDING", "IN_PROGRESS", "SUBMITTED"]);

export type ContractCardModel = {
  title: string;
  providerName: string | null;
  nextDue: { title: string; dueAt: string } | null;
  nextStep: string;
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
  return { title, providerName, nextDue: nextDue ? { title: nextDue.title, dueAt: nextDue.dueAt as string } : null, nextStep: contractNextStep(contract, Boolean(mission), locale) };
}

/** One readable sentence saying what happens next for this contract. */
export function contractNextStep(contract: Pick<Contract, "status" | "signatureCount">, hasMission: boolean, locale: "fr" | "ar"): string {
  const fr = locale === "fr";
  switch (contract.status) {
    case "DRAFT":
      return fr ? "Prochaine étape : relire puis valider le contrat." : "الخطوة التالية: مراجعة العقد ثم المصادقة عليه.";
    case "PENDING_SIGNATURE":
      return fr ? `Prochaine étape : signer (${contract.signatureCount}/2 signatures).` : `الخطوة التالية: التوقيع (${contract.signatureCount}/2 توقيعات).`;
    case "COMPLETED":
      return fr ? "Contrat terminé." : "انتهى العقد.";
    case "TERMINATED":
      return fr ? "Contrat arrêté : plus rien à faire." : "أُوقف العقد: لا إجراء مطلوب.";
    default:
      return hasMission
        ? (fr ? "Prochaine étape : suivre la mission." : "الخطوة التالية: متابعة المهمة.")
        : (fr ? "Contrat en vigueur : la mission sera ouverte par le prestataire." : "العقد ساري المفعول: سيفتح مقدم الخدمة المهمة.");
  }
}
