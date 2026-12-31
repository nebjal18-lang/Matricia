import type { Locale } from "@/modules/shared/lib/i18n/locale";

const operatorsFr: Record<string, string> = {
  EQ: "Égal",
  NEQ: "Différent",
  GT: "Supérieur",
  GTE: "Supérieur ou égal",
  LT: "Inférieur",
  LTE: "Inférieur ou égal",
  IN: "Dans la liste",
  CONTAINS: "Contient",
  EMPTY: "Vide",
  NOT_EMPTY: "Non vide",
  REGEX: "Expression contrôlée",
  DATE_BEFORE: "Date antérieure",
  DATE_AFTER: "Date postérieure",
  CHANGED: "Modifié depuis la réponse précédente",
};
const operatorsAr: Record<string, string> = {
  EQ: "يساوي",
  NEQ: "لا يساوي",
  GT: "أكبر من",
  GTE: "أكبر من أو يساوي",
  LT: "أقل من",
  LTE: "أقل من أو يساوي",
  IN: "ضمن القائمة",
  CONTAINS: "يحتوي",
  EMPTY: "فارغ",
  NOT_EMPTY: "غير فارغ",
  REGEX: "تعبير مضبوط",
  DATE_BEFORE: "تاريخ سابق",
  DATE_AFTER: "تاريخ لاحق",
  CHANGED: "تغيّر منذ الإجابة السابقة",
};
const actionsFr: Record<string, string> = {
  SHOW: "Afficher",
  HIDE: "Masquer",
  REQUIRED: "Rendre obligatoire",
  OPTIONAL: "Rendre facultatif",
  SCORE: "Calculer le score",
  ANOMALY: "Créer une anomalie",
  RISK: "Créer un risque",
  RECOMMENDATION: "Créer une recommandation",
  OPPORTUNITY: "Créer une opportunité",
  SOLUTION_LEVEL: "Associer un niveau de solution",
  REQUIRE_DOCUMENT: "Demander un document",
  HUMAN_REVIEW: "Exiger un contrôle humain",
  BLOCK_PUBLICATION: "Bloquer la publication",
  BLOCK_RFQ: "Bloquer l’envoi de demande",
  SUGGEST_SERVICE: "Suggérer un service",
  START_CHILD_DIAGNOSTIC: "Lancer un diagnostic enfant",
  SET_VALIDITY_DAYS: "Fixer la validité",
};
const actionsAr: Record<string, string> = {
  SHOW: "إظهار",
  HIDE: "إخفاء",
  REQUIRED: "جعله إلزامياً",
  OPTIONAL: "جعله اختيارياً",
  SCORE: "حساب النتيجة",
  ANOMALY: "إنشاء حالة شاذة",
  RISK: "إنشاء خطر",
  RECOMMENDATION: "إنشاء توصية",
  OPPORTUNITY: "إنشاء فرصة",
  SOLUTION_LEVEL: "ربط مستوى حل",
  REQUIRE_DOCUMENT: "طلب وثيقة",
  HUMAN_REVIEW: "فرض مراجعة بشرية",
  BLOCK_PUBLICATION: "منع النشر",
  BLOCK_RFQ: "منع إرسال الطلب",
  SUGGEST_SERVICE: "اقتراح خدمة",
  START_CHILD_DIAGNOSTIC: "بدء تشخيص فرعي",
  SET_VALIDITY_DAYS: "تحديد مدة الصلاحية",
};
const answerTypesFr: Record<string, string> = {
  YES_NO: "Oui ou non",
  SINGLE_CHOICE: "Choix unique",
  MULTIPLE_CHOICE: "Choix multiples",
  SHORT_TEXT: "Texte court",
  LONG_TEXT: "Texte long",
  INTEGER: "Entier",
  DECIMAL: "Décimal exact",
  PERCENTAGE: "Pourcentage",
  MONEY: "Montant et devise",
  CURRENCY: "Devise",
  DATE: "Date",
  DATE_RANGE: "Plage de dates",
  TIME: "Heure",
  EMAIL: "Courriel",
  PHONE: "Téléphone",
  URL: "Adresse web",
  ADDRESS: "Adresse",
  GEO_AREA: "Zone géographique",
  RATING_5: "Note sur 5",
  RATING_10: "Note sur 10",
  QUANTITY: "Quantité",
  UNIT_VALUE: "Valeur unitaire",
  FILE: "Fichier",
  MULTI_FILE: "Plusieurs fichiers",
  IMAGE: "Image",
  TABLE: "Tableau",
  REPEATER: "Groupe répétable",
  CONTACT: "Contact",
  ORGANIZATION: "Organisation",
  PRODUCT_LIST: "Liste de produits",
  SITE_LIST: "Liste de sites",
  MILESTONE_LIST: "Liste de jalons",
  BUDGET_BREAKDOWN: "Répartition budgétaire",
};
const answerTypesAr: Record<string, string> = {
  YES_NO: "نعم أو لا",
  SINGLE_CHOICE: "اختيار واحد",
  MULTIPLE_CHOICE: "اختيارات متعددة",
  SHORT_TEXT: "نص قصير",
  LONG_TEXT: "نص طويل",
  INTEGER: "عدد صحيح",
  DECIMAL: "عدد عشري دقيق",
  PERCENTAGE: "نسبة مئوية",
  MONEY: "مبلغ وعملة",
  CURRENCY: "عملة",
  DATE: "تاريخ",
  DATE_RANGE: "نطاق تواريخ",
  TIME: "وقت",
  EMAIL: "بريد إلكتروني",
  PHONE: "هاتف",
  URL: "عنوان ويب",
  ADDRESS: "عنوان",
  GEO_AREA: "منطقة جغرافية",
  RATING_5: "تقييم من 5",
  RATING_10: "تقييم من 10",
  QUANTITY: "كمية",
  UNIT_VALUE: "قيمة الوحدة",
  FILE: "ملف",
  MULTI_FILE: "ملفات متعددة",
  IMAGE: "صورة",
  TABLE: "جدول",
  REPEATER: "مجموعة قابلة للتكرار",
  CONTACT: "جهة اتصال",
  ORGANIZATION: "مؤسسة",
  PRODUCT_LIST: "قائمة منتجات",
  SITE_LIST: "قائمة مواقع",
  MILESTONE_LIST: "قائمة مراحل",
  BUDGET_BREAKDOWN: "تفصيل الميزانية",
};

