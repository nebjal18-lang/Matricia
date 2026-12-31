import type { Locale } from "@/modules/shared/lib/i18n/locale";

const fr = {
  title: "Identité du sous-traitant",
  lead: "Comparez sa fiche et ses trois documents, puis confirmez.",
  verified: "Identité confirmée",
  revalidation: "Identité à confirmer",
  documents: "Ses documents",
  documentsHint: "Ouvrez chaque document et comparez-le à la fiche.",
  documentNames: ["Document légal", "Document fiscal", "Assurance"],
  openDocument: "Ouvrir",
  missingDocs: "Il manque un document valide",
  missingDocsHint: "Il faut un document légal, un document fiscal et une assurance, déjà vérifiés et à jour.",
  checkDocuments: "Vérifier ses documents",
  decision: "Votre décision",
  confirm: "J’ai ouvert les trois documents et ils correspondent à la fiche.",
  reason: "Ce que vous avez vérifié",
  reasonHint: "10 caractères minimum.",
  submit: "Confirmer cette identité",
  submitting: "Enregistrement…",
  success: "Identité confirmée.",
  declarations: "Le sous-traitant a déclaré que ces informations sont exactes et qu’il peut représenter l’entreprise.",
  backProviders: "Retour aux sous-traitants",
  record: "Voir sa fiche",
  errors: {
    STALE: "La fiche a changé entre-temps. Rechargez la page.",
    FORBIDDEN: "Vous ne pouvez pas confirmer cette identité avec vos droits actuels.",
    DOCUMENTS_REQUIRED: "Il manque un des trois documents vérifiés.",
    VALIDATION: "Cochez la case et écrivez au moins 10 caractères.",
    FAILED: "L’enregistrement a échoué. Réessayez.",
  },
} as const;

const ar = {
  title: "هوية المقاول",
  lead: "قارنوا بطاقته بوثائقه الثلاث ثم أكدوا.",
  verified: "الهوية مؤكدة",
  revalidation: "الهوية بانتظار التأكيد",
  documents: "وثائقه",
  documentsHint: "افتحوا كل وثيقة وقارنوها بالبطاقة.",
  documentNames: ["وثيقة قانونية", "وثيقة ضريبية", "تأمين"],
  openDocument: "فتح",
  missingDocs: "تنقص وثيقة صالحة",
  missingDocsHint: "يلزم وثيقة قانونية ووثيقة ضريبية وتأمين، كلها مراجعة وسارية.",
  checkDocuments: "مراجعة وثائقه",
  decision: "قراركم",
  confirm: "فتحت الوثائق الثلاث وهي مطابقة للبطاقة.",
  reason: "ما الذي راجعتموه",
  reasonHint: "10 أحرف على الأقل.",
  submit: "تأكيد هذه الهوية",
  submitting: "جارٍ التسجيل…",
  success: "تم تأكيد الهوية.",
  declarations: "صرح المقاول بصحة هذه المعلومات وبأنه مخول لتمثيل المؤسسة.",
  backProviders: "العودة إلى المقاولات",
  record: "عرض بطاقته",
  errors: {
    STALE: "تغيرت البطاقة. أعيدوا تحميل الصفحة.",
    FORBIDDEN: "لا تسمح صلاحياتكم بتأكيد هذه الهوية.",
    DOCUMENTS_REQUIRED: "تنقص إحدى الوثائق الثلاث المراجعة.",
    VALIDATION: "ضعوا علامة في الخانة واكتبوا 10 أحرف على الأقل.",
    FAILED: "تعذر التسجيل. أعيدوا المحاولة.",
  },
} as const;

type Text<T> = { readonly [K in keyof T]: T[K] extends string ? string : T[K] extends readonly string[] ? readonly string[] : { readonly [P in keyof T[K]]: string } };
export type ProviderIdentityMessages = Text<typeof fr>;

export function getProviderIdentityMessages(locale: Locale): ProviderIdentityMessages {
  return locale === "ar" ? ar : fr;
}
