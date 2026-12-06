import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Champs techniques jamais montrés au relecteur (identifiants, versions de ligne, empreintes, horodatages). */
const HIDDEN_KEY = /^(id|code|row_version|version_id|document_hash|hash|correlation_id|idempotency_key|created_by|updated_by|requested_by)$|_id$|_ids$|_hash$|_at$/;

const LABELS: Record<string, { fr: string; ar: string }> = {
  title_fr: { fr: "Titre (français)", ar: "العنوان (بالفرنسية)" },
  title_ar: { fr: "Titre (arabe)", ar: "العنوان (بالعربية)" },
  label_fr: { fr: "Libellé (français)", ar: "التسمية (بالفرنسية)" },
  label_ar: { fr: "Libellé (arabe)", ar: "التسمية (بالعربية)" },
  prompt_fr: { fr: "Question (français)", ar: "السؤال (بالفرنسية)" },
  prompt_ar: { fr: "Question (arabe)", ar: "السؤال (بالعربية)" },
  description_fr: { fr: "Description (français)", ar: "الوصف (بالفرنسية)" },
  description_ar: { fr: "Description (arabe)", ar: "الوصف (بالعربية)" },
  help_fr: { fr: "Aide (français)", ar: "المساعدة (بالفرنسية)" },
  help_ar: { fr: "Aide (arabe)", ar: "المساعدة (بالعربية)" },
  statement_fr: { fr: "Règle (français)", ar: "القاعدة (بالفرنسية)" },
  statement_ar: { fr: "Règle (arabe)", ar: "القاعدة (بالعربية)" },
  version: { fr: "Version", ar: "النسخة" },
  status: { fr: "Statut", ar: "الحالة" },
  position: { fr: "Ordre", ar: "الترتيب" },
  required: { fr: "Obligatoire", ar: "إجباري" },
  answer_type: { fr: "Type de réponse", ar: "نوع الإجابة" },
  options: { fr: "Choix proposés", ar: "الخيارات المقترحة" },
};

export function isVisibleReviewField(key: string): boolean {
  return !HIDDEN_KEY.test(key);
}

export function reviewFieldLabel(key: string, locale: Locale): string {
  const known = LABELS[key];
  if (known) return locale === "ar" ? known.ar : known.fr;
  const words = key.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Valeur lisible : jamais de JSON brut à l’écran. */
export function reviewFieldValue(value: unknown, locale: Locale): string {
  const ar = locale === "ar";
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? (ar ? "نعم" : "Oui") : (ar ? "لا" : "Non");
  if (typeof value === "string" || typeof value === "number" || typeof value === "bigint") return String(value);
  if (Array.isArray(value)) {
    const parts = value.map((item) => reviewFieldValue(item, locale)).filter((item) => item !== "—");
    return parts.length ? parts.join(" · ") : "—";
  }
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    const preferred = ar ? (record.label_ar ?? record.title_ar ?? record.label_fr) : (record.label_fr ?? record.title_fr ?? record.label_ar);
    if (typeof preferred === "string" && preferred) return preferred;
    const parts = Object.entries(record)
      .filter(([key]) => isVisibleReviewField(key))
      .map(([key, item]) => `${reviewFieldLabel(key, locale)} : ${reviewFieldValue(item, locale)}`);
    return parts.length ? parts.join(" ; ") : "—";
  }
  return "—";
}

export function reviewQueueIssueKind(error: { code?: string; message?: string } | null): "MFA_REQUIRED" | "ROLE_MISSING" | "UNAVAILABLE" {
  if (!error) return "UNAVAILABLE";
  const text = `${error.code ?? ""} ${error.message ?? ""}`.toUpperCase();
  if (text.includes("AAL2") || text.includes("MFA")) return "MFA_REQUIRED";
  if (error.code === "42501" || text.includes("FORBIDDEN")) return "ROLE_MISSING";
  return "UNAVAILABLE";
}
