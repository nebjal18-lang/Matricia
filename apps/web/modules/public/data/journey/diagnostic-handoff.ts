import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getDiagnosticDomainCopy } from "./diagnostic-domain-copy";
import { domainLibraries, isSpecificDomain, type DiagnosticDomainId, type DomainTemplateKey, type LibraryCode } from "./diagnostic-domains";
import { computeDomainPriorities, type TeamSize } from "./diagnostic-priorities";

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
