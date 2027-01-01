import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { adminActorLinks,adminParcoursLinks } from "./admin-nav";

export type AdminDirectoryTone = "violet" | "peach" | "mint" | "amber" | "sky" | "plum";

export type AdminDirectoryLink = {
  href: string;
  label: string;
  summary: string;
};

export type AdminDirectoryGroup = {
  id: "actors" | "parcours" | "catalog" | "finance" | "growth" | "ops";
  title: string;
  tone: AdminDirectoryTone;
  links: AdminDirectoryLink[];
};

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}

/** One line per page: address, name shown on the page (FR, AR), and what it is for (FR, AR). */
type Entry = readonly [path: string, fr: string, ar: string, aboutFr: string, aboutAr: string];

const GROUPS: readonly { id: AdminDirectoryGroup["id"]; fr: string; ar: string; tone: AdminDirectoryTone; entries: readonly Entry[] }[] = [
  {
    id: "catalog", fr: "Services et questionnaires", ar: "الخدمات والاستبيانات", tone: "mint",
    entries: [
      ["catalogue", "Catalogue des services", "دليل الخدمات", "Choisir un métier, puis modifier ses services et ses questions.", "اختيار مهنة ثم تعديل خدماتها وأسئلتها."],
      ["catalogue/prediagnostic", "Prédiagnostic", "التقييم الأولي", "Les premières questions posées à un visiteur.", "الأسئلة الأولى المطروحة على الزائر."],
      ["catalogue/validation", "Tester les règles", "اختبار القواعد", "Essayer un questionnaire sans rien enregistrer.", "تجربة استبيان دون تسجيل أي شيء."],
      ["catalogue/questionnaires/revues", "Questionnaires à relire", "استبيانات للمراجعة", "Relire et approuver un questionnaire avant son ouverture.", "مراجعة الاستبيان واعتماده قبل فتحه."],
      ["catalogue/revues", "Changements à relire", "تغييرات للمراجعة", "Relire un changement du catalogue avant sa mise en ligne.", "مراجعة تغيير في الدليل قبل نشره."],
      ["catalogue/publications", "Versions du catalogue", "إصدارات الدليل", "Mettre en ligne une version ou revenir à la précédente.", "نشر إصدار أو الرجوع إلى السابق."],
      ["catalogue/calendrier", "Dates des versions du catalogue", "تواريخ إصدارات الدليل", "Quand chaque version commence et se termine.", "متى يبدأ كل إصدار وينتهي."],
      ["clonage", "Copier un contenu", "نسخ محتوى", "Repartir d’un questionnaire, d’un contrat ou d’une liste existante.", "الانطلاق من استبيان أو عقد أو قائمة موجودة."],
      ["questionnaires/analytique", "Abandons des questionnaires", "التخلي عن الاستبيانات", "Où les clients s’arrêtent avant la fin.", "أين يتوقف العملاء قبل النهاية."],
    ],
  },
  {
    id: "finance", fr: "Finance et abonnements", ar: "المالية والاشتراكات", tone: "amber",
    entries: [
      ["finance", "Finance", "المالية", "Les paiements du jour à enregistrer et à rapprocher.", "مدفوعات اليوم للتسجيل والمطابقة."],
      ["facturation-clients", "Factures clients", "فواتير العملاء", "Préparer, émettre et retrouver une facture.", "إعداد فاتورة وإصدارها والعثور عليها."],
      ["finance/avoirs", "Avoirs", "الإشعارات الدائنة", "Corriger une facture déjà émise.", "تصحيح فاتورة صدرت."],
      ["finance/prestataires", "Paiements des sous-traitants", "مدفوعات المقاولين من الباطن", "Ce que chaque sous-traitant a reçu et doit.", "ما تسلمه كل مقاول وما عليه."],
      ["approbations-finance", "Approbations", "الموافقات المالية", "Les opérations d’argent qui attendent une deuxième personne.", "العمليات المالية التي تنتظر شخصاً ثانياً."],
      ["finance/rapprochements-couts", "Frais à justifier", "رسوم يجب إثباتها", "Joindre la preuve d’un frais avant de le retirer.", "إرفاق إثبات الرسم قبل خصمه."],
      ["finance/regle-commission", "Règle de commission", "قاعدة العمولة", "Le taux de commission et son partage.", "نسبة العمولة وتقسيمها."],
      ["finance/caisse-partenaires", "Caisse 50/50", "الصندوق المشترك 50/50", "Ce que les deux partenaires se partagent.", "ما يتقاسمه الشريكان."],
      ["politiques-contrats", "Clauses et commissions des contrats", "نصوص العقود والعمولات", "Les textes placés dans les nouveaux contrats.", "النصوص المدرجة في العقود الجديدة."],
      ["fiscalite-maroc", "Fiscalité Maroc", "الضرائب بالمغرب", "Les taux de TVA et leur date d’application.", "نسب الضريبة على القيمة المضافة وتاريخ تطبيقها."],
      ["classification-fiscale", "Classer les services", "تصنيف الخدمات ضريبياً", "Choisir la TVA de chaque service.", "اختيار ضريبة كل خدمة."],
      ["statuts-tva", "Statuts TVA des sous-traitants", "الوضعية الضريبية للمقاولين", "Vérifier qui facture la TVA et qui ne la facture pas.", "التحقق ممن يفوتر الضريبة ومن لا يفوترها."],
      ["finance/abonnements", "Offres d’abonnement", "عروض الاشتراك", "Le contenu et le prix de chaque abonnement.", "محتوى كل اشتراك وسعره."],
      ["finance/offres", "Boxes", "الصناديق", "Des services vendus ensemble.", "خدمات تُباع معاً."],
      ["finance/credits", "Crédits", "الأرصدة", "Les packs de crédits et leur journal.", "حزم الأرصدة وسجلها."],
      ["avantages/regles", "Règles d’accès aux avantages", "قواعد الوصول إلى المزايا", "Qui a droit à quel avantage, et combien de fois.", "من يحق له أي ميزة وكم مرة."],
      ["avantages/livraisons", "Avantages en cours", "تنفيذ المزايا", "Les avantages à livrer aux abonnés.", "المزايا الواجب تسليمها للمشتركين."],
      ["avantages/remboursements", "Remboursements d’avantages", "استرجاع أرصدة المزايا", "Rendre les crédits d’un avantage non livré.", "إرجاع أرصدة ميزة لم تُسلَّم."],
      ["achats-groupes", "Achats groupés", "المشتريات المجمعة", "Réunir plusieurs clients pour obtenir un meilleur prix.", "جمع عدة عملاء للحصول على سعر أفضل."],
    ],
  },
  {
    id: "growth", fr: "Marketing et récompenses", ar: "التسويق والمكافآت", tone: "sky",
    entries: [
      ["marketing-autopilot", "Marketing", "التسويق", "Les campagnes, leurs dates et leurs résultats.", "الحملات وتواريخها ونتائجها."],
      ["incitations", "Badges et parrainage", "الشارات والدعوات", "Les badges et les crédits offerts pour une invitation.", "الشارات والأرصدة المهداة مقابل دعوة."],
      ["finance/recompenses", "Crédits de parrainage", "أرصدة الدعوات", "Les crédits à accorder après une invitation réussie.", "الأرصدة الممنوحة بعد دعوة ناجحة."],
      ["relances-franchise", "Relances des franchises", "تذكيرات الامتيازات", "Les rappels envoyés par les franchisés.", "التذكيرات التي يرسلها أصحاب الامتياز."],
    ],
  },
  {
    id: "ops", fr: "Réglages et sécurité", ar: "الإعدادات والأمان", tone: "plum",
    entries: [
      ["command-center", "Centre de pilotage", "مركز القيادة", "Ce qui attend une décision aujourd’hui.", "ما ينتظر قراراً اليوم."],
      ["preparation", "Préparation de la plateforme", "تجهيز المنصة", "Ce qui reste à faire avant l’ouverture.", "ما تبقى قبل الافتتاح."],
      ["configuration", "Configuration de votre plateforme", "إعداد منصتكم", "Les services reliés à la plateforme.", "الخدمات المرتبطة بالمنصة."],
      ["operations", "Opérations", "العمليات", "Les envois bloqués à relancer et l’état des services.", "الإرسالات المتوقفة وحالة الخدمات."],
      ["signatures", "Règles de signature", "قواعد التوقيع", "Comment un contrat doit être signé.", "كيفية توقيع العقد."],
      ["notifications/modeles", "Textes des notifications", "نصوص الإشعارات", "Modifier les messages envoyés, en français et en arabe.", "تعديل الرسائل المرسلة بالفرنسية والعربية."],
      ["confidentialite/inventaire", "Inventaire des données", "جرد البيانات", "Où sont gardées les données de chaque personne.", "أين تُحفظ بيانات كل شخص."],
      ["confidentialite/remise", "Remise des réponses", "تسليم الردود", "Remettre à une personne la copie de ses données.", "تسليم الشخص نسخة من بياناته."],
      ["confidentialite/restrictions", "Usages limités", "الاستعمالات المقيدة", "Arrêter l’usage de certaines données d’une personne.", "وقف استعمال بعض بيانات شخص."],
      ["confidentialite/effacement", "Effacements", "عمليات الحذف", "Effacer ce que la loi permet d’effacer.", "حذف ما يسمح القانون بحذفه."],
      ["anti-abus", "Contrôle des abus", "مراقبة إساءة الاستخدام", "Examiner une activité anormale.", "فحص نشاط غير عادي."],
      ["audit", "Journal d’audit", "سجل التدقيق", "Qui a fait quoi, et quand.", "من فعل ماذا ومتى."],
      ["operations#privacy-file-scans", "Contrôle antivirus des fichiers", "فحص الملفات من الفيروسات", "Les fichiers déposés qui attendent leur contrôle.", "الملفات المودعة التي تنتظر الفحص."],
    ],
  },
];

