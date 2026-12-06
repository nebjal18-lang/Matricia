/**
 * Contrat du prédiagnostic public par domaine.
 *
 * Chaque domaine client regroupe une ou plusieurs bibliothèques du catalogue
 * Matricia_Catalogue_Metier_V1. Les questions de domaine ne sont pas inventées :
 * chacune référence une question DIAGNOSTIC validée du catalogue
 * (`Q-DIAG-<LIB>-BASE-<NN>`, gabarit `DIAG_COMMON_*`) avec ses options et ses
 * codes anomalie → risque → recommandation tels que publiés.
 */

export const libraryCodes = ["IT", "COM", "ACC", "LEGAL", "HR", "INS", "LOG", "BTP", "QHSE", "SALES"] as const;
export type LibraryCode = typeof libraryCodes[number];

export const diagnosticDomainIds = ["digital", "customers", "finance", "legal_risk", "team", "operations", "quality", "general"] as const;
export type DiagnosticDomainId = typeof diagnosticDomainIds[number];
export type SpecificDomainId = Exclude<DiagnosticDomainId, "general">;

/** Domaine client → bibliothèques internes (la première est la bibliothèque principale). */
export const domainLibraries: Record<SpecificDomainId, readonly [LibraryCode, ...LibraryCode[]]> = {
  digital: ["IT"],
  customers: ["SALES", "COM"],
  finance: ["ACC"],
  legal_risk: ["LEGAL", "INS"],
  team: ["HR"],
  operations: ["LOG", "BTP"],
  quality: ["QHSE"],
};

/** Gabarits catalogue utilisés (suffixe `BASE-NN` des questions DIAGNOSTIC). */
export const domainTemplateKeys = ["owner", "kpi", "risks", "tools", "incidents", "documentation", "skills"] as const;
export type DomainTemplateKey = typeof domainTemplateKeys[number];

export type CatalogueTemplate = {
  /** Numéro catalogue `BASE-NN`. */
  base: "02" | "04" | "05" | "06" | "07" | "08" | "09";
  /** Gabarit catalogue (`template_key`). */
  templateKey: string;
  /** Suffixe des codes ANOM-/RISK-/REC- du catalogue. */
  codeSuffix: string;
  /** Options exactes publiées par le catalogue, dans l'ordre du catalogue. */
  options: readonly string[];
};

export const catalogueTemplates: Record<DomainTemplateKey, CatalogueTemplate> = {
  owner: { base: "02", templateKey: "DIAG_COMMON_OWNER", codeSuffix: "OWNER", options: ["YES", "NO", "UNKNOWN"] },
  kpi: { base: "04", templateKey: "DIAG_COMMON_KPI", codeSuffix: "KPI", options: ["YES", "NO", "PARTIAL"] },
  risks: { base: "05", templateKey: "DIAG_COMMON_RISKS", codeSuffix: "RISKS", options: ["YES", "NO", "PARTIAL"] },
  documentation: { base: "06", templateKey: "DIAG_COMMON_DOCUMENTATION", codeSuffix: "DOCUMENTATION", options: ["YES", "NO", "PARTIAL"] },
  tools: { base: "07", templateKey: "DIAG_COMMON_TOOLS", codeSuffix: "TOOLS", options: ["YES", "PARTIAL", "NO", "UNKNOWN"] },
  skills: { base: "08", templateKey: "DIAG_COMMON_SKILLS", codeSuffix: "SKILLS", options: ["YES", "PARTIAL", "NO", "UNKNOWN"] },
  incidents: { base: "09", templateKey: "DIAG_COMMON_INCIDENTS", codeSuffix: "INCIDENTS", options: ["YES", "NO"] },
};

export type DomainQuestion = {
  /** Identifiant de réponse stable : `<template>`. */
  id: DomainTemplateKey;
  library: LibraryCode;
  /** Identifiant exact de la question validée du catalogue. */
  catalogQuestionId: string;
  anomalyCode: string;
  riskCode: string;
  recommendationCode: string;
  options: readonly string[];
  /** Présente uniquement pour les questions d'approfondissement. */
  followUpOf?: { question: DomainTemplateKey; answers: readonly string[] };
};

const coreOrder: readonly DomainTemplateKey[] = ["owner", "kpi", "risks", "tools", "incidents"];
/** Approfondissements (au plus 2) déclenchés par une réponse alarmante. */
const followUps: readonly { id: DomainTemplateKey; question: DomainTemplateKey; answers: readonly string[] }[] = [
  { id: "documentation", question: "risks", answers: ["NO", "PARTIAL"] },
  { id: "skills", question: "incidents", answers: ["YES"] },
];
/** Pour les domaines à deux bibliothèques, ces gabarits viennent de la bibliothèque secondaire. */
const secondaryTemplates: ReadonlySet<DomainTemplateKey> = new Set(["risks", "tools", "documentation"]);

function question(id: DomainTemplateKey, library: LibraryCode, followUpOf?: DomainQuestion["followUpOf"]): DomainQuestion {
  const template = catalogueTemplates[id];
  return {
    id,
    library,
    catalogQuestionId: `Q-DIAG-${library}-BASE-${template.base}`,
    anomalyCode: `ANOM-${library}-BASE-${template.codeSuffix}`,
    riskCode: `RISK-${library}-BASE-${template.codeSuffix}`,
    recommendationCode: `REC-${library}-BASE-${template.codeSuffix}`,
    options: template.options,
    ...(followUpOf ? { followUpOf } : {}),
  };
}

function libraryFor(domain: SpecificDomainId, id: DomainTemplateKey): LibraryCode {
  const [primary, secondary] = domainLibraries[domain];
  return secondary && secondaryTemplates.has(id) ? secondary : primary;
}

/** Toutes les questions possibles d'un domaine (5 socles + 2 approfondissements). */
export function domainQuestionBank(domain: SpecificDomainId): DomainQuestion[] {
  return [
    ...coreOrder.map((id) => question(id, libraryFor(domain, id))),
    ...followUps.map((entry) => question(entry.id, libraryFor(domain, entry.id), { question: entry.question, answers: entry.answers })),
  ];
}

/** Questions effectivement posées pour les réponses actuelles. */
export function activeDomainQuestions(domain: SpecificDomainId, answers: Readonly<Record<string, unknown>>): DomainQuestion[] {
  return domainQuestionBank(domain).filter((entry) => !entry.followUpOf || entry.followUpOf.answers.includes(String(answers[entry.followUpOf.question] ?? "")));
}

export const isDiagnosticDomain = (value: unknown): value is DiagnosticDomainId => typeof value === "string" && (diagnosticDomainIds as readonly string[]).includes(value);
export const isSpecificDomain = (value: unknown): value is SpecificDomainId => isDiagnosticDomain(value) && value !== "general";
