import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type RequestStatus =
  | "DRAFT" | "INFORMATION_REQUIRED" | "READY" | "MATCHING" | "RFQ_OPEN" | "QUOTES_RECEIVED" | "CLIENT_REVIEW"
  | "PROVIDER_SELECTED" | "CONTRACT_PENDING" | "CONTRACTED" | "CANCELLED" | "EXPIRED" | "NO_PROVIDER_AVAILABLE";

export type ProjectStageId = "need" | "consultation" | "quotes" | "selection" | "contract" | "mission";
export type ProjectStage = { id: ProjectStageId; title: string; state: "done" | "current" | "todo" };
export type ProjectNextAction = { text: string; label?: string; target?: "complete" | "compare" | "contracts" | "missions" };
export type ProjectTimeline = { stages: ProjectStage[]; next: ProjectNextAction; stopped: boolean };

const STAGES: ProjectStageId[] = ["need", "consultation", "quotes", "selection", "contract", "mission"];

const STAGE_OF: Record<RequestStatus, number> = {
  DRAFT: 0, INFORMATION_REQUIRED: 0, READY: 0,
  MATCHING: 1, RFQ_OPEN: 1,
  QUOTES_RECEIVED: 2, CLIENT_REVIEW: 2,
  PROVIDER_SELECTED: 3,
  CONTRACT_PENDING: 4,
  CONTRACTED: 5,
  CANCELLED: -1, EXPIRED: -1, NO_PROVIDER_AVAILABLE: -1,
};

const COPY = {
  fr: {
    titles: { need: "Besoin", consultation: "Consultation", quotes: "Devis reçus", selection: "Offre choisie", contract: "Contrat", mission: "Mission et paiements" },
    next: {
      complete: { text: "Complétez les informations manquantes pour lancer la consultation.", label: "Compléter la demande" },
      ready: { text: "Votre demande est prête : Matricia prépare la consultation des professionnels." },
      consultation: { text: "Des professionnels compatibles étudient votre besoin. Vous serez prévenu à chaque devis reçu." },
      quotes: { text: "Comparez les devis reçus et choisissez l’offre qui vous convient.", label: "Comparer les devis" },
      selection: { text: "Offre choisie : le contrat est en préparation.", label: "Voir mes contrats" },
      contract: { text: "Relisez et signez le contrat pour démarrer la mission.", label: "Voir mes contrats" },
      mission: { text: "Suivez la mission, validez les jalons et réglez les paiements.", label: "Suivre la mission" },
      stopped: { text: "Cette demande est arrêtée. Vous pouvez décrire un nouveau besoin à tout moment." },
    },
  },
  ar: {
    titles: { need: "الاحتياج", consultation: "الاستشارة", quotes: "العروض المستلمة", selection: "العرض المختار", contract: "العقد", mission: "المهمة والأداءات" },
    next: {
      complete: { text: "استكملوا المعلومات الناقصة لإطلاق الاستشارة.", label: "استكمال الطلب" },
      ready: { text: "طلبكم جاهز: تُحضّر ماتريسيا استشارة المهنيين." },
      consultation: { text: "يدرس مهنيون متوافقون احتياجكم. ستُبلَّغون عند استلام كل عرض." },
      quotes: { text: "قارنوا العروض المستلمة واختاروا العرض المناسب.", label: "مقارنة العروض" },
      selection: { text: "تم اختيار العرض: العقد قيد الإعداد.", label: "عرض عقودي" },
      contract: { text: "راجعوا العقد ووقّعوه لبدء المهمة.", label: "عرض عقودي" },
      mission: { text: "تابعوا المهمة وصادقوا على المراحل وأدّوا المستحقات.", label: "متابعة المهمة" },
      stopped: { text: "توقف هذا الطلب. يمكنكم وصف احتياج جديد في أي وقت." },
    },
  },
} as const;

/** One project file: where the request stands among the six stages, and the single next action. */
export function projectTimeline(status: RequestStatus, locale: Locale): ProjectTimeline {
  const copy = COPY[locale];
  const at = STAGE_OF[status] ?? 0;
  const stopped = at < 0;
  const stages = STAGES.map((id, index): ProjectStage => ({
    id,
    title: copy.titles[id],
    state: stopped ? (index === 0 ? "done" : "todo") : index < at ? "done" : index === at ? "current" : "todo",
  }));
  const n = copy.next;
  const next: ProjectNextAction = stopped ? { ...n.stopped }
    : status === "DRAFT" || status === "INFORMATION_REQUIRED" ? { ...n.complete, target: "complete" }
      : status === "READY" ? { ...n.ready }
        : at === 1 ? { ...n.consultation }
          : at === 2 ? { ...n.quotes, target: "compare" }
            : status === "PROVIDER_SELECTED" ? { ...n.selection, target: "contracts" }
              : status === "CONTRACT_PENDING" ? { ...n.contract, target: "contracts" }
                : { ...n.mission, target: "missions" };
  return { stages, next, stopped };
}