export function adminDirectoryGroups(locale: Locale, q: string): AdminDirectoryGroup[] {
  const p = `/${locale}`;
  const link = ([path, fr, ar, aboutFr, aboutAr]: Entry): AdminDirectoryLink => {
    const [page, anchor] = path.split("#");
    return { href: `${p}/administration/${page}${q}${anchor ? `#${anchor}` : ""}`, label: t(locale, fr, ar), summary: t(locale, aboutFr, aboutAr) };
  };
  const plain = ({ href, label, summary }: AdminDirectoryLink): AdminDirectoryLink => ({ href, label, summary });
  return [
    {
      id: "actors",
      title: t(locale, "Entreprises et accès", "المؤسسات والوصول"),
      tone: "violet",
      links: [
        ...adminActorLinks(locale, q).map(plain),
        link(["fusion-organisations", "Entreprises en double", "مؤسسات مكررة", "Archiver une fiche créée deux fois.", "أرشفة بطاقة أُنشئت مرتين."]),
      ],
    },
    { id: "parcours", title: t(locale, "Parcours et dossiers", "المسارات والملفات"), tone: "peach", links: adminParcoursLinks(locale, q).map(plain) },
    ...GROUPS.map((group) => ({
      id: group.id,
      title: t(locale, group.fr, group.ar),
      tone: group.tone,
      links: [
        ...group.entries.map(link),
        ...(group.id === "ops" ? [{ href: `${p}/securite/sessions${q}${q.includes("?") ? "&" : "?"}workspace=administration`, label: t(locale, "Sessions", "الجلسات"), summary: t(locale, "Les appareils connectés à votre compte.", "الأجهزة المتصلة بحسابكم.") }] : []),
      ],
    })),
  ];
}

export function adminDirectoryGroup(locale: Locale, q: string, id: AdminDirectoryGroup["id"]) {
  return adminDirectoryGroups(locale, q).find((group) => group.id === id) ?? null;
}

export const ORG_TYPE_CODES = ["CLIENT", "PROVIDER", "FRANCHISE", "INTERNAL"] as const;
export type OrgTypeCode = (typeof ORG_TYPE_CODES)[number];
export const ORG_TYPE_NONE = "NONE";

export function normalizeOrgTypeCodes(roleCodes: readonly string[] = []): OrgTypeCode[] {
  const labels = new Set<string>(ORG_TYPE_CODES);
  return [...new Set(roleCodes.map((code) => (code.split("_")[0] ?? code).toUpperCase()))].filter((code): code is OrgTypeCode => labels.has(code));
}

export function orgTypeFilterCodes(roleCodes: readonly string[] = []): string[] {
  const codes = normalizeOrgTypeCodes(roleCodes);
  return codes.length ? codes : [ORG_TYPE_NONE];
}

export function inferOrgType(name: string, locale: Locale, roleCodes: readonly string[] = []) {
  void name;
  const labels: Record<string, string> = locale === "ar"
    ? { CLIENT: "عميل", PROVIDER: "مقاول من الباطن", FRANCHISE: "امتياز", INTERNAL: "داخلي", NONE: "غير محدد" }
    : { CLIENT: "Client", PROVIDER: "Sous-traitant", FRANCHISE: "Franchisé", INTERNAL: "Interne", NONE: "Non renseigné" };
  const roles = normalizeOrgTypeCodes(roleCodes);
  return roles.length ? roles.map((code) => labels[code]!).join(" · ") : labels.NONE!;
}

export function orgTypeOptionLabel(code: string, locale: Locale) {
  return inferOrgType("", locale, code === ORG_TYPE_NONE ? [] : [code]);
}
