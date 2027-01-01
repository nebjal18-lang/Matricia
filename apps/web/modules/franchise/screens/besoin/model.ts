import type { Locale } from "@/modules/shared/lib/i18n/locale";

export const needDomains = ["finance", "digital", "customers", "legal_risk", "team", "operations", "quality"] as const;
export type NeedDomain = typeof needDomains[number];

export const maxSituations = 4;
export const minSituations = 2;

export type NeedQuestionState = { status: "idle" | "success" | "error"; code?: string };
export const idleState: NeedQuestionState = { status: "idle" };

export type NeedQuestionRow = {
  id: string;
  questionKey: string;
  version: number;
  domain: NeedDomain;
  questionFr: string;
  questionAr: string;
  /** `serviceFr` and `serviceAr`: the name clients read for the service; null when the common catalogue no longer names it. */
  options: { fr: string; ar: string; serviceCode: string; serviceFr: string | null; serviceAr: string | null }[];
  retired: boolean;
  reason: string;
  proposedAt: string;
  decision: "APPROVED" | "REJECTED" | null;
  decisionReason: string | null;
};

export type NeedServiceChoice = { library: string; code: string; nameFr: string; nameAr: string };

/** Who proposed a question: codes and territory names as recorded, null when the franchise is unreadable. */
export type NeedQuestionFranchise = { operatorCode: string; territoryCode: string; territoryFr: string | null; territoryAr: string | null };
export type PendingNeedQuestion = NeedQuestionRow & { franchise: NeedQuestionFranchise | null };

/** Situations typed in the form: the first two are required, the others are kept only when complete. */
export function readSituations(read: (name: string) => string): { fr: string; ar: string; service_code: string }[] {
  const rows: { fr: string; ar: string; service_code: string }[] = [];
  for (let index = 1; index <= maxSituations; index += 1) {
    const fr = read(`situationFr${index}`);
    const ar = read(`situationAr${index}`);
    const service = read(`situationService${index}`);
    if (fr || ar || service) rows.push({ fr, ar, service_code: service });
  }
  return rows;
}

/** Latest row of each question key (rows arrive newest first). */
export function latestByKey(rows: readonly NeedQuestionRow[]): NeedQuestionRow[] {
  const seen = new Set<string>();
  const latest: NeedQuestionRow[] = [];
  for (const row of rows) {
    if (seen.has(row.questionKey)) continue;
    seen.add(row.questionKey);
    latest.push(row);
  }
  return latest;
}

export function domainLabel(domain: NeedDomain, locale: Locale): string {
  const labels: Record<NeedDomain, [string, string]> = {
    finance: ["Finances", "المالية"],
    digital: ["Numérique et outils", "الرقمنة والأدوات"],
    customers: ["Clients et ventes", "العملاء والمبيعات"],
    legal_risk: ["Juridique et risques", "القانون والمخاطر"],
    team: ["Équipe et RH", "الفريق والموارد البشرية"],
    operations: ["Opérations", "العمليات"],
    quality: ["Qualité et conformité", "الجودة والامتثال"],
  };
  return labels[domain][locale === "ar" ? 1 : 0];
}

