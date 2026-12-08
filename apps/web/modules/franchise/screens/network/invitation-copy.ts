import type { Locale } from "@/modules/shared/lib/i18n/locale";

const copy = {
  fr: {
    explanation: "Votre contact reçoit une invitation valable 30 jours. Suivez son statut dans la liste ci-dessous.",
    queued: "Demandes d’envoi enregistrées", skipped: "Contacts déjà invités ou doublons ignorés", phone: "Téléphone du contact (facultatif)",
    language: "Langue de l’invitation", permission: "Je confirme pouvoir contacter ces destinataires dans le cadre de mon mandat.",
    mfa: "Un second facteur est requis pour demander l’envoi. Ouvrez la sécurité du compte, puis reprenez cette page.",
    session: "Votre session a expiré. Reconnectez-vous avant de demander un envoi.",
    unavailable: "L’envoi d’invitations est momentanément indisponible. Aucune invitation n’a été envoyée : réessayez plus tard.",
    rate: "La limite d’invitations de ce mandat est atteinte. Réessayez après la fenêtre de limitation.",
    csvEmpty: "Le fichier ne contient aucune ligne à importer. Ajoutez une ligne par professionnel : nom, e-mail, entreprise.",
    csvTooLarge: "Le fichier est trop volumineux (20 000 caractères au plus). Découpez-le en plusieurs envois.",
    csvTooMany: "50 lignes au plus par envoi. Découpez le fichier en plusieurs envois.",
    csvFormula: "Une cellule commence par =, +, -, @ ou une tabulation : elle serait exécutée comme une formule par un tableur. Retirez ce caractère puis renvoyez le fichier.",
    submit: "Envoyer l’invitation", csv: "Envoyer les invitations", security: "Sécurité du compte",
  },
  ar: {
    explanation: "يتلقى جهة الاتصال دعوة صالحة لمدة 30 يوماً. تابعوا حالتها في القائمة أدناه.",
    queued: "طلبات الإرسال المسجّلة", skipped: "جهات سبق دعوتها أو تكرارات تم تجاهلها", phone: "هاتف جهة الاتصال (اختياري)",
    language: "لغة الدعوة", permission: "أؤكّد إمكانية التواصل مع هؤلاء المستلمين في إطار تفويضي.",
    mfa: "يلزم عامل تحقق ثانٍ لطلب الإرسال. افتحوا أمان الحساب ثم عودوا إلى هذه الصفحة.",
    session: "انتهت جلستكم. سجّلوا الدخول قبل طلب الإرسال.",
    unavailable: "إرسال الدعوات غير متاح مؤقتاً. لم تُرسل أي دعوة: أعيدوا المحاولة لاحقاً.",
    rate: "تم بلوغ حد الدعوات لهذا التفويض. أعيدوا المحاولة بعد انتهاء فترة الحد.",
    csvEmpty: "لا يحتوي الملف على أي سطر للاستيراد. أضيفوا سطراً لكل مهني: الاسم، البريد الإلكتروني، المقاولة.",
    csvTooLarge: "الملف كبير جداً (20 000 حرف على الأكثر). قسِّموه إلى عدة إرسالات.",
    csvTooMany: "50 سطراً على الأكثر في كل إرسال. قسِّموا الملف إلى عدة إرسالات.",
    csvFormula: "تبدأ خلية بـ = أو + أو - أو @ أو بعلامة جدولة: سيُنفِّذها برنامج الجداول كصيغة. احذفوا هذا الحرف ثم أعيدوا إرسال الملف.",
    submit: "إرسال الدعوة", csv: "إرسال الدعوات", security: "أمان الحساب",
  },
} as const;

export const networkInvitationCopy = (locale: Locale) => copy[locale];
