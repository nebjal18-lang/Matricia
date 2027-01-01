import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminSpaceId } from "./admin-nav";
import { spaceHref } from "./screen-catalog";

export type RecordAction = { id: string; href: string; label: string; primary?: boolean };
export type RecordRule = { title: string; detail: string };
type RecordRef = { id: string; organizationId?: string | undefined; status?: string | undefined };

/**
 * Spaces where the administration decides: the server runs a command for each of them.
 * Everywhere else the client, the provider or the signatures decide, so no decision form is offered.
 */
const decisionPages: Partial<Record<AdminSpaceId, "decision" | "consultation">> = {
  providers: "decision",
  qualification: "decision",
  capacite: "decision",
  gouvernance: "decision",
  litiges: "decision",
  matching: "consultation",
};

export function administrationDecides(space: AdminSpaceId): boolean {
  return space in decisionPages;
}

/** Who decides when the administration does not. */
export function recordRule(locale: Locale, space: AdminSpaceId): RecordRule | null {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const rules: Partial<Record<AdminSpaceId, RecordRule>> = {
    diagnostics: {
      title: t("Personne ne valide un diagnostic", "لا أحد يصادق على التشخيص"),
      detail: t("Le client répond, puis la plateforme calcule le résultat. Un résultat vous semble faux ? Corrigez le questionnaire.", "يجيب العميل ثم تحسب المنصة النتيجة. إذا بدت النتيجة خاطئة فصححوا الاستبيان."),
    },
    demandes: {
      title: t("Le client décide de sa demande", "العميل هو من يقرر بشأن طلبه"),
      detail: t("Il la décrit et la complète dans son espace. Vous suivez les sous-traitants proposés.", "يصفها ويكملها من مساحته. وأنتم تتابعون المقاولين المقترحين."),
    },
    devis: {
      title: t("Le client choisit le devis", "العميل هو من يختار العرض"),
      detail: t("Le sous-traitant l’envoie. Le client l’accepte ou demande une nouvelle version.", "يرسله المقاول. ثم يقبله العميل أو يطلب نسخة جديدة."),
    },
    contrats: {
      title: t("Les signatures activent le contrat", "التوقيعات هي التي تفعّل العقد"),
      detail: t("Il devient actif quand le client et le sous-traitant ont signé.", "يصبح نشطاً عندما يوقع العميل والمقاول."),
    },
    avenants: {
      title: t("Les signatures activent l’avenant", "التوقيعات هي التي تفعّل الملحق"),
      detail: t("Il s’applique quand le client et le sous-traitant ont signé.", "يُطبق عندما يوقع العميل والمقاول."),
    },
    missions: {
      title: t("Le client clôt la mission", "العميل هو من ينهي المهمة"),
      detail: t("Le sous-traitant livre, le client accepte. En cas de désaccord, l’un des deux ouvre un litige et vous le tranchez.", "يسلم المقاول ويقبل العميل. عند الخلاف يفتح أحدهما نزاعاً وأنتم تفصلون فيه."),
    },
    jalons: {
      title: t("Le client accepte le jalon", "العميل هو من يقبل المرحلة"),
      detail: t("Le sous-traitant dépose ses preuves. Le client accepte ou demande une correction.", "يودع المقاول أدلته. ثم يقبل العميل أو يطلب تصحيحاً."),
    },
    messagerie: {
      title: t("Rien à décider ici", "لا شيء للتقرير هنا"),
      detail: t("Vous lisez pour comprendre le dossier. Un désaccord se règle dans les litiges.", "تقرؤون لفهم الملف. أما الخلاف فيُحل في النزاعات."),
    },
    franchises: {
      title: t("Deux personnes décident pour une franchise", "شخصان يقرران بشأن الامتياز"),
      detail: t("Le mandat vient d’une candidature acceptée. Un autre administrateur l’approuve ou le refuse.", "يأتي التفويض من ترشيح مقبول. ثم يوافق عليه مسؤول آخر أو يرفضه."),
    },
    territoires: {
      title: t("Deux personnes décident pour un mandat", "شخصان يقرران بشأن التفويض"),
      detail: t("Le mandat vient d’une candidature acceptée. Un autre administrateur l’approuve ou le refuse.", "يأتي التفويض من ترشيح مقبول. ثم يوافق عليه مسؤول آخر أو يرفضه."),
    },
    documents: {
      title: t("La pièce se vérifie dans le dossier du client", "تُراجع الوثيقة في ملف العميل"),
      detail: t("Le fichier et votre décision y sont côte à côte.", "هناك تجدون الملف وقراركم جنباً إلى جنب."),
    },
  };
  return rules[space] ?? null;
}

/** A record already decided offers no decision. Without a status, the decision page answers. */
function isOpen(status: string | undefined, open: RegExp) {
  return !status || open.test(status.toUpperCase());
}

/** What the administration can really do with one record. The first entry is the main action. */
export function recordActions(locale: Locale, space: AdminSpaceId, query: string, row: RecordRef, complianceCaseId?: string | null): RecordAction[] {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const admin = (path: string) => `/${locale}/administration/${path}${query}`;
  const decide = (label: string): RecordAction => ({ id: "decide", href: spaceHref(locale, space, query, row.id, decisionPages[space]), label, primary: true });
  switch (space) {
    case "providers":
      return [
        decide(t("Décider pour cette entreprise", "اتخاذ قرار بشأن هذه المؤسسة")),
        ...(row.organizationId
          ? [
              { id: "edit", href: admin(`entreprises/${row.organizationId}/modifier`), label: t("Modifier ses informations", "تعديل معلوماتها") },
              { id: "archive", href: admin(`entreprises/${row.organizationId}/archiver`), label: t("Suspendre ou archiver", "تعليق أو أرشفة") },
            ]
          : []),
      ];
    case "qualification":
      return [decide(t("Décider de la qualification", "اتخاذ قرار التأهيل"))];
    case "capacite":
      return [decide(t("Vérifier ce document", "مراجعة هذه الوثيقة"))];
    case "gouvernance":
      return isOpen(row.status, /PENDING|SUBMITTED|REVIEW/u) ? [decide(t("Approuver ou refuser", "الموافقة أو الرفض"))] : [];
    case "litiges":
      return isOpen(row.status, /MEDIATION|APPEALED|WARNING/u) ? [decide(t("Trancher le litige", "الفصل في النزاع"))] : [];
    case "matching":
      return [decide(t("Préparer la consultation", "إعداد الاستشارة"))];
    case "documents":
      return [
        ...(complianceCaseId ? [{ id: "review", href: admin(`conformite-clients/${complianceCaseId}`), label: t("Vérifier dans le dossier du client", "المراجعة في ملف العميل"), primary: true }] : []),
        { id: "reuse", href: spaceHref(locale, space, query, row.id, "reutilisation"), label: t("Utiliser dans un autre dossier", "استخدامها في ملف آخر") },
      ];
    case "franchises":
    case "territoires":
      return [
        { id: "governance", href: spaceHref(locale, "gouvernance", query), label: t("Voir les décisions en attente", "عرض القرارات المعلقة"), primary: true },
      ];
    case "diagnostics":
      return [{ id: "questionnaires", href: admin("catalogue/questionnaires/revues"), label: t("Voir les questionnaires", "عرض الاستبيانات") }];
    case "missions":
    case "jalons":
    case "messagerie":
      return [{ id: "disputes", href: admin("litiges"), label: t("Voir les litiges", "عرض النزاعات") }];
    default:
      return [];
  }
}
