import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProcessStep } from "@/modules/shared/shell/admin-process-strip";
import type { AdminSpaceId } from "./admin-nav";

/** Film métier 1→11 (ordonnancement Matricia). */
export type FilmStepNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type AdminFilmContext = {
  step: FilmStepNumber;
  title: string;
  why: string;
  owner: string;
  nextAction: string;
  prevHref: string | null;
  nextHref: string | null;
  steps: ProcessStep[];
};

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}

const FILM_LABELS: Record<FilmStepNumber, { fr: string; ar: string }> = {
  1: { fr: "Préparer la plateforme", ar: "تجهيز المنصة" },
  2: { fr: "Valider le franchisé", ar: "اعتماد صاحب الامتياز" },
  3: { fr: "Inviter le réseau", ar: "دعوة الشبكة" },
  4: { fr: "Inscriptions", ar: "التسجيلات" },
  5: { fr: "Confirmer les acteurs", ar: "تأكيد الفاعلين" },
  6: { fr: "Besoin client", ar: "حاجة العميل" },
  7: { fr: "Mise en relation", ar: "الربط" },
  8: { fr: "Devis", ar: "العروض" },
  9: { fr: "Contrat & signature", ar: "العقد والتوقيع" },
  10: { fr: "Mission", ar: "المهمة" },
  11: { fr: "Argent & suivi", ar: "المال والمتابعة" },
};

function buildSteps(locale: Locale, current: FilmStepNumber): ProcessStep[] {
  return ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const).map((n) => {
    const label = FILM_LABELS[n];
    return {
      id: `film-${n}`,
      label: `${n}. ${t(locale, label.fr, label.ar)}`,
      state: n < current ? "done" : n === current ? "current" : "pending",
    };
  });
}

type SpaceFilmSpec = {
  step: FilmStepNumber;
  whyFr: string;
  whyAr: string;
  ownerFr: string;
  ownerAr: string;
  nextFr: string;
  nextAr: string;
  prevPath: string | null;
  nextPath: string | null;
};

