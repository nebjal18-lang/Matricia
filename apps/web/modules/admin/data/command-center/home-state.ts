import type { PreparationOverview } from "@/modules/admin/screens/delivery-preparation/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminWorkSummary } from "./view-model";

/** Machine d’état du tableau de bord (Gold Master §18). */
export type AdminGlobalState = "NORMAL" | "ACTION_REQUIRED" | "SLA_BREACH" | "EXCEPTION";

export function adminGlobalState(summary: Pick<AdminWorkSummary, "ordered" | "overdue" | "exceptions">): AdminGlobalState {
  if (summary.exceptions > 0) return "EXCEPTION";
  if (summary.overdue > 0) return "SLA_BREACH";
  if (summary.ordered.length > 0) return "ACTION_REQUIRED";
  return "NORMAL";
}

export function adminGlobalStateCopy(state: AdminGlobalState, locale: Locale): { label: string; detail: string; tone: "ok" | "warn" | "danger" } {
  const fr = locale !== "ar";
  switch (state) {
    case "NORMAL":
      return { label: fr ? "Tout est à jour" : "كل شيء محدّث", detail: fr ? "Aucun dossier n’attend de décision." : "لا يوجد ملف ينتظر قراراً.", tone: "ok" };
    case "ACTION_REQUIRED":
      return { label: fr ? "Dossiers à traiter" : "ملفات للمعالجة", detail: fr ? "Des dossiers attendent une décision, dans les délais." : "ملفات تنتظر قراراً ضمن الآجال.", tone: "warn" };
    case "SLA_BREACH":
      return { label: fr ? "Délais dépassés" : "آجال متجاوزة", detail: fr ? "Au moins un dossier a dépassé son délai : traitez-le en premier." : "ملف واحد على الأقل تجاوز أجله: عالجه أولاً.", tone: "danger" };
    case "EXCEPTION":
      return { label: fr ? "Cas hors procédure" : "حالات خارج المسطرة", detail: fr ? "Au moins un dossier sort du parcours normal et demande une revue humaine." : "ملف واحد على الأقل خارج المسار العادي ويتطلب مراجعة بشرية.", tone: "danger" };
  }
}

export type LaunchReadinessItem = { id: string; label: string; detail: string; done: boolean; href: string };
export type LaunchReadiness = { items: LaunchReadinessItem[]; done: number; total: number; ready: boolean };

/** Checklist « Prêt à lancer ? » calculée depuis la préparation de livraison réelle. */
export function buildLaunchReadiness(overview: PreparationOverview, locale: Locale, query: string): LaunchReadiness {
  const fr = locale !== "ar";
  const base = `/${locale}/administration/preparation${query}`;
  const anchor = (id: string) => `${base}#${id}`;
  const arabicPending = overview.services_pending + overview.categories_pending;
  const items: LaunchReadinessItem[] = [
    {
      id: "catalog-ar",
      label: fr ? "Catalogue traduit en arabe" : "الدليل مترجم إلى العربية",
      detail: arabicPending === 0
        ? (fr ? "Tous les services et catégories ont un nom arabe." : "كل الخدمات والفئات لها اسم عربي.")
        : (fr ? `${arabicPending} nom(s) arabe(s) à reprendre.` : `${arabicPending} اسم عربي يجب استكماله.`),
      done: arabicPending === 0,
      href: anchor("catalogue"),
    },
    {
      id: "legal",
      label: fr ? "Mentions légales" : "البيانات القانونية",
      detail: fr ? `${overview.legal_drafted} sur ${overview.legal_total} renseignées.` : `${overview.legal_drafted} من ${overview.legal_total} مكتملة.`,
      done: overview.legal_drafted >= overview.legal_total,
      href: anchor("legal"),
    },
    {
      id: "box",
      label: fr ? "Boxes et formules" : "الصناديق والصيغ",
      detail: overview.box_drafted > 0
        ? (fr ? `${overview.box_drafted} réglage(s) de Box renseigné(s).` : `${overview.box_drafted} إعداد صندوق مكتمل.`)
        : (fr ? "Aucune Box n’est encore définie." : "لم يُحدَّد أي صندوق بعد."),
      done: overview.box_drafted > 0,
      href: anchor("box"),
    },
    {
      id: "integrations",
      label: fr ? "Services externes (signature, paiement, e-mail…)" : "الخدمات الخارجية (التوقيع، الدفع، البريد…)",
      detail: fr ? `${overview.integrations_drafted} sur ${overview.integrations_total} configurés.` : `${overview.integrations_drafted} من ${overview.integrations_total} مهيأة.`,
      done: overview.integrations_drafted >= overview.integrations_total,
      href: anchor("integrations"),
    },
    {
      id: "release",
      label: fr ? "Décisions de mise en service" : "قرارات التشغيل",
      detail: fr ? `${overview.release_drafted} sur ${overview.release_total} consignées (CNDP, fiscalité, recette…).` : `${overview.release_drafted} من ${overview.release_total} مسجلة.`,
      done: overview.release_drafted >= overview.release_total,
      href: anchor("release"),
    },
  ];
  const done = items.filter((item) => item.done).length;
  return { items, done, total: items.length, ready: done === items.length };
}