export type RuleValidationMessages = {
  title: string;
  eyebrow: string;
  description: string;
  back: string;
  language: string;
  unavailable: string;
  forbiddenPage: string;
  retry: string;
  selector: string;
  chooseVersion: string;
  emptyVersions: string;
  version: string;
  library: string;
  status: string;
  audience: string;
  engine: string;
  policy: string;
  validationTitle: string;
  validationDescription: string;
  validate: string;
  simulationTitle: string;
  simulationDescription: string;
  answers: string;
  previousAnswers: string;
  previousValue: string;
  noValue: string;
  yes: string;
  no: string;
  jsonHelp: string;
  simulate: string;
  processing: string;
  successValidation: string;
  invalidRules: string;
  successSimulation: string;
  validationError: string;
  forbidden: string;
  failed: string;
  unauthenticated: string;
  questionsTitle: string;
  emptyQuestions: string;
  questionId: string;
  dataKey: string;
  required: string;
  optional: string;
  answerType: string;
  resultTitle: string;
  valid: string;
  invalid: string;
  questionCount: string;
  ruleCount: string;
  errors: string;
  noErrors: string;
  score: string;
  basisPoints: string;
  actionsTriggered: string;
  noActions: string;
  reproducibility: string;
  referenceTitle: string;
  referenceDescription: string;
  operatorsTitle: string;
  actionsTitle: string;
  pureSimulation: string;
  unknown: string;
  operators: Record<string, string>;
  actions: Record<string, string>;
  answerTypes: Record<string, string>;
  validationCodes: Record<string, string>;
  statuses: Record<string, string>;
  audiences: Record<string, string>;
};

