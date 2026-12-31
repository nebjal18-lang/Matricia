import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type AdminLink = { id: string; href: string; label: string; summary: string };

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}

export function adminActorLinks(locale: Locale, q: string): AdminLink[] {
  const p = `/${locale}`;
  return [
    { id: "orgs", href: `${p}/administration/entreprises${q}`, label: t(locale, "Organisations", "المؤسسات"), summary: t(locale, "Toutes les entreprises de la plateforme et leur fiche.", "كل مؤسسات المنصة وبطاقاتها.") },
    { id: "users", href: `${p}/administration/utilisateurs${q}`, label: t(locale, "Utilisateurs", "المستخدمون"), summary: t(locale, "Les comptes, leurs rôles et les invitations envoyées.", "الحسابات وأدوارها والدعوات المرسلة.") },
    { id: "clients", href: `${p}/administration/clients${q}`, label: t(locale, "Clients", "العملاء"), summary: t(locale, "Les entreprises clientes et l’état de leur dossier.", "مؤسسات العملاء وحالة ملفاتها.") },
    { id: "capability-reviews", href: `${p}/administration/revues-capacites${q}`, label: t(locale, "Droits demandés", "طلبات صلاحيات إضافية"), summary: t(locale, "Les entreprises qui demandent un droit de plus.", "المؤسسات التي تطلب صلاحية إضافية.") },
    { id: "privacy", href: `${p}/administration/confidentialite${q}`, label: t(locale, "Confidentialité et droits des personnes", "الخصوصية وحقوق الأشخاص"), summary: t(locale, "Répondre aux demandes sur les données personnelles.", "الرد على الطلبات المتعلقة بالبيانات الشخصية.") },
    { id: "compliance", href: `${p}/administration/conformite-clients${q}`, label: t(locale, "Conformité clients", "امتثال العملاء"), summary: t(locale, "Vérifier l’identité et les documents d’un client.", "التحقق من هوية العميل ووثائقه.") },
    { id: "providers", href: `${p}/administration/providers${q}`, label: t(locale, "Sous-traitants", "المقاولون من الباطن"), summary: t(locale, "Les sous-traitants, leurs services et leur statut.", "المقاولون وخدماتهم وحالتهم.") },
    { id: "qualification", href: `${p}/administration/qualification${q}`, label: t(locale, "Qualification des sous-traitants", "تأهيل المقاولين من الباطن"), summary: t(locale, "Décider quels services chacun peut réaliser.", "تحديد الخدمات التي يمكن لكل واحد إنجازها.") },
    { id: "capacity", href: `${p}/administration/capacite${q}`, label: t(locale, "Capacité et documents", "القدرة والوثائق"), summary: t(locale, "Ce que chaque sous-traitant peut prendre en charge.", "ما يستطيع كل مقاول التكفل به.") },
    { id: "franchise", href: `${p}/administration/franchises${q}`, label: t(locale, "Franchisés", "أصحاب الامتياز"), summary: t(locale, "Les franchises ouvertes et leur territoire.", "الامتيازات المفتوحة وأقاليمها.") },
    { id: "franchise-applications", href: `${p}/administration/candidatures-franchise${q}`, label: t(locale, "Candidatures franchise", "ترشيحات الامتياز"), summary: t(locale, "Lire les dossiers et proposer un mandat.", "دراسة الملفات واقتراح التفويض.") },
    { id: "network-invitations", href: `${p}/administration/invitations-reseau${q}`, label: t(locale, "Invitations réseau", "دعوات الشبكة"), summary: t(locale, "Les clients et sous-traitants invités par les franchisés.", "العملاء والمقاولون الذين دعاهم أصحاب الامتياز.") },
    { id: "territories", href: `${p}/administration/territoires${q}`, label: t(locale, "Territoires et mandats", "الأقاليم والتفويضات"), summary: t(locale, "Qui s’occupe de quelle région et de quel métier.", "من يتكفل بأي جهة وبأي مهنة.") },
    { id: "governance", href: `${p}/administration/gouvernance${q}`, label: t(locale, "Gouvernance franchise", "حوكمة الامتياز"), summary: t(locale, "Approuver un mandat jusqu’à son activation.", "اعتماد التفويض حتى تفعيله.") },
  ];
}

