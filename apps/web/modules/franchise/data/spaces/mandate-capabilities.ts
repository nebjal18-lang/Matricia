import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type FranchiseMandateCapabilities = {
  /** Human label of the mandate type (never a technical code). */
  mandateLabel: string;
  /** What the franchisee can do now; empty only when the mandate is not active. */
  canDo: string[];
  /** What still requires a Matricia decision. */
  needsValidation: string[];
};

const MANDATE_LABELS: Record<string, readonly [string, string]> = {
  FRANCHISEE: ["Franchise standard", "امتياز عادي"],
  HATIM_AHMITECH: ["Franchise IT", "امتياز تقنية المعلومات"],
  IT: ["Franchise IT", "امتياز تقنية المعلومات"],
  STANDARD: ["Franchise standard", "امتياز عادي"],
};

const ACTIVE_STATUSES = new Set(["ACTIVE", "ACTIF"]);

/**
 * Single source of the mandate rights shown on « Mon mandat »: an active mandate always lists
 * its rights, so the page never shows « Actif » next to an empty list of rights.
 */
export function franchiseMandateCapabilities(input: { locale: Locale; status: string | null | undefined; mandateCode: string | null | undefined; canWrite: boolean }): FranchiseMandateCapabilities {
  const ar = input.locale === "ar";
  const code = (input.mandateCode ?? "").trim().toUpperCase();
  const known = MANDATE_LABELS[code];
  const mandateLabel = known ? known[ar ? 1 : 0] : ar ? "تفويض امتياز" : "Mandat de franchise";
  const active = ACTIVE_STATUSES.has((input.status ?? "").trim().toUpperCase());
  if (!active) {
    return {
      mandateLabel,
      canDo: [],
      needsValidation: [ar ? "إعادة تفعيل التفويض من طرف Matricia" : "Réactivation du mandat par Matricia"],
    };
  }
  const canDo = ar
    ? ["إعداد خدمات مكتبتكم واستبياناتها وقواعدها", "متابعة طلبات العملاء في نطاقكم", "متابعة شبكة المهنيين وتأهيلهم"]
    : ["Préparer les services, questionnaires et règles de votre bibliothèque", "Suivre les demandes des clients de votre périmètre", "Accompagner et qualifier votre réseau de professionnels"];
  if (input.canWrite) canDo.push(ar ? "دعوة عملاء ومهنيين جدد" : "Inviter de nouveaux clients et professionnels");
  const needsValidation = ar
    ? ["نشر كل محتوى جديد أو معدَّل", "كل تعديل على نطاق التفويض"]
    : ["La publication de tout contenu créé ou modifié", "Toute modification du périmètre du mandat"];
  return { mandateLabel, canDo, needsValidation };
}
