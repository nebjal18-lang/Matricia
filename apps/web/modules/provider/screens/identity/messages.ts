import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { IdentityError } from "./model";
const fr = {
  title: "Identité juridique de votre entreprise", lead: "Renseignez les informations légales de votre entreprise, ajoutez les pièces, puis envoyez le tout pour vérification.",
  privacy: "Les données du représentant légal ne sont visibles que par les responsables de votre entreprise et l’équipe conformité de Matricia.",
  profile: "Informations légales", documents: "Ajouter les pièces légales, fiscales et d’assurance", qualification: "Compléter le profil et les pièces de qualification", review: "Envoyer pour vérification", confirm: "Je confirme l’exactitude des informations et des pièces déposées.", pending: "Envoi…", sent: "Informations envoyées. L’équipe conformité de Matricia les vérifie et vous informe du résultat.",
  verified: "Vos informations légales et vos pièces ont été vérifiées par Matricia.", draft: "Informations à compléter puis à envoyer.", submitted: "Envoyé pour vérification", version: "Version actuelle", noProfile: "Aucune information légale n’est encore enregistrée.",
  revision: "Ces informations légales sont déjà vérifiées. Pour les modifier, contactez l’équipe conformité de Matricia.", contact: "Contacter l’équipe conformité", already: "Ces informations ont été envoyées. Toute modification sera vérifiée à nouveau.",
  saveError: "L’enregistrement n’a pas abouti. Rechargez la page puis réessayez ; si des informations déjà vérifiées doivent changer, contactez l’équipe conformité.",
  errors: { VALIDATION: "Vérifiez les champs et cochez la confirmation.", UNAUTHENTICATED: "Votre session a expiré. Reconnectez-vous.", FORBIDDEN: "Votre rôle ne permet pas cette action dans cette entreprise.", CONFLICT: "Le dossier a été modifié entre-temps. Rechargez la page pour voir la dernière version.", DOCUMENTS_REQUIRED: "Complétez votre profil et déposez les trois pièces requises dans la qualification avant l’envoi.", FAILED: "L’envoi n’a pas pu être confirmé. Rechargez la page avant de réessayer." } satisfies Record<IdentityError, string>,
};
const ar: typeof fr = {
  title: "الهوية القانونية لمؤسستكم", lead: "أدخلوا المعلومات القانونية لمؤسستكم، وأضيفوا الوثائق، ثم أرسلوا الكل للتحقق.",
  privacy: "لا يطّلع على بيانات الممثل القانوني إلا مسؤولو مؤسستكم وفريق الامتثال في ماتريسيا.",
  profile: "المعلومات القانونية", documents: "إضافة الوثائق القانونية والضريبية والتأمينية", qualification: "إكمال ملف التأهيل ووثائقه", review: "إرسال للتحقق", confirm: "أؤكد صحة المعلومات والوثائق المودعة.", pending: "جارٍ الإرسال…", sent: "تم إرسال المعلومات. يتحقق منها فريق الامتثال في ماتريسيا ويخبركم بالنتيجة.",
  verified: "تحققت ماتريسيا من معلوماتكم القانونية ووثائقكم.", draft: "معلومات يلزم إكمالها ثم إرسالها.", submitted: "مرسلة للتحقق", version: "النسخة الحالية", noProfile: "لم تُسجل أي معلومات قانونية بعد.",
  revision: "تم التحقق من هذه المعلومات القانونية. لتعديلها، تواصلوا مع فريق الامتثال في ماتريسيا.", contact: "التواصل مع فريق الامتثال", already: "تم إرسال هذه المعلومات. أي تعديل سيخضع لتحقق جديد.",
  saveError: "تعذر الحفظ. أعيدوا تحميل الصفحة وحاولوا مجدداً؛ وإذا لزم تغيير معلومات سبق التحقق منها، تواصلوا مع فريق الامتثال.",
  errors: { VALIDATION: "تحققوا من الحقول وأكدوا صحة المعلومات.", UNAUTHENTICATED: "انتهت الجلسة. أعيدوا تسجيل الدخول.", FORBIDDEN: "دوركم لا يتيح هذا الإجراء في المؤسسة المحددة.", CONFLICT: "تغير الملف. أعيدوا تحميل النسخة الحالية ومراجعتها.", DOCUMENTS_REQUIRED: "أكملوا ملفكم وأودعوا الوثائق الثلاث المطلوبة في التأهيل قبل الإرسال.", FAILED: "تعذر تأكيد الإرسال. أعيدوا تحميل الملف قبل المحاولة مجدداً." },
};
export function providerIdentityMessages(locale: Locale) { return locale === "ar" ? ar : fr; }
