import type { DiagnosticAnswers, DiagnosticQuestionId } from "./diagnostic-contract";
import { activeDomainQuestions, type DomainQuestion, type DomainTemplateKey, type LibraryCode, type SpecificDomainId } from "./diagnostic-domains";

export type DomainSeverity = "high" | "medium" | "low" | "verify";
export type DomainPriority = {
  /** Gabarit à l'origine de la priorité, ou `verify` si des réponses restent inconnues. */
  key: DomainTemplateKey | "verify";
  severity: DomainSeverity;
  library: LibraryCode;
  /** Questions catalogue qui justifient la priorité (traçabilité). */
  sources: { id: DomainTemplateKey; catalogQuestionId: string; answer: string }[];
  anomalyCode: string | null;
  riskCode: string | null;
  recommendationCode: string | null;
};
export type TeamSize = "solo" | "small" | "medium" | "large";

const rank: Record<DomainSeverity, number> = { high: 3, medium: 2, low: 1, verify: 0 };
const order: DomainSeverity[] = ["verify", "low", "medium", "high"];

/** Réponses alarmantes par gabarit catalogue → sévérité de base. */
const alarming: Record<DomainTemplateKey, Partial<Record<string, Exclude<DomainSeverity, "verify">>>> = {
  owner: { NO: "high" },
  kpi: { NO: "medium", PARTIAL: "low" },
  risks: { NO: "high", PARTIAL: "medium" },
  tools: { NO: "high", PARTIAL: "medium" },
  incidents: { YES: "high" },
  documentation: { NO: "medium", PARTIAL: "low" },
  skills: { NO: "medium", PARTIAL: "low" },
};

/** Pondération par taille : sans changer les questions, elle module la sévérité. */
function weighted(id: DomainTemplateKey, severity: Exclude<DomainSeverity, "verify">, size: TeamSize | undefined): Exclude<DomainSeverity, "verify"> {
  const shift = size === "solo" && (id === "owner" || id === "documentation") ? -1
    : size === "large" && (id === "documentation" || id === "kpi") ? 1 : 0;
  const index = Math.min(Math.max(order.indexOf(severity) + shift, 1), 3);
  return order[index] as Exclude<DomainSeverity, "verify">;
}

/**
 * Priorités d'un domaine : chaque réponse alarmante produit la chaîne catalogue
 * anomalie → risque → recommandation de la question source. Aucune note /100.
 */
export function computeDomainPriorities(domain: SpecificDomainId, answers: Readonly<Record<string, unknown>>, size?: TeamSize, limit = 3): DomainPriority[] {
  const asked = activeDomainQuestions(domain, answers);
  const found: (DomainPriority & { position: number })[] = [];
  const unknown: DomainQuestion[] = [];
  asked.forEach((question, position) => {
    const answer = answers[question.id];
    if (typeof answer !== "string") return;
    if (answer === "UNKNOWN") { unknown.push(question); return; }
    const base = alarming[question.id][answer];
    if (!base) return;
    found.push({
      key: question.id,
      severity: weighted(question.id, base, size),
      library: question.library,
      sources: [{ id: question.id, catalogQuestionId: question.catalogQuestionId, answer }],
      anomalyCode: question.anomalyCode,
      riskCode: question.riskCode,
      recommendationCode: question.recommendationCode,
      position,
    });
  });
  found.sort((left, right) => rank[right.severity] - rank[left.severity] || left.position - right.position);
  const result: DomainPriority[] = found.slice(0, limit).map((entry) => ({
    key: entry.key, severity: entry.severity, library: entry.library, sources: entry.sources,
    anomalyCode: entry.anomalyCode, riskCode: entry.riskCode, recommendationCode: entry.recommendationCode,
  }));
  if (result.length < limit && unknown.length) {
    const first = unknown[0]!;
    result.push({
      key: "verify",
      severity: "verify",
      library: first.library,
      sources: unknown.map((question) => ({ id: question.id, catalogQuestionId: question.catalogQuestionId, answer: "UNKNOWN" })),
      anomalyCode: null,
      riskCode: null,
      recommendationCode: null,
    });
  }
  return result;
}

export type PriorityKey = "organization" | "sales" | "security" | "verify";

export function diagnosticPriorityTriggers(answers: DiagnosticAnswers): Record<PriorityKey, DiagnosticQuestionId[]> {
  const triggers: Record<PriorityKey, DiagnosticQuestionId[]> = { organization: [], sales: [], security: [], verify: [] };
  const goals = Array.isArray(answers.goals) ? answers.goals : [];
  if (answers.priority_tracking === "no" || answers.priority_tracking === "partial") triggers.organization.push("priority_tracking");
  if (answers.sales_tracking === "manual" || answers.sales_tracking === "ad_hoc") triggers.sales.push("sales_tracking");
  if (goals.includes("grow_sales") && answers.sales_tracking !== "shared") {
    triggers.sales.push("goals");
    if (answers.sales_tracking !== undefined && !triggers.sales.includes("sales_tracking")) triggers.sales.push("sales_tracking");
  }
  if (answers.backup_restore === "no") triggers.security.push("backup_restore");
  if (goals.includes("secure_activity") && answers.backup_restore === "old") triggers.security.push("goals", "backup_restore");
  for (const id of ["priority_tracking", "sales_tracking", "backup_restore", "decision_trace"] as const) {
    if (answers[id] === "unknown") triggers.verify.push(id);
  }
  return triggers;
}

export function computePriorities(answers: DiagnosticAnswers): PriorityKey[] {
  const triggers = diagnosticPriorityTriggers(answers);
  return (Object.keys(triggers) as PriorityKey[]).filter((key) => triggers[key].length > 0).slice(0, 3);
}