const SPACE_FILM: Partial<Record<AdminSpaceId, SpaceFilmSpec>> = {
  territoires: {
    step: 1,
    whyFr: "Un territoire et un mandat existent avant toute franchise.",
    whyAr: "يجب وجود إقليم وتفويض قبل أي امتياز.",
    ownerFr: "Administration Matricia",
    ownerAr: "إدارة ماتريسيا",
    nextFr: "Valider les mandats (gouvernance)",
    nextAr: "المصادقة على التفويضات (الحوكمة)",
    prevPath: "preparation",
    nextPath: "gouvernance",
  },
  franchises: {
    step: 2,
    whyFr: "Les franchises déjà ouvertes. Une nouvelle commence par une candidature.",
    whyAr: "الامتيازات المفتوحة حالياً. تبدأ الجديدة بترشيح.",
    ownerFr: "Administration Matricia",
    ownerAr: "إدارة ماتريسيا",
    nextFr: "Ouvrir ou instruire une candidature",
    nextAr: "فتح أو دراسة ترشيح",
    prevPath: "gouvernance",
    nextPath: "candidatures-franchise",
  },
  gouvernance: {
    step: 2,
    whyFr: "Une deuxième personne approuve chaque mandat.",
    whyAr: "يوافق شخص ثان على كل تفويض.",
    ownerFr: "Administration Matricia",
    ownerAr: "إدارة ماتريسيا",
    nextFr: "Voir les franchises actives",
    nextAr: "عرض الامتيازات المفعّلة",
    prevPath: "candidatures-franchise",
    nextPath: "franchises",
  },
  providers: {
    step: 5,
    whyFr: "Confirmez qui est l’entreprise avant de lui confier du travail.",
    whyAr: "تأكدوا من هوية المؤسسة قبل إسناد عمل إليها.",
    ownerFr: "Conformité / Administration",
    ownerAr: "الامتثال / الإدارة",
    nextFr: "Décider la qualification par service",
    nextAr: "تقرير التأهيل حسب الخدمة",
    prevPath: "entreprises",
    nextPath: "qualification",
  },
  qualification: {
    step: 5,
    whyFr: "Décidez, service par service, ce que le sous-traitant peut faire.",
    whyAr: "قرروا لكل خدمة ما يمكن للمقاول القيام به.",
    ownerFr: "Conformité / Administration",
    ownerAr: "الامتثال / الإدارة",
    nextFr: "Contrôler capacité et documents",
    nextAr: "مراقبة القدرة والوثائق",
    prevPath: "providers",
    nextPath: "capacite",
  },
  capacite: {
    step: 5,
    whyFr: "Vérifiez ses documents avant de lui envoyer des demandes.",
    whyAr: "راجعوا وثائقه قبل إرسال الطلبات إليه.",
    ownerFr: "Conformité / Administration",
    ownerAr: "الامتثال / الإدارة",
    nextFr: "Ouvrir les diagnostics (après confirmation)",
    nextAr: "فتح التشخيصات (بعد التأكيد)",
    prevPath: "qualification",
    nextPath: "diagnostics",
  },
  diagnostics: {
    step: 6,
    whyFr: "Le client répond aux questions. Vous suivez les résultats.",
    whyAr: "يجيب العميل عن الأسئلة. وأنتم تتابعون النتائج.",
    ownerFr: "Client (dépôt) · Admin (supervision)",
    ownerAr: "العميل (الإيداع) · الإدارة (الإشراف)",
    nextFr: "Suivre les demandes",
    nextAr: "متابعة الطلبات",
    prevPath: "qualification",
    nextPath: "demandes",
  },
  demandes: {
    step: 6,
    whyFr: "Le client décrit son besoin. Vous suivez sa demande.",
    whyAr: "يصف العميل حاجته. وأنتم تتابعون طلبه.",
    ownerFr: "Client (dépôt) · Admin (supervision)",
    ownerAr: "العميل (الإيداع) · الإدارة (الإشراف)",
    nextFr: "Contrôler la mise en relation",
    nextAr: "مراقبة الربط",
    prevPath: "diagnostics",
    nextPath: "matching",
  },
  matching: {
    step: 7,
    whyFr: "Vérifiez quels sous-traitants peuvent recevoir la demande.",
    whyAr: "تحققوا من المقاولات التي يمكنها استلام الطلب.",
    ownerFr: "Système + Admin (contrôle)",
    ownerAr: "النظام + الإدارة (رقابة)",
    nextFr: "Comparer les devis",
    nextAr: "مقارنة العروض",
    prevPath: "demandes",
    nextPath: "devis",
  },
  messagerie: {
    step: 7,
    whyFr: "Lisez les échanges pour comprendre un dossier.",
    whyAr: "اقرؤوا المحادثات لفهم ملف.",
    ownerFr: "Administration (supervision)",
    ownerAr: "الإدارة (إشراف)",
    nextFr: "Revenir aux devis",
    nextAr: "العودة إلى العروض",
    prevPath: "matching",
    nextPath: "devis",
  },
  devis: {
    step: 8,
    whyFr: "Le sous-traitant propose un prix, le client choisit.",
    whyAr: "يقترح المقاول سعراً ويختار العميل.",
    ownerFr: "Prestataire + Client · Admin (supervision)",
    ownerAr: "المزوّد + العميل · الإدارة (إشراف)",
    nextFr: "Superviser contrats et signatures",
    nextAr: "الإشراف على العقود والتوقيعات",
    prevPath: "matching",
    nextPath: "contrats",
  },
  contrats: {
    step: 9,
    whyFr: "Le contrat naît du devis choisi et devient actif une fois signé.",
    whyAr: "ينشأ العقد من العرض المختار ويصبح نشطاً بعد توقيعه.",
    ownerFr: "Parties + Admin (politiques)",
    ownerAr: "الأطراف + الإدارة (السياسات)",
    nextFr: "Suivre les missions",
    nextAr: "متابعة المهام",
    prevPath: "devis",
    nextPath: "missions",
  },
  avenants: {
    step: 9,
    whyFr: "Un avenant change un contrat déjà signé.",
    whyAr: "الملحق يغيّر عقداً موقعاً.",
    ownerFr: "Parties + Admin",
    ownerAr: "الأطراف + الإدارة",
    nextFr: "Revenir au contrat source",
    nextAr: "العودة إلى العقد المصدر",
    prevPath: "contrats",
    nextPath: "contrats",
  },
  missions: {
    step: 10,
    whyFr: "Le sous-traitant travaille, le client accepte.",
    whyAr: "ينفذ المقاول العمل ويقبله العميل.",
    ownerFr: "Prestataire + Client · Admin / litiges",
    ownerAr: "المزوّد + العميل · الإدارة / النزاعات",
    nextFr: "Valider jalons et preuves",
    nextAr: "اعتماد المعالم والأدلة",
    prevPath: "contrats",
    nextPath: "jalons",
  },
  jalons: {
    step: 10,
    whyFr: "Le client accepte chaque étape avant la facture.",
    whyAr: "يقبل العميل كل مرحلة قبل الفاتورة.",
    ownerFr: "Client (acceptation) · Admin (supervision)",
    ownerAr: "العميل (القبول) · الإدارة (إشراف)",
    nextFr: "Facturation clients",
    nextAr: "فوترة العملاء",
    prevPath: "missions",
    nextPath: "facturation-clients",
  },
  documents: {
    step: 10,
    whyFr: "Les fichiers déposés dans les dossiers des clients.",
    whyAr: "الملفات المودعة في ملفات العملاء.",
    ownerFr: "Administration (supervision)",
    ownerAr: "الإدارة (إشراف)",
    nextFr: "Messagerie du dossier",
    nextAr: "مراسلة الملف",
    prevPath: "jalons",
    nextPath: "messagerie",
  },
  litiges: {
    step: 10,
    whyFr: "Vous départagez les deux parties, et remplacez le sous-traitant si besoin.",
    whyAr: "تفصلون بين الطرفين وتستبدلون المقاول عند الحاجة.",
    ownerFr: "Gestion des litiges / Administration",
    ownerAr: "إدارة النزاعات / الإدارة",
    nextFr: "Revenir à la mission",
    nextAr: "العودة إلى المهمة",
    prevPath: "missions",
    nextPath: "missions",
  },
};