const fr: RuleValidationMessages = {
  title: "Tester les règles",
  eyebrow: "Administration du catalogue",
  description: "Répondez comme un client et voyez ce que le questionnaire déclenche. Rien n’est enregistré.",
  back: "Catalogue",
  language: "العربية",
  unavailable: "Le moteur de règles est indisponible. Vérifiez le questionnaire publié, la version, vos droits et la MFA si exigée.",
  forbiddenPage: "Votre rôle ne permet pas d’accéder aux versions de questionnaire.",
  retry: "Réessayer",
  selector: "Questionnaire à tester",
  chooseVersion: "Questionnaire et version",
  emptyVersions: "Aucune version accessible pour votre périmètre.",
  version: "Version",
  library: "Bibliothèque",
  status: "État",
  audience: "Audience",
  engine: "Moteur",
  policy: "Politique",
  validationTitle: "Contrôle des règles",
  validationDescription: "Cherche les règles qui se contredisent ou qui pointent vers une question absente.",
  validate: "Contrôler les règles",
  simulationTitle: "Faire un essai",
  simulationDescription: "Remplissez les réponses, puis lancez l’essai.",
  answers: "Réponses actuelles",
  previousAnswers: "Comparer avec des réponses précédentes (facultatif)",
  previousValue: "valeur précédente",
  noValue: "Non renseigné",
  yes: "Oui",
  no: "Non",
  jsonHelp: "Une réponse vide est ignorée. Rien n’est enregistré.",
  simulate: "Lancer l’essai",
  processing: "Traitement…",
  successValidation: "Contrôle terminé.",
  invalidRules: "Des règles sont à corriger.",
  successSimulation: "Essai terminé.",
  validationError: "Vérifiez la version et les réponses saisies.",
  forbidden: "Votre rôle ne permet pas ce contrôle.",
  failed: "L’essai n’a pas abouti. Vérifiez les réponses.",
  unauthenticated: "Votre session a expiré.",
  questionsTitle: "Questions de ce questionnaire",
  emptyQuestions: "Ce questionnaire n’a pas encore de question : rien à tester.",
  questionId: "Identifiant de réponse",
  dataKey: "Clé de donnée",
  required: "Obligatoire",
  optional: "Facultative",
  answerType: "Type de réponse",
  resultTitle: "Résultat",
  valid: "Valide",
  invalid: "Non valide",
  questionCount: "Questions",
  ruleCount: "Règles",
  errors: "Erreurs",
  noErrors: "Aucune erreur.",
  score: "Score",
  basisPoints: "points de base",
  actionsTriggered: "Actions déclenchées",
  noActions: "Aucune action déclenchée.",
  reproducibility: "Empreinte de reproductibilité",
  referenceTitle: "Ce qu’une règle peut faire",
  referenceDescription: "Les comparaisons possibles et leurs effets.",
  operatorsTitle: "Comparaisons",
  actionsTitle: "Effets",
  pureSimulation: "La simulation est en lecture seule : elle ne modifie aucune donnée et ne déclenche aucun événement métier aval.",
  unknown: "Valeur non reconnue",
  operators: operatorsFr,
  actions: actionsFr,
  answerTypes: answerTypesFr,
  validationCodes: {
    RULE_AST_MALFORMED: "Arbre de condition mal formé",
    RULE_GROUP_MALFORMED: "Groupe logique mal formé",
    RULE_DEAD_BRANCH: "Branche contradictoire",
    RULE_PREDICATE_MALFORMED: "Prédicat mal formé",
    RULE_REFERENCE_OR_OPERATOR_INVALID: "Référence ou opérateur invalide",
    RULE_OPERAND_INVALID: "Valeur de comparaison invalide",
    RULE_REGEX_UNSAFE: "Expression régulière non sûre",
    RULE_DEPENDENCY_GRAPH_MALFORMED: "Graphe de dépendances mal formé",
    RULE_DEPENDENCY_REFERENCE_INVALID: "Référence de dépendance invalide",
    RULE_DEPENDENCY_CYCLE: "Cycle de dépendances",
    RULE_ACTIONS_MALFORMED: "Liste d’actions mal formée",
    RULE_ACTION_MALFORMED: "Action mal formée",
    RULE_ACTION_TYPE_INVALID: "Type d’action invalide",
    RULE_ACTION_TARGET_INVALID: "Cible d’action invalide",
    RULE_SCORE_ACTION_INVALID: "Action de score invalide",
    RULE_VALIDITY_ACTION_INVALID: "Durée de validité invalide",
  },
  statuses: {
    DRAFT: "Brouillon",
    LOCAL_TEST: "Test local",
    FRANCHISE_REVIEW: "Revue franchisé",
    CENTRAL_REVIEW: "Revue centrale",
    APPROVED: "Approuvée",
    SCHEDULED: "Planifiée",
    PUBLISHED: "Publiée",
    SUPERSEDED: "Remplacée",
    ARCHIVED: "Archivée",
  },
  audiences: { CLIENT: "Client", PROVIDER: "Sous-traitant", FRANCHISE: "Franchisé", INTERNAL: "Interne" },
};

