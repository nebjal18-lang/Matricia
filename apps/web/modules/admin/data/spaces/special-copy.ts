import type { Locale } from "@/modules/shared/lib/i18n/locale";

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}

export function specialBoardCopy(locale: Locale, kind: "consultation" | "reuse" | "preferences") {
  if (kind === "consultation") {
    return {
      title: t(locale, "Envoyer la demande aux sous-traitants", "إرسال الطلب إلى المقاولات"),
      lead: t(locale, "Choisissez qui reçoit la demande et la date limite. Un collègue approuve avant l’envoi.", "اختاروا من يستلم الطلب والأجل. يوافق زميل قبل الإرسال."),
      crumb: t(locale, "Nouvelle consultation", "استشارة جديدة"),
    };
  }
  if (kind === "reuse") {
    return {
      title: t(locale, "Réutiliser un document", "إعادة استخدام وثيقة"),
      lead: t(locale, "Rattachez un document déjà déposé à un autre dossier de la même entreprise.", "اربطوا وثيقة مودعة سابقاً بملف آخر للمؤسسة نفسها."),
      crumb: t(locale, "Réutilisation", "إعادة استخدام"),
    };
  }
  return {
    title: t(locale, "Messages automatiques", "الرسائل التلقائية"),
    lead: t(locale, "Les textes que la plateforme envoie, et quand elle les envoie.", "النصوص التي ترسلها المنصة ومتى ترسلها."),
    crumb: t(locale, "Messages automatiques", "الرسائل التلقائية"),
  };
}
