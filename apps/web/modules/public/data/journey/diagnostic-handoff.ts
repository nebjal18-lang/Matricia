import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getDiagnosticDomainCopy } from "./diagnostic-domain-copy";
import { domainLibraries, isSpecificDomain, type DiagnosticDomainId, type DomainTemplateKey, type LibraryCode } from "./diagnostic-domains";
import { getPublicJourneyCopy } from "./copy";
import { diagnosticOptionIds, diagnosticQuestionIds, type DiagnosticAnswers, type DiagnosticQuestionId } from "./diagnostic-contract";
import { computePriorities, computeDomainPriorities, type PriorityKey, type TeamSize } from "./diagnostic-priorities";
import { isDiagnosticComplete, parseStoredDiagnostic } from "@/modules/public/ui/journey/diagnostic-storage";

export type DiagnosticHandoffInput = {
  domain: DiagnosticDomainId | null;
  domainAnswers: Partial<Record<DomainTemplateKey, string>>;
  teamSize?: TeamSize;
  /** Priorité principale du bilan général (clé de `computePriorities`). */
  generalPriority?: string;
};

export type DiagnosticHandoff = { library: LibraryCode | null; need: string; href: string };

const maxNeedLength = 500;

/**
 * Passage du prédiagnostic vers `/besoin` : la bibliothèque est déduite du domaine
 * (celle de la priorité principale) et le besoin est pré-rempli avec les priorités,
 * pour ne rien redemander au client. Aucune donnée personnelle n'est placée dans l'URL.
 */
export function buildDiagnosticHandoff(locale: Locale, input: DiagnosticHandoffInput): DiagnosticHandoff {
  const params = new URLSearchParams({ source: "diagnostic" });
  if (!isSpecificDomain(input.domain)) {
    if (input.generalPriority) params.set("priority", input.generalPriority);
    return { library: null, need: "", href: `/${locale}/besoin?${params.toString()}` };
  }
  const copy = getDiagnosticDomainCopy(locale);
  const priorities = computeDomainPriorities(input.domain, input.domainAnswers, input.teamSize);
  const library = priorities[0]?.library ?? domainLibraries[input.domain][0];
  const titles = priorities.map((priority) => priority.key === "verify" ? copy.verifyChain.title : copy.chain[priority.key].title);
  const need = copy.needSummary(copy.domains[input.domain][0], titles.length ? titles : [copy.domains[input.domain][1]]).slice(0, maxNeedLength);
  params.set("library", library);
  params.set("q", need);
  return { library, need, href: `/${locale}/besoin?${params.toString()}` };
}


export function isDiagnosticPriority(value: unknown): value is PriorityKey {
  return value === "organization" || value === "sales" || value === "security" || value === "verify";
}

function declaredAnswer(locale: Locale, answers: DiagnosticAnswers, id: DiagnosticQuestionId): string | null {
  const answer = answers[id];
  if (answer === undefined) return null;
  if (id === "next_action") return typeof answer === "string" ? answer.trim().slice(0, 500) : null;
  const options = diagnosticOptionIds[id];
  const labels = getPublicJourneyCopy(locale).diagnostic.questions[diagnosticQuestionIds.indexOf(id)]?.[2] ?? [];
  const values = Array.isArray(answer) ? answer : [answer];
  const translated = values.map((value) => labels[options.indexOf(value)]).filter((value): value is string => Boolean(value));
  return translated.length ? translated.join(locale === "ar" ? "، " : ", ") : null;
}

export function diagnosticNeedHandoff(raw: string | null, priority: unknown, locale: Locale, now = Date.now()): { need: string; constraints: string; priority: PriorityKey; questions: { chantierCosts: boolean; quoteFollowup: boolean } } | null {
  if (!isDiagnosticPriority(priority)) return null;
  const stored = parseStoredDiagnostic(raw, now);
  if (!stored || stored.domain !== "general" || !isDiagnosticComplete(stored) || !computePriorities(stored.answers).includes(priority)) return null;
  const copy = getPublicJourneyCopy(locale).diagnostic;
  const title = copy.priorities[priority][0];
  const action = declaredAnswer(locale, stored.answers, "next_action");
  const need = [action || copy.priorities[priority][3], locale === "ar" ? `الأولوية المختارة: ${title}` : `Priorité choisie : ${title}`].join("\n").slice(0, 1000);
  const fields = (["sector", "team_size", "goals", "priority_tracking", "sales_tracking", "backup_restore", "decision_trace"] as const)
    .map((id) => {
      const value = declaredAnswer(locale, stored.answers, id);
      return value ? `${copy.questionLabels[id]} : ${value}` : null;
    }).filter((line): line is string => Boolean(line));
  const goals = Array.isArray(stored.answers.goals) ? stored.answers.goals : [];
  const chantierCosts = stored.answers.sector === "construction" && goals.includes("control_costs");
  const quoteFollowup = goals.includes("grow_sales") && (stored.answers.sales_tracking === "manual" || stored.answers.sales_tracking === "ad_hoc");
  if (chantierCosts) {
    fields.push(locale === "ar" ? "ربحية كل ورش يجب قياسها؛ التكاليف والهوامش غير معروفة بعد." : "Rentabilité par chantier à mesurer : coûts et marges non renseignés.");
  }
  return { need, constraints: fields.join("\n").slice(0, 1200), priority, questions: { chantierCosts, quoteFollowup } };
}
