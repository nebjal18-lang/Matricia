import type { PrediagnosticRulesFailure, RuleVersionStatus } from "@/modules/admin/data/prediagnostic-rules/model";

type Copy = {
  title: string;
  lead: string;
  backCatalogue: string;
  loadFailed: string;
  liveTitle: string;
  liveVersion: (version: number) => string;
  noLive: string;
  questions: string;
  thresholds: Record<"netScore" | "netMargin" | "probableMin" | "minQuestions" | "maxQuestions" | "maxNeeds" | "generalDomainThreshold", string>;
  pendingTitle: (version: number) => string;
  proposedOn: string;
  reasonLabel: string;
  ownVersion: string;
  secondReview: string;
  decisionReason: string;
  effectiveAt: string;
  effectiveHelp: string;
  approve: string;
  reject: string;
  proposeTitle: string;
  proposeLead: string;
  pendingBlocks: string;
  thresholdsTitle: string;
  thresholdsLead: string;
  importTitle: string;
  importLead: string;
  importFile: string;
  propose: string;
  readOnly: string;
  simulatorTitle: string;
  simulatorLead: string;
  simulatorVersion: string;
  simulatorDomain: string;
  simulatorSector: string;
  simulatorSize: string;
  simulatorStart: string;
  simulatorRestart: string;
  simulatorInvalid: string;
  stepTitle: (index: number) => string;
  stepAnswer: string;
  stepQuestion: string;
  stepDomainFound: (domain: string, points: number) => string;
  stepResult: string;
  stepNoNeed: string;
  stepToVerify: string;
  scoresCaption: string;
  service: string;
  score: string;
  urgent: string;
  excluded: string;
  noScore: string;
  domainPoints: string;
  points: string;
  chooseNext: string;
  general: string;
  net: string;
  probable: string;
  historyTitle: string;
  version: string;
  status: string;
  effective: string;
  decision: string;
  statuses: Record<RuleVersionStatus, string>;
  results: Record<PrediagnosticRulesFailure | "PROPOSED" | "APPROVED" | "REJECTED", string>;
  controls: string;
  yes: string;
  measureTitle: string;
  measureLead: (follow: number) => string;
  measurePeriod: string;
  measureDays: (days: number) => string;
  measureShow: string;
  measureSaved: (count: number) => string;
  measureNeeds: string;
  detected: string;
  sameService: string;
  otherService: string;
  noRequest: string;
  measureQuestions: string;
  question: string;
  answered: string;
  unknownAnswers: string;
  noneAnswers: string;
  measureEmpty: string;
  measureUnavailable: string;
  measureRule: string;
};

