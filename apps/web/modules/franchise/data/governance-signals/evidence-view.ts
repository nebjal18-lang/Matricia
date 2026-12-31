import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { knownWorkflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { actionWords,readableDate,readableValue } from "@/modules/shared/lib/format/readable";

type Pair = readonly [fr: string, ar: string];

/** The recorded facts carry machine names (capture_franchise_governance_signals_v1); people read these words. */
const fieldNames: Readonly<Record<string, Pair>> = {
  missionId: ["Mission", "المهمة"],
  providerOrganizationId: ["Sous-traitant", "المقاول من الباطن"],
  contractVersionId: ["Contrat", "العقد"],
  requestId: ["Demande", "الطلب"],
  status: ["État", "الحالة"],
  createdAt: ["Créé le", "أُنشئ في"],
  matchingRunId: ["Recherche de professionnels", "البحث عن المهنيين"],
  startedBy: ["Lancée par", "أطلقها"],
  startedAt: ["Lancée le", "أُطلقت في"],
  policyVersion: ["Version de la règle", "نسخة القاعدة"],
  proposalId: ["Proposition", "الاقتراح"],
  providerIds: ["Professionnels proposés", "المهنيون المقترحون"],
  createdBy: ["Créé par", "أنشأه"],
  actionRequestId: ["Demande d’autorisation", "طلب الإذن"],
  authorizationReason: ["Motif de l’autorisation", "سبب الإذن"],
  authorizationStatus: ["Autorisation", "الإذن"],
  invitationId: ["Invitation", "الدعوة"],
  invitedAt: ["Invité le", "دُعي في"],
  decisionId: ["Décision", "القرار"],
  serviceId: ["Service", "الخدمة"],
  decidedBy: ["Décidée par", "قررها"],
  decidedAt: ["Décidée le", "قُررت في"],
  requestedAt: ["Demandée le", "طُلبت في"],
  requestAuditId: ["Trace de la demande", "أثر الطلب"],
  blockingConditionCount: ["Conditions bloquantes", "الشروط المانعة"],
  reviewId: ["Relecture", "المراجعة"],
  targetType: ["Élément relu", "العنصر المراجع"],
  targetId: ["Référence de l’élément", "مرجع العنصر"],
  requestedBy: ["Demandée par", "طلبها"],
  reviewedBy: ["Relue par", "راجعها"],
  reviewedAt: ["Relue le", "رُوجعت في"],
  disclosureId: ["Déclaration", "التصريح"],
  subjectType: ["Sujet déclaré", "موضوع التصريح"],
  subjectId: ["Référence du sujet", "مرجع الموضوع"],
  decision: ["Décision", "القرار"],
  reason: ["Motif", "السبب"],
  declaredBy: ["Déclaré par", "صرّح به"],
  declaredAt: ["Déclaré le", "صُرح به في"],
  reassignmentId: ["Réaffectation", "إعادة الإسناد"],
  sourceMissionId: ["Mission d’origine", "المهمة الأصلية"],
  replacementMissionId: ["Nouvelle mission", "المهمة الجديدة"],
  proposedProviderOrganizationId: ["Sous-traitant proposé", "المقاول المقترح"],
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const code = /^[A-Z][A-Z0-9_]+$/u;

export type EvidenceLine = { key: string; label: string } & ({ kind: "text"; value: string } | { kind: "references"; values: string[] });

/** Dates and decisions first, references last: what a reviewer reads, then what proves it. */
export function evidenceLines(evidence: Readonly<Record<string, unknown>>, locale: Locale): EvidenceLine[] {
  const index = locale === "ar" ? 1 : 0;
  const lines = Object.entries(evidence).map(([key, value]): EvidenceLine => {
    const label = Object.hasOwn(fieldNames, key) ? fieldNames[key]![index] : actionWords(key.replace(/([a-z])([A-Z])/gu, "$1 $2"));
    const list = Array.isArray(value) ? value : [value];
    if (list.length && list.every((item) => typeof item === "string" && uuid.test(item))) return { key, label, kind: "references", values: list as string[] };
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/u.test(value)) return { key, label, kind: "text", value: readableDate(value, locale) };
    if (typeof value === "string" && code.test(value)) return { key, label, kind: "text", value: knownWorkflowStatusLabel(value, locale) ?? actionWords(value) };
    return { key, label, kind: "text", value: readableValue(value, locale) };
  });
  return [...lines.filter((line) => line.kind === "text"), ...lines.filter((line) => line.kind === "references")];
}
