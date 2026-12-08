import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderAdvice, ProviderAdviceKind } from "./advice";
import type { ProviderQualificationStepId } from "../qualification/progress";

export type ProviderAdviceSection = "missions" | "documents" | "billing" | "qualification";

/** Facts read from the provider snapshot; null means the source could not be read. */
export type ProviderSectionFacts = {
  deliverablesDue: number | null;
  activeMissions: number | null;
  consultationsDue: number | null;
  invoicesOutstanding: number | null;
  /** Received missions whose client still owes part of the contract price. */
  clientBillableNow?: number | null;
  matriciaOverdue: boolean | null;
  documentsExpired: number | null;
  documentsExpiringSoon: number | null;
  qualificationNextStep: ProviderQualificationStepId | null;
};

export type ProviderSectionAdviceKind = ProviderAdviceKind
  | "DELIVERABLES_DUE" | "NO_MISSION_YET" | "INVOICES_UNPAID" | "QUALIFICATION_NEXT_STEP";

export type ProviderSectionAdvice = Omit<ProviderAdvice, "kind"> & { kind: ProviderSectionAdviceKind };

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

const stepCopy: Record<ProviderQualificationStepId, { fr: [string, string, string]; ar: [string, string, string]; anchor: string }> = {
  company: { fr: ["Complétez la fiche de votre entreprise", "Matricia vérifie votre entreprise avant de vous proposer des demandes.", "Compléter ma fiche"], ar: ["أكملوا بطاقة مؤسستكم", "تتحقق ماتريسيا من مؤسستكم قبل اقتراح الطلبات عليكم.", "إكمال بطاقتي"], anchor: "" },
  services: { fr: ["Choisissez les services que vous réalisez", "Seuls les services choisis vous font recevoir des demandes.", "Choisir mes services"], ar: ["اختاروا الخدمات التي تنجزونها", "لا تصلكم إلا طلبات الخدمات المختارة.", "اختيار خدماتي"], anchor: "" },
  documents: { fr: ["Ajoutez les documents demandés", "Les pièces justificatives prouvent que vous pouvez réaliser ces services.", "Ajouter mes documents"], ar: ["أضيفوا الوثائق المطلوبة", "تثبت الوثائق قدرتكم على إنجاز هذه الخدمات.", "إضافة وثائقي"], anchor: "" },
  questionnaire: { fr: ["Répondez au questionnaire de qualification", "Vos réponses permettent de valider vos services.", "Répondre au questionnaire"], ar: ["أجيبوا عن استبيان التأهيل", "تسمح أجوبتكم بالمصادقة على خدماتكم.", "الإجابة عن الاستبيان"], anchor: "" },
  capacity: { fr: ["Déclarez votre disponibilité", "Sans disponibilité déclarée, aucune demande ne vous est proposée.", "Déclarer ma disponibilité"], ar: ["صرحوا بتوفركم", "بدون تصريح بالتوفر، لا يقترح عليكم أي طلب.", "التصريح بتوفري"], anchor: "" },
  contract: { fr: ["Signez le contrat partenaire", "Le contrat fixe les règles avec Matricia ; sans lui, aucune nouvelle demande.", "Voir le contrat"], ar: ["وقعوا عقد الشراكة", "يحدد العقد القواعد مع ماتريسيا؛ بدونه لا طلبات جديدة.", "عرض العقد"], anchor: "" },
};

const stepPath: Record<ProviderQualificationStepId, string> = {
  company: "identite", services: "services", documents: "documents", questionnaire: "qualification", capacity: "services", contract: "entreprise/contrat",
};

/**
 * Rule-based advice for one provider section (MAT-FUNC-003): computed only from real facts,
 * at most three, each with one link. Nothing is executed on the provider's behalf.
 */
