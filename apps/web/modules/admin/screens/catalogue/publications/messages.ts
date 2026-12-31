import type { Locale } from "@/modules/shared/lib/i18n/locale";

const fr = {
  nav: "Navigation des publications", back: "Retour au catalogue", language: "العربية", eyebrow: "Catalogue gouverné", title: "Versions du catalogue",
  description: "Voyez la version en ligne de chaque bibliothèque. Reprenez une ancienne version si besoin.",
  unavailable: "Publications indisponibles. Vérifiez la bibliothèque, vos droits de revue et l’authentification renforcée si exigée.", forbidden: "Ce module est réservé aux gestionnaires du catalogue.", retry: "Réessayer", noLibraries: "Aucune bibliothèque accessible.",
  releases: "version(s) visible(s)", current: "En ligne",
  online: "En ligne",
  offline: "Pas encore publiée",
  noCurrent: "Aucune version en ligne pour l’instant.",
  yes: "Oui",
  no: "Non",
  choose: "Choisir",
  currentSince: (day: string) => `En ligne depuis le ${day}.`,
  versionOf: (day: string) => `Version du ${day}`, history: "Historique des versions", noReleases: "Aucune version visible pour cette bibliothèque.",
  truncated: "L’historique est limité aux 200 versions les plus récentes. Affinez par bibliothèque si nécessaire.", snapshot: "Empreinte", effective: "Prise d’effet", approval: "Approbation demandée",
  rollbackTitle: "Reprendre une ancienne version", rollbackDescription: "La version choisie est recopiée dans une nouvelle version. L’historique reste intact.",
  target: "Version à reprendre", releaseKey: "Clé de la nouvelle version", confirm: "Je confirme la reprise de cette version.", rollback: "Reprendre cette version", rollingBack: "Enregistrement…",
  aal2: "Confirmez votre code de sécurité pour reprendre une ancienne version.", noRollback: "Aucune version antérieure à reprendre.", success: "La nouvelle version est prévue.", result: "Nouvelle version",
  errors: { VALIDATION: "Choisissez une version et cochez la confirmation.", UNAUTHENTICATED: "Votre session a expiré.", FORBIDDEN: "Votre rôle ne permet pas cette action.", AAL2_REQUIRED: "Confirmez d’abord votre code de sécurité.", CONFLICT: "La version a changé ou cette commande existe déjà. Actualisez la page.", FAILED: "La commande n’a pas abouti." },
  statuses: { DRAFT: "Brouillon", IN_REVIEW: "En revue", APPROVED: "Approuvée", SCHEDULED: "Planifiée", PUBLISHING: "Publication", PUBLISHED: "Publiée", FAILED: "Échec", DEAD_LETTER: "Intervention requise", CANCELLED: "Annulée", RETIRED: "Retirée", ARCHIVED: "Archivée" },
};
const ar: typeof fr = {
  nav: "التنقل في الإصدارات", back: "العودة إلى الدليل", language: "Français", eyebrow: "دليل محكوم", title: "إصدارات الدليل",
  description: "اطلعوا على الإصدار المنشور لكل مكتبة وارجعوا إلى إصدار سابق عند الحاجة.",
  unavailable: "الإصدارات غير متاحة. تحققوا من المكتبة وصلاحيات المراجعة والتحقق القوي (AAL2) عند اللزوم.", forbidden: "هذه الوحدة مخصصة لمسؤولي الدليل.", retry: "إعادة المحاولة", noLibraries: "لا توجد مكتبة متاحة.",
  releases: "إصدارات ظاهرة", current: "منشور حالياً",
  online: "منشور",
  offline: "غير منشور بعد",
  noCurrent: "لا يوجد إصدار منشور حالياً.",
  yes: "نعم",
  no: "لا",
  choose: "اختاروا",
  currentSince: (day: string) => `منشور منذ ${day}.`,
  versionOf: (day: string) => `إصدار ${day}`, history: "سجل الإصدارات", noReleases: "لا يوجد إصدار ظاهر لهذه المكتبة.",
  truncated: "السجل محدود بأحدث 200 إصدار. صفِّ حسب المكتبة عند الحاجة.", snapshot: "البصمة", effective: "بدء السريان", approval: "تلزم الموافقة",
  rollbackTitle: "الرجوع إلى إصدار سابق", rollbackDescription: "يُنسخ الإصدار المختار في إصدار جديد. يبقى السجل كما هو.",
  target: "اللقطة المستهدفة", releaseKey: "مفتاح الإصدار الجديد", confirm: "أؤكد الرجوع إلى هذا الإصدار.", rollback: "الرجوع إلى هذا الإصدار", rollingBack: "جارٍ الجدولة…",
  aal2: "أكدوا رمز الأمان للرجوع إلى إصدار سابق.", noRollback: "لا توجد لقطة سابقة مؤهلة.", success: "تمت برمجة الإصدار الجديد.", result: "الإصدار الجديد",
  errors: { VALIDATION: "اختاروا إصداراً وأكدوا.", UNAUTHENTICATED: "انتهت الجلسة.", FORBIDDEN: "دوركم لا يسمح بهذا الإجراء.", AAL2_REQUIRED: "أكدوا أولاً رمز الأمان.", CONFLICT: "تغير الإصدار أو سبق تسجيل الأمر. حدّث الصفحة.", FAILED: "تعذر تنفيذ الأمر." },
  statuses: { DRAFT: "مسودة", IN_REVIEW: "قيد المراجعة", APPROVED: "معتمد", SCHEDULED: "مجدول", PUBLISHING: "قيد النشر", PUBLISHED: "منشور", FAILED: "فشل", DEAD_LETTER: "يتطلب تدخلاً", CANCELLED: "ملغى", RETIRED: "مسحوب", ARCHIVED: "مؤرشف" },
};
export type PublicationMessages = typeof fr;
export function getPublicationMessages(locale: Locale): PublicationMessages { return locale === "ar" ? ar : fr; }
