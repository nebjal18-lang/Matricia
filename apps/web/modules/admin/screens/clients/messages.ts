import type { Locale } from "@/modules/shared/lib/i18n/locale";

const fr = {
  mfaTitle: "Activez la double authentification",
  mfaBody: "Elle est obligatoire pour voir les dossiers des clients.",
  configureMfa: "Activer maintenant",
};
const ar: typeof fr = {
  mfaTitle: "فعّلوا التحقق بخطوتين",
  mfaBody: "هو إلزامي للاطلاع على ملفات العملاء.",
  configureMfa: "التفعيل الآن",
};

export const getAdminClientMessages = (locale: Locale) => (locale === "ar" ? ar : fr);