export function needCopy(locale: Locale) {
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  return {
    title: t("Questions de besoin de mon territoire", "أسئلة تقييم الحاجة في منطقتي"),
    lead: t(
      "Le prédiagnostic de vos clients pose d'abord les questions communes de Matricia. Ajoutez ici des situations propres à votre territoire : un administrateur Matricia relit chaque proposition avant sa mise en ligne.",
      "يطرح التشخيص المسبق لعملائك أولاً الأسئلة المشتركة من ماتريسيا. أضف هنا حالات خاصة بمنطقتك: يراجع مسؤول من ماتريسيا كل اقتراح قبل نشره.",
    ),
    newTitle: t("Proposer une nouvelle question", "اقتراح سؤال جديد"),
    domain: t("Domaine de l'entreprise", "مجال المقاولة"),
    domainHint: t("Choisissez la partie de l'entreprise que la question explore.", "اختر الجزء من المقاولة الذي يستكشفه السؤال."),
    questionFr: t("Question en français", "السؤال بالفرنسية"),
    questionAr: t("Question en arabe", "السؤال بالعربية"),
    questionHint: t("Écrivez comme à un chef d'entreprise : une situation vécue, pas un terme d'audit (10 à 300 caractères).", "اكتب كما تخاطب صاحب مقاولة: حالة معاشة لا مصطلح تدقيق (من 10 إلى 300 حرف)."),
    questionExampleFr: t("Exemple : Vos clients paient-ils vos factures en retard ?", "مثال: هل يتأخر عملاؤك في أداء فواتيرك؟"),
    situations: t("Situations proposées au client", "الحالات المعروضة على العميل"),
    situationsHint: t("Deux à quatre situations. Chacune mène vers un seul service du catalogue Matricia ; deux situations ne peuvent pas viser le même service.", "من حالتين إلى أربع. كل حالة تقود إلى خدمة واحدة من كتالوج ماتريسيا، ولا يمكن لحالتين استهداف الخدمة نفسها."),
    situation: (index: number) => t(`Situation ${index}`, `الحالة ${index}`),
    situationFr: t("Texte en français", "النص بالفرنسية"),
    situationAr: t("Texte en arabe", "النص بالعربية"),
    situationService: t("Service proposé si le client la choisit", "الخدمة المقترحة إن اختارها العميل"),
    chooseService: t("Choisir un service", "اختر خدمة"),
    optional: t("facultative", "اختيارية"),
    reason: t("Pourquoi cette question ?", "لماذا هذا السؤال؟"),
    reasonHint: t("Dites à l'administrateur ce que vous avez observé sur votre territoire (10 caractères au moins).", "أخبر المسؤول بما لاحظته في منطقتك (10 أحرف على الأقل)."),
    submit: t("Envoyer à Matricia pour validation", "إرسال إلى ماتريسيا للمراجعة"),
    listTitle: t("Mes questions", "أسئلتي"),
    empty: t("Aucune question proposée pour le moment. Le prédiagnostic de vos clients utilise les questions communes.", "لا توجد أسئلة مقترحة حالياً. يستعمل التشخيص المسبق لعملائك الأسئلة المشتركة."),
    unreadable: t("Les questions n’ont pas pu être lues. Rechargez la page ; rien n’a été modifié.", "تعذّرت قراءة الأسئلة. أعيدوا تحميل الصفحة؛ لم يتغير أي شيء."),
    unnamedService: t("Service retiré du catalogue", "خدمة سُحبت من الكتالوج"),
    status: {
      PENDING: t("En attente de validation", "في انتظار المراجعة"),
      APPROVED: t("En ligne", "منشور"),
      REJECTED: t("Refusée", "مرفوض"),
      RETIRED: t("Retirée", "مسحوب"),
    },
    decisionReason: t("Motif de l'administrateur", "سبب المسؤول"),
    retireTitle: t("Retirer cette question", "سحب هذا السؤال"),
    retireReason: t("Motif du retrait", "سبب السحب"),
    retire: t("Proposer le retrait", "اقتراح السحب"),
    retireNote: t("Le retrait est lui aussi validé par un administrateur Matricia.", "يخضع السحب أيضاً لمراجعة مسؤول من ماتريسيا."),
    results: {
      FRANCHISE_NEED_QUESTION_PROPOSED: t("Proposition envoyée : un administrateur Matricia va la relire.", "تم إرسال الاقتراح: سيراجعه مسؤول من ماتريسيا."),
      VALIDATION: t("Le formulaire est incomplet : vérifiez les textes, les deux langues et les services choisis.", "النموذج غير مكتمل: تحقق من النصوص واللغتين والخدمات المختارة."),
      FRANCHISE_NEED_QUESTION_DENIED: t("Seul le propriétaire ou le gérant du franchisé peut proposer une question.", "فقط مالك أو مسير الامتياز يمكنه اقتراح سؤال."),
      FRANCHISE_NEED_QUESTION_MFA_REQUIRED: t("Activez la double authentification pour proposer une question.", "فعّل المصادقة الثنائية لاقتراح سؤال."),
      FRANCHISE_NEED_QUESTION_MANDATE_INACTIVE: t("Votre mandat n'est pas actif : la proposition est impossible.", "تفويضك غير نشط: لا يمكن الاقتراح."),
      INVALID_FRANCHISE_NEED_QUESTION: t("Contenu refusé : deux à quatre situations, chacune avec un service différent du catalogue.", "المحتوى مرفوض: من حالتين إلى أربع، لكل منها خدمة مختلفة من الكتالوج."),
      FRANCHISE_NEED_QUESTION_PENDING_EXISTS: t("Cette question a déjà une proposition en attente.", "لهذا السؤال اقتراح قيد المراجعة بالفعل."),
      FRANCHISE_NEED_QUESTION_NOT_PUBLISHED: t("Seule une question déjà en ligne peut être retirée.", "لا يمكن سحب إلا سؤال منشور."),
      ERROR: t("L'opération n'a pas abouti. Réessayez dans un instant.", "لم تنجح العملية. أعد المحاولة بعد قليل."),
    } as Record<string, string>,
  };
}
