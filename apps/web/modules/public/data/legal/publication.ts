/** Public legal data supplied and approved by the contracting entity. Never infer identity from a brand name. */
export const legalPublicationFields = ["LEGAL_ENTITY_NAME", "LEGAL_ENTITY_FORM", "LEGAL_ENTITY_ADDRESS", "LEGAL_REGISTRATION_ID", "LEGAL_PUBLICATION_DIRECTOR", "LEGAL_HOST_NAME", "LEGAL_HOST_ADDRESS", "LEGAL_PRIVACY_EMAIL", "LEGAL_RETENTION_FR", "LEGAL_RETENTION_AR", "LEGAL_TERMS_APPROVAL_REFERENCE"] as const;
export type LegalPublicationField = typeof legalPublicationFields[number];
export type LegalPublicationValues = Record<LegalPublicationField, string | null>;
/** `ENV` = deployment variables, `SAMPLE` = built-in fictitious example, otherwise the approved COMPANY revision id. */
export type LegalPublicationRef = "ENV" | "SAMPLE" | string;
export type LegalPublication = { values: LegalPublicationValues; missing: LegalPublicationField[]; ready: boolean; ref: LegalPublicationRef; sample: boolean };

export function legalPublication(env: Record<string, string | undefined> = process.env) {
  const values = Object.fromEntries(legalPublicationFields.map(key => [key, env[key]?.trim() || null])) as LegalPublicationValues;
  return { values, missing: legalPublicationFields.filter(key => !values[key]), ready: legalPublicationFields.every(key => Boolean(values[key])) };
}

/**
 * Clearly fictitious example identity shown until the publisher approves its own
 * identity in Administration > Configuration > Votre entreprise. The `.invalid`
 * domain and the "exemple" wording make it impossible to mistake for real data.
 */
export const legalPublicationSample: Record<LegalPublicationField, string> = {
  LEGAL_ENTITY_NAME: "Matricia Exemple SARL (identité fictive)",
  LEGAL_ENTITY_FORM: "SARL au capital de 100 000 MAD (exemple)",
  LEGAL_ENTITY_ADDRESS: "1 boulevard de l’Exemple, 20000 Casablanca, Maroc (adresse fictive)",
  LEGAL_REGISTRATION_ID: "RC Casablanca 000000 · ICE 000000000000000 (exemple)",
  LEGAL_PUBLICATION_DIRECTOR: "Direction générale de Matricia Exemple",
  LEGAL_HOST_NAME: "Hébergeur Exemple (fictif)",
  LEGAL_HOST_ADDRESS: "10 rue de l’Hébergement, Casablanca, Maroc (adresse fictive)",
  LEGAL_PRIVACY_EMAIL: "donnees-personnelles@matricia.invalid",
  LEGAL_RETENTION_FR: "Durée de la relation contractuelle puis 5 ans (valeur d’exemple)",
  LEGAL_RETENTION_AR: "مدة العلاقة التعاقدية ثم 5 سنوات (قيمة على سبيل المثال)",
  LEGAL_TERMS_APPROVAL_REFERENCE: "EXEMPLE-2026-10-31",
};

const companyLegalMap = (company: Record<string, string | undefined>): Partial<Record<LegalPublicationField, string>> => {
  const t = (key: string) => company[key]?.trim() || "";
  const address = [t("address"), t("city")].filter(Boolean).join(", ");
  const registration = [t("rc") && `RC ${t("rc")}`, t("ice") && `ICE ${t("ice")}`, t("ifNumber") && `IF ${t("ifNumber")}`].filter(Boolean).join(" · ");
  return {
    LEGAL_ENTITY_NAME: t("legalName"), LEGAL_ENTITY_FORM: t("legalForm"), LEGAL_ENTITY_ADDRESS: address, LEGAL_REGISTRATION_ID: registration,
    LEGAL_PUBLICATION_DIRECTOR: t("publicationDirector"), LEGAL_HOST_NAME: t("hostName"), LEGAL_HOST_ADDRESS: t("hostAddress"),
    LEGAL_PRIVACY_EMAIL: t("privacyEmail") || t("supportEmail"), LEGAL_RETENTION_FR: t("retentionFr"), LEGAL_RETENTION_AR: t("retentionAr"),
    LEGAL_TERMS_APPROVAL_REFERENCE: t("termsApprovalReference"),
  };
};

/**
 * Field-by-field precedence: approved COMPANY configuration, then deployment
 * variables, then the fictitious sample. A publication containing any sample
 * value is never `ready`, and its pages say so.
 */
export function resolveLegalPublication(input: { company?: { revisionId: string; settings: Record<string, string | undefined> } | null; env?: Record<string, string | undefined> }): LegalPublication {
  const fromCompany = input.company ? companyLegalMap(input.company.settings) : {};
  const fromEnv = legalPublication(input.env ?? {}).values;
  let usedSample = false;
  const values = Object.fromEntries(legalPublicationFields.map(key => {
    const value = fromCompany[key] || fromEnv[key];
    if (value) return [key, value];
    usedSample = true;
    return [key, legalPublicationSample[key]];
  })) as LegalPublicationValues;
  const ref = input.company ? input.company.revisionId : legalPublicationFields.some(key => fromEnv[key]) ? "ENV" : "SAMPLE";
  return { values, missing: [], ready: !usedSample, ref, sample: usedSample };
}

/** Server loader: never throws; an unreachable configuration falls back to env and the sample. */
export async function loadLegalPublication(env: Record<string, string | undefined> = process.env): Promise<LegalPublication> {
  let company: { revisionId: string; settings: Record<string, string> } | null = null;
  if (env.SUPABASE_SERVICE_ROLE_KEY && env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const { loadActiveCompanyRevision } = await import("@/modules/shared/lib/platform-configuration/repository");
      company = await loadActiveCompanyRevision();
    } catch {
      company = null;
    }
  }
  return resolveLegalPublication({ company, env });
}
