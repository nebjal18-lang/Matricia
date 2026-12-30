import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Facts read from the provider's own data; null means the source could not be read. */
export type ProviderAdviceInput = {
  regionCount: number | null;
  documentsExpired: number | null;
  documentsExpiringSoon: number | null;
  capacityStatus: string | null;
  consultationsDue: number | null;
  matriciaOverdue: boolean | null;
};

export type ProviderAdviceKind = "NO_REGION" | "DOCUMENT_EXPIRED" | "DOCUMENT_EXPIRING" | "NOT_RECEIVING" | "CONSULTATIONS_WAITING" | "MATRICIA_OVERDUE";

export type ProviderAdvice = {
  kind: ProviderAdviceKind;
  tone: "peach" | "violet" | "sky";
  title: string;
  why: string;
  actionLabel: string;
  href: string;
};

const EXPIRY_WINDOW_DAYS = 30;

/** Counts verified documents already expired or expiring within the reminder window (MAT-FUNC-029). */
export function countDocumentExpiry(documents: ReadonlyArray<{ status: string; expiresOn: string | null }>, today: string): { expired: number; expiringSoon: number } {
  const start = Date.parse(`${today}T00:00:00Z`);
  const limit = start + EXPIRY_WINDOW_DAYS * 86_400_000;
  let expired = 0;
  let expiringSoon = 0;
  for (const document of documents) {
    if (!document.expiresOn || document.status === "REJECTED" || document.status === "SUPERSEDED") continue;
    const end = Date.parse(`${document.expiresOn}T00:00:00Z`);
    if (Number.isNaN(end)) continue;
    if (end < start || document.status === "EXPIRED") expired += 1;
    else if (end <= limit) expiringSoon += 1;
  }
  return { expired, expiringSoon };
}

/**
 * Contextual advice for the provider home (MAT-FUNC-003, MAT-FUNC-004): computed only from
 * real facts, ordered by impact on receiving work, at most three. Each advice proposes a link;
 * nothing is executed on the provider's behalf.
 */
export function buildProviderAdvice(input: ProviderAdviceInput, locale: Locale, query: string): ProviderAdvice[] {
  const ar = locale === "ar";
  const base = `/${locale}/sous-traitant`;
  const items: ProviderAdvice[] = [];
  if (input.regionCount === 0) items.push({
    kind: "NO_REGION", tone: "peach",
    title: ar ? "لم تصرحوا بأي جهة تدخل" : "Aucune région d’intervention déclarée",
    why: ar ? "بدون جهة، لا يمكن أن يصلكم أي طلب عميل." : "Sans région, aucune demande de client ne peut vous être proposée.",
    actionLabel: ar ? "التصريح بجهاتي" : "Déclarer mes régions",
    href: `${base}/qualification${query}#zones`,
  });
  if (input.documentsExpired && input.documentsExpired > 0) items.push({
    kind: "DOCUMENT_EXPIRED", tone: "peach",
    title: ar ? `${input.documentsExpired} وثيقة منتهية الصلاحية` : `${input.documentsExpired} document${input.documentsExpired > 1 ? "s" : ""} expiré${input.documentsExpired > 1 ? "s" : ""}`,
    why: ar ? "قد توقف الوثيقة المنتهية استقبال الطلبات." : "Un document expiré peut suspendre la réception de demandes.",
    actionLabel: ar ? "تحديث وثائقي" : "Mettre à jour mes documents",
    href: `${base}/documents${query}`,
  });
  if (input.capacityStatus === "FULL" || input.capacityStatus === "PAUSED") items.push({
    kind: "NOT_RECEIVING", tone: "violet",
    title: input.capacityStatus === "FULL" ? (ar ? "أنتم مكتملون" : "Vous êtes indiqué « Complet »") : (ar ? "نشاطكم متوقف مؤقتا" : "Vous êtes « En pause »"),
    why: ar ? "لا تصلكم طلبات جديدة. غيروا توفركم عندما تكونون مستعدين." : "Vous ne recevez plus de nouvelles demandes. Changez votre disponibilité dès que possible.",
    actionLabel: ar ? "تغيير توفري" : "Changer ma disponibilité",
    href: `#provider-home-capacity`,
  });
  if (input.matriciaOverdue) items.push({
    kind: "MATRICIA_OVERDUE", tone: "peach",
    title: ar ? "مبلغ متأخر لماتريسيا" : "Un paiement à Matricia est en retard",
    why: ar ? "قد يؤدي التأخر إلى تعليق الفرص الجديدة." : "Un retard peut suspendre l’accès aux nouvelles opportunités.",
    actionLabel: ar ? "عرض المبلغ" : "Voir le montant",
    href: `${base}/facturation/pre-releve${query}`,
  });
  if (input.documentsExpiringSoon && input.documentsExpiringSoon > 0) items.push({
    kind: "DOCUMENT_EXPIRING", tone: "sky",
    title: ar ? `${input.documentsExpiringSoon} وثيقة تنتهي خلال 30 يوما` : `${input.documentsExpiringSoon} document${input.documentsExpiringSoon > 1 ? "s" : ""} expire${input.documentsExpiringSoon > 1 ? "nt" : ""} dans moins de 30 jours`,
    why: ar ? "جددوها مسبقا لتجنب أي توقف." : "Renouvelez-les à l’avance pour éviter toute interruption.",
    actionLabel: ar ? "تجديد" : "Renouveler",
    href: `${base}/documents${query}`,
  });
  if (input.consultationsDue && input.consultationsDue > 0) items.push({
    kind: "CONSULTATIONS_WAITING", tone: "sky",
    title: ar ? `${input.consultationsDue} طلب في انتظار ردكم` : `${input.consultationsDue} demande${input.consultationsDue > 1 ? "s" : ""} attend${input.consultationsDue > 1 ? "ent" : ""} votre réponse`,
    why: ar ? "الرد السريع يرفع فرص الفوز بالمهمة." : "Répondre vite augmente vos chances d’obtenir la mission.",
    actionLabel: ar ? "الرد" : "Répondre",
    href: `${base}/consultations${query ? `${query}&tab=answer` : "?tab=answer"}`,
  });
  return items.slice(0, 3);
}

/**
 * Home advice next to the status bar, which already carries one action: what the bar covers is
 * not advised again. Regions are part of the folder's services step, so an incomplete folder
 * covers them as well.
 */
export function buildHomeAdvice(
  input: ProviderAdviceInput,
  bar: { folderIncomplete: boolean; actionHref: string | null },
  locale: Locale,
  query: string,
): ProviderAdvice[] {
  const covers = (page: string) => bar.actionHref?.split(/[?#]/u)[0] === `/${locale}/sous-traitant/${page}`;
  return buildProviderAdvice({
    ...input,
    regionCount: bar.folderIncomplete ? null : input.regionCount,
    consultationsDue: covers("consultations") ? null : input.consultationsDue,
    matriciaOverdue: covers("facturation/factures-matricia") ? null : input.matriciaOverdue,
  }, locale, query);
}