export function adminParcoursLinks(locale: Locale, q: string): AdminLink[] {
  const p = `/${locale}`;
  return [
    { id: "diagnostics", href: `${p}/administration/diagnostics${q}`, label: t(locale, "Diagnostics", "التشخيصات"), summary: t(locale, "Les diagnostics remplis par les clients.", "التشخيصات التي ملأها العملاء.") },
    { id: "demandes", href: `${p}/administration/demandes${q}`, label: t(locale, "Demandes", "الطلبات"), summary: t(locale, "Les besoins décrits par les clients.", "الحاجات التي وصفها العملاء.") },
    { id: "matching", href: `${p}/administration/matching${q}`, label: t(locale, "Mise en relation", "الربط"), summary: t(locale, "Quels sous-traitants sont proposés pour chaque demande.", "المقاولون المقترحون لكل طلب.") },
    { id: "devis", href: `${p}/administration/devis${q}`, label: t(locale, "Devis", "العروض"), summary: t(locale, "Les devis reçus et celui que le client a choisi.", "العروض المستلمة والعرض الذي اختاره العميل.") },
    { id: "contrats", href: `${p}/administration/contrats${q}`, label: t(locale, "Contrats", "العقود"), summary: t(locale, "Où en est chaque signature.", "مرحلة كل توقيع.") },
    { id: "avenants", href: `${p}/administration/avenants${q}`, label: t(locale, "Avenants", "الملاحق"), summary: t(locale, "Les changements demandés après la signature.", "التغييرات المطلوبة بعد التوقيع.") },
    { id: "missions", href: `${p}/administration/missions${q}`, label: t(locale, "Missions", "المهام"), summary: t(locale, "Les travaux en cours et ceux qui sont bloqués.", "الأعمال الجارية والمتوقفة.") },
    { id: "jalons", href: `${p}/administration/jalons${q}`, label: t(locale, "Jalons et preuves", "المراحل والأدلة"), summary: t(locale, "Les étapes d’une mission et ce qui a été livré.", "مراحل المهمة وما تم تسليمه.") },
    { id: "documents", href: `${p}/administration/documents${q}`, label: t(locale, "Documents", "الوثائق"), summary: t(locale, "Les documents déposés et ceux qui expirent.", "الوثائق المودعة والتي تقترب من الانتهاء.") },
    { id: "messagerie", href: `${p}/administration/messagerie${q}`, label: t(locale, "Messagerie", "المراسلة"), summary: t(locale, "Les échanges et les notifications envoyées.", "المحادثات والإشعارات المرسلة.") },
    { id: "litiges", href: `${p}/administration/litiges${q}`, label: t(locale, "Litiges", "النزاعات"), summary: t(locale, "Les désaccords à régler entre un client et un sous-traitant.", "الخلافات الواجب حلها بين العميل والمقاول.") },
  ];
}

export const ADMIN_SPACE_IDS = [
  "providers", "qualification", "capacite", "franchises", "territoires", "gouvernance",
  "diagnostics", "demandes", "matching", "devis", "contrats", "avenants",
  "missions", "jalons", "documents", "messagerie", "litiges",
] as const;

export type AdminSpaceId = (typeof ADMIN_SPACE_IDS)[number];

export function isAdminSpaceId(value: string): value is AdminSpaceId {
  return (ADMIN_SPACE_IDS as readonly string[]).includes(value);
}

export const SPACE_RESERVED_VIEWS = ["nouvelle", "comparer", "preparer", "reutilisation", "preferences", "validations"] as const;
export type SpaceReservedView = (typeof SPACE_RESERVED_VIEWS)[number];

export function isReservedView(value: string): value is SpaceReservedView {
  return (SPACE_RESERVED_VIEWS as readonly string[]).includes(value);
}
