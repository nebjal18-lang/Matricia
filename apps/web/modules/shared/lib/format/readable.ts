import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatDateCasablanca, formatDateTimeCasablanca } from "./display";

/** Values stored for machines, written for people: no JSON, ISO dates or reason codes on screen. */
type Pair = readonly [fr: string, ar: string];

const reasons: Readonly<Record<string, Pair>> = {
  UNAUTHENTICATED: ["Votre session a expiré. Reconnectez-vous.", "انتهت الجلسة. سجلوا الدخول من جديد."],
  MFA_REQUIRED: ["Une vérification par second facteur est requise.", "يلزم التحقق بعامل ثان."],
  MFA: ["Une vérification par second facteur est requise.", "يلزم التحقق بعامل ثان."],
  FORBIDDEN: ["Votre rôle ne permet pas cette action.", "دوركم لا يسمح بهذا الإجراء."],
  VALIDATION: ["Vérifiez les champs saisis.", "تحققوا من الحقول المدخلة."],
  CONFLICT: ["Les données ont changé entre-temps. Actualisez la page.", "تغيرت البيانات. حدّثوا الصفحة."],
  NOT_FOUND: ["Élément introuvable.", "العنصر غير موجود."],
  NO_ORGANIZATION: ["Aucune organisation active n’est rattachée à votre compte.", "لا توجد مؤسسة نشطة مرتبطة بحسابكم."],
  NOT_CONFIGURED: ["Ce service n’est pas encore configuré.", "هذه الخدمة غير مهيأة بعد."],
  UNAVAILABLE: ["Service momentanément indisponible. Réessayez.", "الخدمة غير متاحة مؤقتاً. أعيدوا المحاولة."],
};

export function errorReasonLabel(reason: string | null | undefined, locale: Locale): string {
  const pair = reason && Object.hasOwn(reasons, reason) ? reasons[reason]! : (["L’opération n’a pas abouti.", "لم تكتمل العملية."] as const);
  return pair[locale === "ar" ? 1 : 0];
}

export function readableDate(value: string, locale: Locale): string {
  return value.includes("T") ? formatDateTimeCasablanca(value, locale) : formatDateCasablanca(value, locale);
}

const fields: Readonly<Record<string, Pair>> = {
  REFERENCE_CLIENT: ["Référence client", "مرجع العميل"], ANNEE: ["Année", "السنة"], VOLUME_REALISE: ["Volume réalisé", "الحجم المنجز"],
  UNITE: ["Unité", "الوحدة"], DESCRIPTION: ["Description", "الوصف"], rights: ["Droits", "الحقوق"], obligations: ["Obligations", "الالتزامات"], contract: ["Contrat", "العقد"],
};

export function readableValue(value: unknown, locale: Locale): string {
  const ar = locale === "ar";
  const empty = ar ? "قيمة فارغة" : "Valeur vide";
  if (value === null || value === undefined || value === "") return empty;
  if (typeof value === "boolean") return ar ? (value ? "نعم" : "لا") : value ? "Oui" : "Non";
  if (typeof value === "string") return /^\d{4}-\d{2}-\d{2}(T|$)/u.test(value) ? readableDate(value, locale) : value;
  if (Array.isArray(value)) {
    if (!value.length) return empty;
    const grouped = value.some((item) => typeof item === "object" && item !== null && !("value" in item));
    return grouped
      ? value.map((item, index) => `${index + 1}.\n${readableValue(item, locale)}`).join("\n\n")
      : value.map((item) => readableValue(item, locale)).join(ar ? "، " : ", ");
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("value" in record) {
      const unit = record.unit ?? record.currency;
      return `${readableValue(record.value, locale)}${typeof unit === "string" ? ` ${unit}` : ""}`;
    }
    const entries = Object.entries(record).filter(([key]) => key !== "kind");
    if (!entries.length) return empty;
    return entries.map(([key, item]) => {
      const words = key.replace(/([a-z])([A-Z])/gu, "$1 $2").replaceAll("_", " ").toLowerCase();
      const label = fields[key]?.[ar ? 1 : 0] ?? words.charAt(0).toUpperCase() + words.slice(1);
      const text = readableValue(item, locale);
      return text.includes("\n") ? `${label} :\n${text}` : `${label} : ${text}`;
    }).join("\n");
  }
  return String(value);
}

/** An audit action code as words; used where no translated catalogue of actions exists. */
export function actionWords(code: string): string {
  const words = code.replace(/[._-]+/gu, " ").trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