export function buildSectionAdvice(section: ProviderAdviceSection, facts: ProviderSectionFacts, locale: Locale, query: string): ProviderSectionAdvice[] {
  const ar = locale === "ar";
  const base = `/${locale}/sous-traitant`;
  const items: ProviderSectionAdvice[] = [];
  const add = (item: ProviderSectionAdvice) => { items.push(item); };

  if (section === "missions") {
    if (facts.deliverablesDue && facts.deliverablesDue > 0) add({
      kind: "DELIVERABLES_DUE", tone: "peach",
      title: ar ? `${facts.deliverablesDue} تسليم منتظر` : `${plural(facts.deliverablesDue, "livrable")} à remettre`,
      why: ar ? "سلموا الأعمال مع إثبات الإنجاز ليتمكن العميل من الاستلام ثم الفوترة." : "Déposez le travail avec une preuve de réalisation : le client peut réceptionner, puis vous facturez.",
      actionLabel: ar ? "فتح المهام" : "Ouvrir mes missions",
      href: `${base}/missions${query}`,
    });
    if (facts.activeMissions === 0 && facts.consultationsDue && facts.consultationsDue > 0) add({
      kind: "NO_MISSION_YET", tone: "sky",
      title: ar ? "أجيبوا عن الطلبات للحصول على مهام" : "Répondez aux demandes pour obtenir des missions",
      why: ar ? `${facts.consultationsDue} طلب ينتظر عرضكم.` : `${plural(facts.consultationsDue, "demande")} attend${facts.consultationsDue > 1 ? "ent" : ""} votre devis.`,
      actionLabel: ar ? "عرض الطلبات" : "Voir les demandes",
      href: `${base}/consultations${query}`,
    });
  }

  if (section === "documents" || section === "qualification") {
    if (facts.documentsExpired && facts.documentsExpired > 0) add({
      kind: "DOCUMENT_EXPIRED", tone: "peach",
      title: ar ? `${facts.documentsExpired} وثيقة منتهية الصلاحية` : `${plural(facts.documentsExpired, "document")} expiré${facts.documentsExpired > 1 ? "s" : ""}`,
      why: ar ? "قد تتوقف الخدمات المرتبطة بها. أضيفوا نسخة سارية." : "Les services liés peuvent être suspendus. Ajoutez une version valide.",
      actionLabel: ar ? "تجديد الوثيقة" : "Renouveler",
      href: `${base}/documents${query}`,
    });
    if (facts.documentsExpiringSoon && facts.documentsExpiringSoon > 0) add({
      kind: "DOCUMENT_EXPIRING", tone: "violet",
      title: ar ? `${facts.documentsExpiringSoon} وثيقة تنتهي خلال 30 يوما` : `${plural(facts.documentsExpiringSoon, "document")} expire${facts.documentsExpiringSoon > 1 ? "nt" : ""} dans moins de 30 jours`,
      why: ar ? "جددوها الآن لتفادي أي انقطاع." : "Renouvelez maintenant pour éviter toute interruption.",
      actionLabel: ar ? "عرض الوثائق" : "Voir mes documents",
      href: `${base}/documents${query}`,
    });
  }

  if ((section === "qualification" || section === "documents") && facts.qualificationNextStep
      && (section === "qualification" || facts.qualificationNextStep === "documents")) {
    const step = facts.qualificationNextStep;
    const [title, why, actionLabel] = ar ? stepCopy[step].ar : stepCopy[step].fr;
    add({ kind: "QUALIFICATION_NEXT_STEP", tone: "sky", title, why, actionLabel, href: `${base}/${stepPath[step]}${query}${stepCopy[step].anchor}` });
  }

  if (section === "billing") {
    if (facts.matriciaOverdue) add({
      kind: "MATRICIA_OVERDUE", tone: "peach",
      title: ar ? "لديكم مستحقات متأخرة لماتريسيا" : "Vous avez un retard de paiement envers Matricia",
      why: ar ? "قد يقيد التأخير استقبال طلبات جديدة." : "Un retard peut limiter la réception de nouvelles demandes.",
      actionLabel: ar ? "عرض مستحقات ماتريسيا" : "Voir ce que je dois",
      href: `${base}/facturation/pre-releve${query}`,
    });
    // invoicesOutstanding counts Matricia invoices; what clients owe comes from the receivables.
    const billable = facts.clientBillableNow ?? 0;
    if (billable > 0) add({
      kind: "INVOICES_UNPAID", tone: "violet",
      title: ar ? `${billable} مهمة مستلمة للتحصيل` : billable > 1 ? `${billable} missions réceptionnées à encaisser` : "1 mission réceptionnée à encaisser",
      why: ar ? "فوتروا عميلكم ثم صرحوا بالتحصيل: هو أساس عمولة ماتريسيا." : "Facturez votre client, puis déclarez l’encaissement : c’est la base de la commission Matricia.",
      actionLabel: ar ? "التصريح بتحصيل" : "Déclarer un encaissement",
      href: `${base}/facturation${query}#provider-client-receipt`,
    });
  }

  return items.slice(0, 3);
}
