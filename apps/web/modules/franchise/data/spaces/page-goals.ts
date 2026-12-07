import type { FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import type { FranchiseSpaceBoardData } from "@/modules/franchise/data/spaces/demo";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Pages whose header already carries the main button (services, questionnaires, rules,
 * network) get no second action here, so each page keeps a single main action.
 *
 * « Où vous en êtes » and the single next action of each franchise page
 * (refonte V2, phase 2, fiches 0.1 of docs/refonte-espace-franchise/PLAN.md).
 * Pure: computed from data the page already loaded, never from invented values.
 */

export type PageGoal = { status: string; nextAction?: { href: string; label: string } | undefined };

const active = (status: string) => status !== "ARCHIVED" && status !== "RETIRED";

export type LibraryGoalPage = "library" | "services" | "questionnaires" | "rules" | "validations";

export function libraryPageGoal(page: LibraryGoalPage, workspace: Pick<FranchiseLibraryWorkspace, "services" | "questionnaires" | "rules" | "counts">, locale: Locale, query: string): PageGoal {
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const base = `/${locale}/franchise`;
  const services = workspace.services.filter((item) => active(item.status)).length;
  const questionnaires = workspace.questionnaires.filter((item) => active(item.status)).length;
  const rules = workspace.rules.filter((item) => active(item.status)).length;
  const { drafts, inReview, returns, published } = workspace.counts;
  const corrections = { href: `${base}/validations${query}`, label: t("Corriger les retours", "تصحيح العناصر المعادة") };
  const newService = { href: `${base}/services/nouveau${query}`, label: t("Créer un service", "إنشاء خدمة") };
  const newQuestionnaire = { href: `${base}/questionnaires/nouveau${query}`, label: t("Créer un questionnaire", "إنشاء استبيان") };
  const newRule = { href: `${base}/regles/nouvelle${query}`, label: t("Créer une règle", "إنشاء قاعدة") };
  switch (page) {
    case "library":
      return {
        status: t(`${services} service(s), ${questionnaires} questionnaire(s), ${rules} règle(s) ; ${published} publié(s)`, `${services} خدمة، ${questionnaires} استبيان، ${rules} قاعدة؛ ${published} منشور`),
        nextAction: returns > 0 ? corrections : services === 0 ? newService : questionnaires === 0 ? newQuestionnaire : rules === 0 ? newRule : undefined,
      };
    case "services":
      return { status: t(`${services} service(s) dans votre bibliothèque`, `${services} خدمة في مكتبتكم`) };
    case "questionnaires":
      return { status: t(`${questionnaires} questionnaire(s) dans votre bibliothèque`, `${questionnaires} استبيان في مكتبتكم`) };
    case "rules":
      return { status: t(`${rules} règle(s) dans votre bibliothèque`, `${rules} قاعدة في مكتبتكم`) };
    case "validations":
      return {
        status: t(`${returns} à corriger · ${inReview} en validation · ${drafts} brouillon(s)`, `${returns} للتصحيح · ${inReview} قيد المصادقة · ${drafts} مسودة`),
        nextAction: returns === 0 && inReview === 0 && drafts === 0 ? { href: `${base}/bibliotheque${query}`, label: t("Ouvrir la bibliothèque", "فتح المكتبة") } : undefined,
      };
  }
}

export type SpaceGoalPage = "requests" | "followups" | "quality" | "documents" | "messages" | "network" | "finance";

export function spacePageGoal(page: SpaceGoalPage, board: Pick<FranchiseSpaceBoardData, "requests" | "followups" | "quality" | "documents" | "renewals" | "messages" | "unavailableSections" | "providerDossiers" | "finance">, locale: Locale, query: string): PageGoal | null {
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const base = `/${locale}/franchise`;
  const unavailable = new Set(board.unavailableSections ?? []);
  switch (page) {
    case "requests":
      if (unavailable.has("CRM")) return null;
      return board.requests.length === 0
        ? { status: t("Aucune demande client pour le moment.", "لا توجد طلبات عملاء حاليًا."), nextAction: { href: `${base}/clients/inviter${query}`, label: t("Inviter un client", "دعوة عميل") } }
        : { status: t(`${board.requests.length} demande(s) client suivie(s)`, `${board.requests.length} طلب عميل قيد المتابعة`) };
    case "followups":
      if (unavailable.has("FOLLOWUPS")) return null;
      return { status: board.followups.length === 0 ? t("Aucune relance à faire.", "لا توجد متابعات مطلوبة.") : t(`${board.followups.length} relance(s) à suivre`, `${board.followups.length} متابعة مطلوبة`) };
    case "quality":
      if (unavailable.has("QUALITY")) return null;
      return board.quality.length === 0
        ? { status: t("Aucun plan correctif ouvert.", "لا توجد خطط تصحيحية مفتوحة."), nextAction: { href: `${base}/fournisseurs${query}`, label: t("Voir mon réseau", "عرض شبكتي") } }
        : { status: t(`${board.quality.length} plan(s) correctif(s) à suivre`, `${board.quality.length} خطة تصحيحية للمتابعة`) };
    case "documents": {
      const expiring = board.renewals.length;
      return { status: t(`${board.documents.length} document(s) · ${expiring} à renouveler`, `${board.documents.length} وثيقة · ${expiring} للتجديد`) };
    }
    case "network":
      if (unavailable.has("OPERATIONS")) return null;
      return {
        status: board.providerDossiers.length === 0 ? t("Aucun professionnel dans votre réseau : invitez-en un pour que vos clients reçoivent des devis.", "لا يوجد مهنيون في شبكتكم: ادعوا مهنيًا ليتلقى عملاؤكم عروض الأسعار.") : t(`${board.providerDossiers.length} professionnel(s) dans votre réseau`, `${board.providerDossiers.length} مهني في شبكتكم`),
      };
    case "finance": {
      const statements = board.finance.filter((row) => row.kind === "statement").length;
      return { status: statements === 0 ? t("Aucun relevé émis : le premier suit la première clôture.", "لا يوجد كشف صادر: يصدر الأول بعد أول إقفال.") : t(`${statements} relevé(s) émis`, `${statements} كشف صادر`) };
    }
    case "messages":
      return { status: board.messages.length === 0 ? t("Aucune conversation.", "لا توجد محادثات.") : t(`${board.messages.length} conversation(s)`, `${board.messages.length} محادثة`) };
  }
}