/** « Étape 4 sur 11 : Inscriptions » — names the step instead of a bare counter. */
function filmStepTitle(locale: Locale, step: FilmStepNumber): string {
  const name = FILM_LABELS[step];
  return t(locale, `Étape ${step} sur 11 : ${name.fr}`, `الخطوة ${step} من 11: ${name.ar}`);
}

export function adminFilmForSpace(locale: Locale, space: AdminSpaceId, query: string): AdminFilmContext | null {
  const spec = SPACE_FILM[space];
  if (!spec) return null;
  const p = `/${locale}/administration`;
  return {
    step: spec.step,
    title: filmStepTitle(locale, spec.step),
    why: t(locale, spec.whyFr, spec.whyAr),
    owner: t(locale, spec.ownerFr, spec.ownerAr),
    nextAction: t(locale, spec.nextFr, spec.nextAr),
    prevHref: spec.prevPath ? `${p}/${spec.prevPath}${query}` : null,
    nextHref: spec.nextPath ? `${p}/${spec.nextPath}${query}` : null,
    steps: buildSteps(locale, spec.step),
  };
}

export function filmHubChain(locale: Locale): Array<{ id: string; hrefSuffix: string; label: string; lead: string; step: FilmStepNumber }> {
  const fr = locale === "fr";
  return [
    { id: "preparation", hrefSuffix: "preparation", label: fr ? "1. Préparer" : "1. التجهيز", lead: fr ? "Réglages, catalogue et règles avant l’ouverture." : "الإعدادات والفهرس والقواعد قبل الافتتاح.", step: 1 },
    { id: "candidatures-franchise", hrefSuffix: "candidatures-franchise", label: fr ? "2. Franchise" : "2. الامتياز", lead: fr ? "Instruire les candidatures et valider les mandats." : "دراسة الترشيحات واعتماد التفويضات.", step: 2 },
    { id: "invitations-reseau", hrefSuffix: "invitations-reseau", label: fr ? "3. Inviter le réseau" : "3. دعوة الشبكة", lead: fr ? "Suivre les invitations envoyées par les franchisés." : "متابعة الدعوات التي يرسلها أصحاب الامتياز.", step: 3 },
    { id: "entreprises", hrefSuffix: "entreprises", label: fr ? "4. Inscriptions" : "4. التسجيلات", lead: fr ? "Voir les entreprises qui rejoignent le réseau." : "الاطلاع على المؤسسات المنضمة إلى الشبكة.", step: 4 },
    { id: "conformite-clients", hrefSuffix: "conformite-clients", label: fr ? "5. Confirmation" : "5. التأكيد", lead: fr ? "Vérifier l’identité des clients et des prestataires." : "التحقق من هوية العملاء ومقدمي الخدمات.", step: 5 },
    { id: "diagnostics", hrefSuffix: "diagnostics", label: fr ? "6. Besoin" : "6. الحاجة", lead: fr ? "Suivre les diagnostics et les demandes des clients." : "متابعة التشخيصات وطلبات العملاء.", step: 6 },
    { id: "matching", hrefSuffix: "matching", label: fr ? "7. Mise en relation" : "7. الربط", lead: fr ? "Contrôler les prestataires proposés pour chaque besoin." : "مراقبة مقدمي الخدمات المقترحين لكل حاجة.", step: 7 },
    { id: "devis", hrefSuffix: "devis", label: fr ? "8. Devis" : "8. العروض", lead: fr ? "Superviser les devis reçus et le devis retenu." : "الإشراف على العروض المستلمة والعرض المختار.", step: 8 },
    { id: "contrats", hrefSuffix: "contrats", label: fr ? "9. Contrat" : "9. العقد", lead: fr ? "Suivre la signature et l’activation des contrats." : "متابعة توقيع العقود وتفعيلها.", step: 9 },
    { id: "missions", hrefSuffix: "missions", label: fr ? "10. Mission" : "10. المهمة", lead: fr ? "Suivre les jalons, les livrables et les preuves." : "متابعة المراحل والتسليمات والإثباتات.", step: 10 },
    { id: "facturation-clients", hrefSuffix: "facturation-clients", label: fr ? "11. Argent" : "11. المال", lead: fr ? "Facturer, encaisser et payer les prestataires." : "الفوترة والتحصيل ودفع مستحقات مقدمي الخدمات.", step: 11 },
  ];
}