const ar: RuleValidationMessages = {
  title: "اختبار القواعد",
  eyebrow: "إدارة الكتالوج",
  description: "أجيبوا كعميل وشاهدوا ما يطلقه الاستبيان. لا يتم حفظ أي شيء.",
  back: "الكتالوج",
  language: "Français",
  unavailable: "محرك القواعد غير متاح. تحققوا من الاستبيان المنشور والإصدار والصلاحيات والتحقق القوي عند اللزوم.",
  forbiddenPage: "لا يسمح دورك بالوصول إلى إصدارات الاستبيان.",
  retry: "إعادة المحاولة",
  selector: "الاستبيان المراد اختباره",
  chooseVersion: "الاستبيان والإصدار",
  emptyVersions: "لا توجد إصدارات متاحة ضمن نطاقك.",
  version: "الإصدار",
  library: "المكتبة",
  status: "الحالة",
  audience: "الجمهور",
  engine: "المحرك",
  policy: "السياسة",
  validationTitle: "فحص القواعد",
  validationDescription: "يبحث عن القواعد المتناقضة أو التي تشير إلى سؤال غير موجود.",
  validate: "فحص القواعد",
  simulationTitle: "إجراء تجربة",
  simulationDescription: "املؤوا الأجوبة ثم أطلقوا التجربة.",
  answers: "الإجابات الحالية",
  previousAnswers: "المقارنة بإجابات سابقة (اختياري)",
  previousValue: "القيمة السابقة",
  noValue: "غير محدد",
  yes: "نعم",
  no: "لا",
  jsonHelp: "يُتجاهل الجواب الفارغ. لا يتم حفظ أي شيء.",
  simulate: "إطلاق التجربة",
  processing: "جارٍ التنفيذ…",
  successValidation: "انتهى الفحص.",
  invalidRules: "توجد قواعد يجب تصحيحها.",
  successSimulation: "انتهت التجربة.",
  validationError: "راجع الإصدار والإجابات المدخلة.",
  forbidden: "دوركم لا يسمح بهذا الفحص.",
  failed: "لم تكتمل التجربة. تحققوا من الأجوبة.",
  unauthenticated: "انتهت جلستك.",
  questionsTitle: "أسئلة هذا الاستبيان",
  emptyQuestions: "لا يضم هذا الاستبيان أي سؤال بعد: لا شيء للاختبار.",
  questionId: "معرّف الإجابة",
  dataKey: "مفتاح البيانات",
  required: "إلزامي",
  optional: "اختياري",
  answerType: "نوع الإجابة",
  resultTitle: "النتيجة",
  valid: "صالح",
  invalid: "غير صالح",
  questionCount: "الأسئلة",
  ruleCount: "القواعد",
  errors: "الأخطاء",
  noErrors: "لا توجد أخطاء.",
  score: "النتيجة",
  basisPoints: "نقطة أساس",
  actionsTriggered: "الإجراءات المفعلة",
  noActions: "لم يتم تفعيل أي إجراء.",
  reproducibility: "بصمة قابلية إعادة الإنتاج",
  referenceTitle: "ما يمكن أن تفعله القاعدة",
  referenceDescription: "المقارنات الممكنة وآثارها.",
  operatorsTitle: "المقارنات",
  actionsTitle: "الآثار",
  pureSimulation: "المحاكاة للقراءة فقط: لا تستخدم مفتاح تكرار لأنها لا تنفذ أي تعديل، ولا تصدر أي حدث تجاري لاحق.",
  unknown: "قيمة غير معروفة",
  operators: operatorsAr,
  actions: actionsAr,
  answerTypes: answerTypesAr,
  validationCodes: {
    RULE_AST_MALFORMED: "شجرة شرط غير صالحة",
    RULE_GROUP_MALFORMED: "مجموعة منطقية غير صالحة",
    RULE_DEAD_BRANCH: "فرع متناقض",
    RULE_PREDICATE_MALFORMED: "مسند غير صالح",
    RULE_REFERENCE_OR_OPERATOR_INVALID: "مرجع أو عامل غير صالح",
    RULE_OPERAND_INVALID: "قيمة مقارنة غير صالحة",
    RULE_REGEX_UNSAFE: "تعبير نمطي غير آمن",
    RULE_DEPENDENCY_GRAPH_MALFORMED: "رسم تبعيات غير صالح",
    RULE_DEPENDENCY_REFERENCE_INVALID: "مرجع تبعية غير صالح",
    RULE_DEPENDENCY_CYCLE: "دورة في التبعيات",
    RULE_ACTIONS_MALFORMED: "قائمة إجراءات غير صالحة",
    RULE_ACTION_MALFORMED: "إجراء غير صالح",
    RULE_ACTION_TYPE_INVALID: "نوع إجراء غير صالح",
    RULE_ACTION_TARGET_INVALID: "هدف إجراء غير صالح",
    RULE_SCORE_ACTION_INVALID: "إجراء نتيجة غير صالح",
    RULE_VALIDITY_ACTION_INVALID: "مدة صلاحية غير صالحة",
  },
  statuses: {
    DRAFT: "مسودة",
    LOCAL_TEST: "اختبار محلي",
    FRANCHISE_REVIEW: "مراجعة الامتياز",
    CENTRAL_REVIEW: "مراجعة مركزية",
    APPROVED: "معتمدة",
    SCHEDULED: "مجدولة",
    PUBLISHED: "منشورة",
    SUPERSEDED: "مستبدلة",
    ARCHIVED: "مؤرشفة",
  },
  audiences: { CLIENT: "عميل", PROVIDER: "مقاول فرعي", FRANCHISE: "صاحب امتياز", INTERNAL: "داخلي" },
};

export function getRuleValidationMessages(locale: Locale): RuleValidationMessages {
  return locale === "ar" ? ar : fr;
}