export const prediagnosticRulesCopy: Record<"fr" | "ar", Copy> = {
  fr: {
    title: "Prédiagnostic",
    lead: "Règles qui choisissent les questions et détectent le besoin. Toute modification est une nouvelle version, validée par une deuxième personne.",
    backCatalogue: "Retour au catalogue",
    loadFailed: "Les règles du prédiagnostic n’ont pas pu être chargées.",
    liveTitle: "Version en ligne",
    liveVersion: (version) => `Version ${version}`,
    noLive: "Aucune version n’est en ligne : le prédiagnostic public est indisponible.",
    questions: "Questions",
    thresholds: {
      netScore: "Score d’un besoin net",
      netMargin: "Écart avec le besoin suivant",
      probableMin: "Score d’un besoin probable",
      minQuestions: "Questions au minimum",
      maxQuestions: "Questions au maximum",
      maxNeeds: "Besoins affichés au maximum",
      generalDomainThreshold: "Points pour proposer un domaine (bilan général)",
    },
    pendingTitle: (version) => `Version ${version} à valider`,
    proposedOn: "Proposée le",
    reasonLabel: "Motif",
    ownVersion: "Vous avez proposé cette version : une autre personne doit la valider ou la refuser.",
    secondReview: "Rejouez quelques parcours dans le simulateur avant de décider.",
    decisionReason: "Motif de la décision (10 caractères au moins)",
    effectiveAt: "Date d’entrée en vigueur",
    effectiveHelp: "Vide : dès la validation. Sinon, à 00:00 (heure du Maroc) ce jour-là.",
    approve: "Valider",
    reject: "Refuser",
    proposeTitle: "Proposer une nouvelle version",
    proposeLead: "La version proposée part de la version en ligne. Elle ne change rien pour les visiteurs avant sa validation.",
    pendingBlocks: "Une version attend déjà une décision : une seule proposition à la fois.",
    thresholdsTitle: "Ajuster les seuils",
    thresholdsLead: "Les questions et les poids restent ceux de la version en ligne.",
    importTitle: "Importer une version complète",
    importLead: "Fichier JSON produit par scripts/prediagnostic/build-rules-v1.mjs à partir du contenu validé. Le numéro de version du fichier doit suivre la dernière version.",
    importFile: "Fichier de règles (JSON, 2 Mo au plus)",
    propose: "Proposer",
    readOnly: "Lecture seule : proposer ou valider demande le rôle bibliothèque ou administrateur et la double authentification.",
    simulatorTitle: "Simulateur",
    simulatorLead: "Rejouez un parcours : à chaque réponse, la question suivante et les scores qui l’expliquent.",
    simulatorVersion: "Version",
    simulatorDomain: "Sujet",
    simulatorSector: "Secteur",
    simulatorSize: "Taille",
    simulatorStart: "Lancer",
    simulatorRestart: "Recommencer",
    simulatorInvalid: "Une réponse du parcours n’est plus proposée par cette version : le parcours s’arrête à l’étape précédente.",
    stepTitle: (index) => (index === 0 ? "Départ" : `Après la réponse ${index}`),
    stepAnswer: "Réponse",
    stepQuestion: "Question suivante",
    stepDomainFound: (domain, points) => `Domaine proposé : ${domain} (${points} points)`,
    stepResult: "Résultat",
    stepNoNeed: "Aucun besoin détecté.",
    stepToVerify: "À vérifier",
    scoresCaption: "Scores des services",
    service: "Service",
    score: "Score",
    urgent: "Urgent",
    excluded: "Exclu",
    noScore: "Aucun service n’a encore de score.",
    domainPoints: "Points par domaine",
    points: "Points",
    chooseNext: "Choisir la réponse suivante",
    general: "Bilan général",
    net: "Besoin net",
    probable: "Besoin probable",
    historyTitle: "Historique des versions",
    version: "Version",
    status: "État",
    effective: "En vigueur depuis",
    decision: "Décision",
    statuses: { PENDING: "À valider", APPROVED: "En ligne", SCHEDULED: "Programmée", REJECTED: "Refusée", SUPERSEDED: "Remplacée" },
    results: {
      PROPOSED: "Version proposée. Une autre personne doit maintenant la valider.",
      APPROVED: "Version validée.",
      REJECTED: "Version refusée.",
      UNAUTHENTICATED: "Votre session a expiré : reconnectez-vous.",
      FORBIDDEN: "Votre rôle ne permet pas cette action.",
      MFA_REQUIRED: "Confirmez votre double authentification pour continuer.",
      VALIDATION: "Formulaire incomplet : vérifiez les valeurs, la date et le motif (10 caractères au moins).",
      INVALID_RULES: "Le document de règles ne passe pas les contrôles.",
      UNKNOWN_SERVICES: "Le document cite des services absents du catalogue.",
      VERSION_CONFLICT: "Une autre version a été proposée entre-temps : rechargez la page.",
      PENDING_EXISTS: "Une version attend déjà une décision.",
      SELF_APPROVAL: "Vous ne pouvez pas valider une version que vous avez proposée.",
      ALREADY_DECIDED: "Cette version a déjà été décidée.",
      NOT_FOUND: "Version introuvable.",
      UNAVAILABLE: "Service indisponible, réessayez dans un instant.",
    },
    controls: "Contrôles",
    yes: "Oui",
    measureTitle: "Mesure",
    measureLead: (follow) => `Prédiagnostics enregistrés par les clients, et ce qu’ils ont demandé dans les ${follow} jours suivants.`,
    measurePeriod: "Période",
    measureDays: (days) => `${days} derniers jours`,
    measureShow: "Afficher",
    measureSaved: (count) => `${count} prédiagnostic(s) enregistré(s) sur la période.`,
    measureNeeds: "Besoins détectés et suite donnée",
    detected: "Détectés",
    sameService: "Ce service demandé",
    otherService: "Autre service demandé",
    noRequest: "Aucune demande",
    measureQuestions: "Questions à reformuler en priorité",
    question: "Question",
    answered: "Réponses",
    unknownAnswers: "« Je ne sais pas »",
    noneAnswers: "« Aucune »",
    measureEmpty: "Aucun prédiagnostic enregistré sur la période.",
    measureUnavailable: "La mesure n’a pas pu être chargée.",
    measureRule: "Ces chiffres ne modifient jamais les poids : toute correction passe par une nouvelle version validée.",
  },
  ar: {
    title: "التقييم الأولي",
    lead: "القواعد التي تختار الأسئلة وتكشف الاحتياج. كل تعديل نسخة جديدة يصادق عليها شخص ثانٍ.",
    backCatalogue: "العودة إلى الدليل",
    loadFailed: "تعذر تحميل قواعد التقييم الأولي.",
    liveTitle: "النسخة المنشورة",
    liveVersion: (version) => `النسخة ${version}`,
    noLive: "لا توجد نسخة منشورة: التقييم الأولي العام غير متاح.",
    questions: "الأسئلة",
    thresholds: {
      netScore: "درجة الاحتياج الواضح",
      netMargin: "الفارق مع الاحتياج التالي",
      probableMin: "درجة الاحتياج المحتمل",
      minQuestions: "الحد الأدنى من الأسئلة",
      maxQuestions: "الحد الأقصى من الأسئلة",
      maxNeeds: "الحد الأقصى للاحتياجات المعروضة",
      generalDomainThreshold: "النقاط اللازمة لاقتراح مجال (التقييم العام)",
    },
    pendingTitle: (version) => `النسخة ${version} في انتظار المصادقة`,
    proposedOn: "اقتُرحت في",
    reasonLabel: "السبب",
    ownVersion: "أنتم من اقترح هذه النسخة: يجب أن يصادق عليها أو يرفضها شخص آخر.",
    secondReview: "أعيدوا تشغيل بعض المسارات في المحاكي قبل القرار.",
    decisionReason: "سبب القرار (10 أحرف على الأقل)",
    effectiveAt: "تاريخ السريان",
    effectiveHelp: "فارغ: فور المصادقة. وإلا ففي الساعة 00:00 (توقيت المغرب) من ذلك اليوم.",
    approve: "مصادقة",
    reject: "رفض",
    proposeTitle: "اقتراح نسخة جديدة",
    proposeLead: "تنطلق النسخة المقترحة من النسخة المنشورة، ولا تغيّر شيئاً للزوار قبل المصادقة عليها.",
    pendingBlocks: "توجد نسخة في انتظار القرار: اقتراح واحد في كل مرة.",
    thresholdsTitle: "ضبط العتبات",
    thresholdsLead: "تبقى الأسئلة والأوزان كما في النسخة المنشورة.",
    importTitle: "استيراد نسخة كاملة",
    importLead: "ملف JSON ينتجه scripts/prediagnostic/build-rules-v1.mjs من المحتوى المصادق عليه. يجب أن يلي رقم نسخة الملف آخر نسخة.",
    importFile: "ملف القواعد (JSON، 2 ميغابايت كحد أقصى)",
    propose: "اقتراح",
    readOnly: "قراءة فقط: الاقتراح أو المصادقة يتطلبان دور المكتبة أو الإدارة والمصادقة الثنائية.",
    simulatorTitle: "المحاكي",
    simulatorLead: "أعيدوا تشغيل مسار: بعد كل جواب، السؤال التالي والدرجات التي تفسره.",
    simulatorVersion: "النسخة",
    simulatorDomain: "الموضوع",
    simulatorSector: "القطاع",
    simulatorSize: "الحجم",
    simulatorStart: "تشغيل",
    simulatorRestart: "إعادة البدء",
    simulatorInvalid: "أحد أجوبة المسار لم تعد تقترحه هذه النسخة: يتوقف المسار عند الخطوة السابقة.",
    stepTitle: (index) => (index === 0 ? "البداية" : `بعد الجواب ${index}`),
    stepAnswer: "الجواب",
    stepQuestion: "السؤال التالي",
    stepDomainFound: (domain, points) => `المجال المقترح: ${domain} (${points} نقاط)`,
    stepResult: "النتيجة",
    stepNoNeed: "لم يُكشف أي احتياج.",
    stepToVerify: "للتحقق",
    scoresCaption: "درجات الخدمات",
    service: "الخدمة",
    score: "الدرجة",
    urgent: "مستعجل",
    excluded: "مستبعد",
    noScore: "لا توجد درجة لأي خدمة بعد.",
    domainPoints: "النقاط حسب المجال",
    points: "النقاط",
    chooseNext: "اختيار الجواب التالي",
    general: "التقييم العام",
    net: "احتياج واضح",
    probable: "احتياج محتمل",
    historyTitle: "سجل النسخ",
    version: "النسخة",
    status: "الحالة",
    effective: "سارية منذ",
    decision: "القرار",
    statuses: { PENDING: "في انتظار المصادقة", APPROVED: "منشورة", SCHEDULED: "مبرمجة", REJECTED: "مرفوضة", SUPERSEDED: "مستبدلة" },
    results: {
      PROPOSED: "اقتُرحت النسخة. يجب الآن أن يصادق عليها شخص آخر.",
      APPROVED: "تمت المصادقة على النسخة.",
      REJECTED: "رُفضت النسخة.",
      UNAUTHENTICATED: "انتهت جلستكم: أعيدوا تسجيل الدخول.",
      FORBIDDEN: "دوركم لا يسمح بهذا الإجراء.",
      MFA_REQUIRED: "أكدوا المصادقة الثنائية للمتابعة.",
      VALIDATION: "استمارة غير مكتملة: تحققوا من القيم والتاريخ والسبب (10 أحرف على الأقل).",
      INVALID_RULES: "وثيقة القواعد لا تجتاز المراقبة.",
      UNKNOWN_SERVICES: "تذكر الوثيقة خدمات غير موجودة في الدليل.",
      VERSION_CONFLICT: "اقتُرحت نسخة أخرى في الأثناء: أعيدوا تحميل الصفحة.",
      PENDING_EXISTS: "توجد نسخة في انتظار القرار.",
      SELF_APPROVAL: "لا يمكنكم المصادقة على نسخة اقترحتموها.",
      ALREADY_DECIDED: "سبق اتخاذ قرار بشأن هذه النسخة.",
      NOT_FOUND: "النسخة غير موجودة.",
      UNAVAILABLE: "الخدمة غير متاحة، أعيدوا المحاولة بعد لحظات.",
    },
    controls: "المراقبة",
    yes: "نعم",
    measureTitle: "القياس",
    measureLead: (follow) => `التقييمات الأولية التي حفظها العملاء، وما طلبوه خلال ${follow} يوماً التالية.`,
    measurePeriod: "الفترة",
    measureDays: (days) => `آخر ${days} يوماً`,
    measureShow: "عرض",
    measureSaved: (count) => `${count} تقييم(ات) أولي(ة) محفوظ(ة) خلال الفترة.`,
    measureNeeds: "الاحتياجات المكتشفة وما تلاها",
    detected: "المكتشفة",
    sameService: "طُلبت هذه الخدمة",
    otherService: "طُلبت خدمة أخرى",
    noRequest: "لا طلب",
    measureQuestions: "أسئلة يجب إعادة صياغتها أولاً",
    question: "السؤال",
    answered: "الأجوبة",
    unknownAnswers: "« لا أعرف »",
    noneAnswers: "« لا شيء »",
    measureEmpty: "لا يوجد تقييم أولي محفوظ خلال الفترة.",
    measureUnavailable: "تعذر تحميل القياس.",
    measureRule: "هذه الأرقام لا تغيّر الأوزان أبداً: كل تصحيح يمر عبر نسخة جديدة مصادق عليها.",
  },
};