/** Chaîne dossier visible sur le hub Parcours (sous-étapes incluses). */
export function parcoursDossierChain(locale: Locale): Array<{ id: string; hrefSuffix: string; label: string }> {
  const fr = locale === "fr";
  return [
    { id: "diagnostics", hrefSuffix: "diagnostics", label: fr ? "Diagnostic" : "تشخيص" },
    { id: "demandes", hrefSuffix: "demandes", label: fr ? "Demande" : "طلب" },
    { id: "matching", hrefSuffix: "matching", label: fr ? "Mise en relation" : "الربط" },
    { id: "devis", hrefSuffix: "devis", label: fr ? "Devis" : "عرض" },
    { id: "contrats", hrefSuffix: "contrats", label: fr ? "Contrat" : "عقد" },
    { id: "avenants", hrefSuffix: "avenants", label: fr ? "Avenant" : "ملحق" },
    { id: "missions", hrefSuffix: "missions", label: fr ? "Mission" : "مهمة" },
    { id: "jalons", hrefSuffix: "jalons", label: fr ? "Jalons" : "معالم" },
    { id: "documents", hrefSuffix: "documents", label: fr ? "Documents" : "وثائق" },
    { id: "messagerie", hrefSuffix: "messagerie", label: fr ? "Messages" : "رسائل" },
    { id: "litiges", hrefSuffix: "litiges", label: fr ? "Litiges" : "نزاعات" },
  ];
}
