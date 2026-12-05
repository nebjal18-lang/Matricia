import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type FranchiseHomeCounts = { drafts: number; inReview: number; returns: number; published: number };
export type FranchiseHomePriority = { key: "returns" | "drafts" | "inReview" | "start" | "upToDate"; title: string; detail: string; href: string; action: string; tone: "peach" | "sky" | "violet" | "mint" };

const plural = (n: number, one: string, many: string) => (n > 1 ? many : one);

/**
 * « À faire maintenant » of the franchise home, ordered by urgency: Matricia returns first,
 * then drafts to submit. Always returns at least one item so the block is never empty.
 */
export function franchiseHomePriorities(counts: FranchiseHomeCounts, locale: Locale, query: string): FranchiseHomePriority[] {
  const ar = locale === "ar";
  const base = `/${locale}/franchise`;
  const items: FranchiseHomePriority[] = [];
  if (counts.returns > 0) items.push({
    key: "returns",
    title: ar ? `${counts.returns} عنصر أعادته Matricia للتصحيح` : `${counts.returns} ${plural(counts.returns, "élément à corriger", "éléments à corriger")} après le retour de Matricia`,
    detail: ar ? "اقرؤوا التعليق وصححوا المسودة ثم أعيدوا تقديمها." : "Lisez le commentaire, corrigez le brouillon puis soumettez-le de nouveau.",
    href: `${base}/validations/corrections${query}`,
    action: ar ? "تصحيح" : "Corriger",
    tone: "peach",
  });
  if (counts.drafts > 0) items.push({
    key: "drafts",
    title: ar ? `${counts.drafts} مسودة جاهزة للإكمال` : `${counts.drafts} ${plural(counts.drafts, "brouillon à finaliser", "brouillons à finaliser")}`,
    detail: ar ? "أكملوا المحتوى بالفرنسية والعربية ثم قدّموه إلى Matricia." : "Complétez le contenu en français et en arabe, puis soumettez-le à Matricia.",
    href: `${base}/validations/brouillons${query}`,
    action: ar ? "إكمال" : "Finaliser",
    tone: "sky",
  });
  if (counts.inReview > 0) items.push({
    key: "inReview",
    title: ar ? `${counts.inReview} عنصر قيد المراجعة لدى Matricia` : `${counts.inReview} ${plural(counts.inReview, "élément en cours d’examen", "éléments en cours d’examen")} par Matricia`,
    detail: ar ? "لا إجراء مطلوب منكم: ستُشعرون عند صدور القرار." : "Aucune action de votre part : vous serez prévenu dès la décision.",
    href: `${base}/validations/en-cours${query}`,
    action: ar ? "متابعة" : "Suivre",
    tone: "violet",
  });
  if (items.length > 0) return items;
  if (counts.published === 0) return [{
    key: "start",
    title: ar ? "أنشئوا خدمتكم الأولى" : "Créez votre premier service",
    detail: ar ? "صِفوا الخدمة ثم أضيفوا أسئلتها وقواعدها قبل تقديمها إلى Matricia." : "Décrivez le service, ajoutez ses questions et ses règles, puis soumettez-le à Matricia.",
    href: `${base}/services/nouveau${query}`,
    action: ar ? "إنشاء خدمة" : "Créer un service",
    tone: "sky",
  }];
  return [{
    key: "upToDate",
    title: ar ? "مكتبتكم محدَّثة" : "Votre bibliothèque est à jour",
    detail: ar ? `${counts.published} محتوى منشور ومتاح لعملائكم.` : `${counts.published} ${plural(counts.published, "contenu publié et disponible", "contenus publiés et disponibles")} pour vos clients.`,
    href: `${base}/bibliotheque${query}`,
    action: ar ? "عرض المكتبة" : "Voir la bibliothèque",
    tone: "mint",
  }];
}
