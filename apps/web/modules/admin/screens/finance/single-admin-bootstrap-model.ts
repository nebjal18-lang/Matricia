import type { SingleAdminBootstrapFailure } from "@/modules/admin/data/single-admin-bootstrap/repository";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

type Copy = {
  title: string; lead: string; activeUntil: string; activeOther: string; secondAdmin: string; eligible: string;
  days: string; reason: string; reasonHint: string; confirm: string; enable: string; revokeTitle: string; revoke: string; pending: string; saved: string;
  errors: Record<SingleAdminBootstrapFailure, string>;
};

const copy: Record<Locale, Copy> = {
  fr: {
    title: "Mode administrateur unique",
    lead: "Tant qu’un seul administrateur de la plateforme existe, ce mode limité dans le temps lui permet de valider ses propres propositions d’offres et de box. Chaque auto-validation est auditée. Le mode s’arrête de lui-même dès qu’un second administrateur est nommé.",
    activeUntil: "Mode actif jusqu’au",
    activeOther: "Un mode administrateur unique est ouvert par un autre compte.",
    secondAdmin: "Un second administrateur existe : la double validation s’applique et ce mode n’est pas disponible.",
    eligible: "Vous êtes le seul administrateur de la plateforme. Vous pouvez activer ce mode pour 1 à 30 jours.",
    days: "Durée (jours)",
    reason: "Motif",
    reasonHint: "10 caractères minimum, conservé dans le journal d’audit.",
    confirm: "Je comprends que mes propres propositions seront validées sans second regard pendant cette période.",
    enable: "Activer le mode",
    revokeTitle: "Fermer le mode",
    revoke: "Fermer maintenant",
    pending: "Enregistrement…",
    saved: "Enregistré.",
    errors: {
      FORBIDDEN: "Action refusée : rôle de gouvernance financière et authentification renforcée requis.",
      VALIDATION: "Vérifiez la durée (1 à 30 jours), le motif (10 caractères minimum) et la confirmation.",
      SECOND_ADMIN: "Un second administrateur existe : la double validation s’applique.",
      ALREADY_ACTIVE: "Le mode est déjà actif.",
      CAP_REACHED: "Le plafond de 90 jours depuis la première activation est atteint : nommez un second administrateur pour poursuivre la double validation.",
      NOT_ACTIVE: "Aucun mode actif à fermer.",
      STALE: "La situation a changé : rechargez la page.",
      UNAVAILABLE: "Service indisponible, réessayez plus tard.",
    },
  },
  ar: {
    title: "وضع المسؤول الوحيد",
    lead: "ما دام للمنصة مسؤول واحد فقط، يتيح له هذا الوضع المحدود زمنيا المصادقة على مقترحاته الخاصة للعروض والصناديق. تُسجَّل كل مصادقة ذاتية في سجل التدقيق. ينتهي الوضع تلقائيا بمجرد تعيين مسؤول ثانٍ.",
    activeUntil: "الوضع مفعّل إلى غاية",
    activeOther: "وضع المسؤول الوحيد مفتوح من حساب آخر.",
    secondAdmin: "يوجد مسؤول ثانٍ: تُطبَّق المصادقة المزدوجة وهذا الوضع غير متاح.",
    eligible: "أنتم المسؤول الوحيد للمنصة. يمكنكم تفعيل هذا الوضع لمدة من 1 إلى 30 يوما.",
    days: "المدة (بالأيام)",
    reason: "السبب",
    reasonHint: "10 أحرف على الأقل، ويُحفظ في سجل التدقيق.",
    confirm: "أفهم أن مقترحاتي الخاصة ستُعتمد دون مراجعة ثانية خلال هذه المدة.",
    enable: "تفعيل الوضع",
    revokeTitle: "إغلاق الوضع",
    revoke: "إغلاق الآن",
    pending: "جارٍ الحفظ…",
    saved: "تم الحفظ.",
    errors: {
      FORBIDDEN: "إجراء مرفوض: يلزم دور حوكمة مالية ومصادقة معززة.",
      VALIDATION: "تحققوا من المدة (من 1 إلى 30 يوما) والسبب (10 أحرف على الأقل) والتأكيد.",
      SECOND_ADMIN: "يوجد مسؤول ثانٍ: تُطبَّق المصادقة المزدوجة.",
      ALREADY_ACTIVE: "الوضع مفعّل مسبقا.",
      CAP_REACHED: "بلغ سقف 90 يوما منذ التفعيل الأول: عيّنوا مسؤولا ثانيا لمواصلة المصادقة المزدوجة.",
      NOT_ACTIVE: "لا يوجد وضع مفعّل لإغلاقه.",
      STALE: "تغيّر الوضع: أعيدوا تحميل الصفحة.",
      UNAVAILABLE: "الخدمة غير متاحة، أعيدوا المحاولة لاحقا.",
    },
  },
};

export function singleAdminBootstrapCopy(locale: Locale): Copy {
  return copy[locale];
}
