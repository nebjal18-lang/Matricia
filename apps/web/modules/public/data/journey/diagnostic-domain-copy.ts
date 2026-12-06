import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { DiagnosticDomainId, DomainTemplateKey, SpecificDomainId } from "./diagnostic-domains";

type QuestionCopy = { label: string; help: string };
type ChainCopy = { title: string; anomaly: string; risk: string; recommendation: string };

/**
 * Textes du parcours par domaine.
 * `questions.*.label` FR reprend mot pour mot le libellé validé du gabarit catalogue
 * `DIAG_COMMON_*` ; l'AR en est la traduction fidèle. `domainQuestionContext` situe
 * « ce domaine » sans exposer de nom de bibliothèque au client.
 */
const fr = {
  domainQuestion: {
    label: "Quel est votre souci principal ?",
    help: "Choisissez le sujet qui vous occupe le plus. Les questions suivantes s’y adapteront.",
    short: "Souci principal",
  },
  domains: {
    digital: ["Informatique, données et cybersécurité", "Ordinateurs, logiciels, site, sauvegardes, piratage…"],
    customers: ["Trouver et fidéliser des clients", "Ventes, prospection, communication, image, réseaux sociaux…"],
    finance: ["Comptabilité, impôts et trésorerie", "Chiffres, déclarations, factures, financement…"],
    legal_risk: ["Contrats, conformité et assurances", "Contrats, litiges, obligations légales, couverture des risques…"],
    team: ["Équipe, recrutement et formation", "Embaucher, former, organiser le travail, climat social…"],
    operations: ["Achats, stocks, locaux et maintenance", "Fournisseurs, livraisons, entrepôt, travaux, entretien…"],
    quality: ["Qualité, sécurité au travail et certifications", "Normes, audits, hygiène, environnement, ISO…"],
    general: ["Je ne sais pas, faites un bilan général", "Quelques questions transversales pour repérer vos priorités."],
  } satisfies Record<DiagnosticDomainId, readonly [string, string]>,
  domainQuestionContext: (domain: string) => `Domaine concerné : ${domain}`,
  shortLabels: {
    owner: "Responsable identifié", kpi: "Indicateurs suivis", risks: "Risques identifiés", tools: "Outils adaptés",
    incidents: "Incidents sur 12 mois", documentation: "Procédures documentées", skills: "Compétences et ressources",
  } satisfies Record<DomainTemplateKey, string>,
  questions: {
    owner: { label: "Un responsable clairement identifié pilote-t-il ce domaine ?", help: "Une personne qui décide et suit le sujet au quotidien." },
    kpi: { label: "Disposez-vous d’indicateurs réguliers pour mesurer la performance de ce domaine ?", help: "Par exemple un tableau de bord mis à jour chaque mois." },
    risks: { label: "Les risques majeurs de ce domaine sont-ils identifiés, évalués et suivis ?", help: "Répondez selon ce que vous savez aujourd’hui." },
    tools: { label: "Les outils utilisés répondent-ils aux besoins et communiquent-ils correctement entre eux ?", help: "Logiciels, fichiers ou supports utilisés pour ce sujet." },
    incidents: { label: "Avez-vous connu des incidents, retards, pertes ou réclamations significatifs dans ce domaine au cours des 12 derniers mois ?", help: "Un seul événement marquant suffit pour répondre oui." },
    documentation: { label: "Les politiques, procédures et responsabilités sont-elles documentées et à jour ?", help: "Question complémentaire liée à votre réponse sur les risques." },
    skills: { label: "Les équipes disposent-elles des compétences et ressources nécessaires ?", help: "Question complémentaire liée aux incidents signalés." },
  } satisfies Record<DomainTemplateKey, QuestionCopy>,
  options: { YES: "Oui", NO: "Non", PARTIAL: "Partiellement", UNKNOWN: "Je ne sais pas" } as Record<string, string>,
  followUpBadge: "Approfondissement",
  chain: {
    owner: { title: "Désigner un pilote", anomaly: "Aucun responsable clairement identifié ne pilote ce sujet.", risk: "Les décisions tardent et les actions se perdent faute de suivi.", recommendation: "Nommer un responsable avec un périmètre et un rendez-vous de suivi régulier." },
    kpi: { title: "Mesurer pour piloter", anomaly: "La performance de ce sujet n’est pas mesurée régulièrement.", risk: "Les dérives sont repérées trop tard pour être corrigées à moindre coût.", recommendation: "Définir 3 à 5 indicateurs simples et les revoir chaque mois." },
    risks: { title: "Cartographier les risques", anomaly: "Les risques majeurs ne sont pas identifiés ni suivis de façon complète.", risk: "Un incident imprévu peut interrompre l’activité ou coûter cher.", recommendation: "Lister les risques principaux, les évaluer et définir une parade pour chacun." },
    tools: { title: "Remettre les outils à niveau", anomaly: "Les outils ne couvrent pas bien les besoins ou ne communiquent pas entre eux.", risk: "Ressaisies, erreurs et pertes de temps s’accumulent.", recommendation: "Faire l’inventaire des outils et prioriser ce qui bloque le travail quotidien." },
    incidents: { title: "Traiter les incidents récents", anomaly: "Des incidents, retards ou réclamations significatifs ont eu lieu sur 12 mois.", risk: "Sans analyse des causes, ils peuvent se reproduire et peser sur la confiance.", recommendation: "Analyser les causes des incidents marquants et engager des actions correctives." },
    documentation: { title: "Documenter les règles du jeu", anomaly: "Les procédures et responsabilités ne sont pas documentées ou pas à jour.", risk: "La continuité dépend de quelques personnes et les erreurs se répètent.", recommendation: "Rédiger les procédures clés et indiquer qui fait quoi." },
    skills: { title: "Renforcer les compétences", anomaly: "Les compétences ou les ressources disponibles ne suffisent pas.", risk: "La charge et les erreurs augmentent, les projets prennent du retard.", recommendation: "Identifier les manques et choisir entre formation, recrutement ou appui externe." },
  } satisfies Record<DomainTemplateKey, ChainCopy>,
  verifyChain: { title: "Clarifier ce qui reste incertain", anomaly: "Certaines réponses restent « Je ne sais pas ».", risk: "Une priorité réelle peut rester invisible.", recommendation: "Vérifier ces points avec la personne concernée avant de décider." } satisfies ChainCopy,
  chainLabels: { anomaly: "Constat", risk: "Risque", recommendation: "Recommandation" },
  severity: { high: "Priorité élevée", medium: "Priorité moyenne", low: "Priorité plus faible", verify: "À vérifier" },
  resultTitle: (domain: string) => `Vos priorités : ${domain}`,
  resultIntro: "Ces priorités découlent directement de vos réponses. C’est un premier éclairage indicatif, sans note ni classement.",
  resultContext: (sector: string, size: string) => `Contexte pris en compte : ${sector} · ${size}.`,
  sourceLabel: "Question à l’origine",
  recapTitle: "Vérifiez vos réponses",
  recapIntro: "Vous pouvez corriger chaque réponse avant de voir vos priorités.",
  seePriorities: "Voir mes priorités",
  prepareNeed: "Préparer ma demande avec ce bilan",
  prepareNeedHint: "Votre domaine et vos priorités seront repris : vous n’aurez pas à les ressaisir. Vous pourrez l’enregistrer dans votre espace client.",
  noPriority: "Aucune priorité particulière ne ressort de vos réponses. Ce résultat n’est pas une attestation.",
  changeDomain: "Changer de sujet",
  needSummary: (domain: string, items: readonly string[]) => `Prédiagnostic Matricia — ${domain}. Priorités : ${items.join(" ; ")}.`,
};

const ar: typeof fr = {
  domainQuestion: {
    label: "ما هو انشغالكم الرئيسي؟",
    help: "اختاروا الموضوع الذي يشغلكم أكثر. ستتكيّف الأسئلة التالية معه.",
    short: "الانشغال الرئيسي",
  },
  domains: {
    digital: ["المعلوميات والبيانات والأمن السيبراني", "الحواسيب، البرامج، الموقع، النسخ الاحتياطية، القرصنة…"],
    customers: ["إيجاد الزبناء والحفاظ عليهم", "المبيعات، الاستقطاب، التواصل، الصورة، الشبكات الاجتماعية…"],
    finance: ["المحاسبة والضرائب والخزينة", "الأرقام، التصريحات، الفواتير، التمويل…"],
    legal_risk: ["العقود والامتثال والتأمين", "العقود، النزاعات، الالتزامات القانونية، تغطية المخاطر…"],
    team: ["الفريق والتوظيف والتكوين", "التوظيف، التكوين، تنظيم العمل، المناخ الاجتماعي…"],
    operations: ["المشتريات والمخزون والمقرات والصيانة", "الموردون، التسليم، المستودع، الأشغال، الصيانة…"],
    quality: ["الجودة والسلامة المهنية والشهادات", "المعايير، الافتحاصات، النظافة، البيئة، ISO…"],
    general: ["لا أعرف، أريد تقييماً عاماً", "أسئلة عرضانية قليلة لتحديد أولوياتكم."],
  },
  domainQuestionContext: (domain: string) => `المجال المعني: ${domain}`,
  shortLabels: {
    owner: "مسؤول محدد", kpi: "مؤشرات متابعة", risks: "مخاطر محددة", tools: "أدوات ملائمة",
    incidents: "حوادث خلال 12 شهراً", documentation: "إجراءات موثّقة", skills: "الكفاءات والموارد",
  },
  questions: {
    owner: { label: "هل يقود هذا المجال مسؤول محدد بوضوح؟", help: "شخص يقرر ويتابع الموضوع يومياً." },
    kpi: { label: "هل تتوفرون على مؤشرات منتظمة لقياس أداء هذا المجال؟", help: "مثلاً لوحة قيادة تُحدَّث كل شهر." },
    risks: { label: "هل المخاطر الكبرى لهذا المجال محددة ومقيّمة ومتابَعة؟", help: "أجيبوا حسب ما تعرفونه اليوم." },
    tools: { label: "هل تلبي الأدوات المستعملة الحاجيات وتتواصل في ما بينها بشكل صحيح؟", help: "البرامج أو الملفات أو الوسائل المستعملة لهذا الموضوع." },
    incidents: { label: "هل عرفتم حوادث أو تأخيرات أو خسائر أو شكايات مهمة في هذا المجال خلال الاثني عشر شهراً الماضية؟", help: "حدث واحد بارز يكفي للإجابة بنعم." },
    documentation: { label: "هل السياسات والإجراءات والمسؤوليات موثّقة ومحيّنة؟", help: "سؤال تكميلي مرتبط بإجابتكم عن المخاطر." },
    skills: { label: "هل تتوفر الفرق على الكفاءات والموارد اللازمة؟", help: "سؤال تكميلي مرتبط بالحوادث المصرّح بها." },
  },
  options: { YES: "نعم", NO: "لا", PARTIAL: "جزئياً", UNKNOWN: "لا أعرف" },
  followUpBadge: "تعميق",
  chain: {
    owner: { title: "تعيين مسؤول للقيادة", anomaly: "لا يوجد مسؤول محدد بوضوح يقود هذا الموضوع.", risk: "تتأخر القرارات وتضيع الإجراءات بسبب غياب المتابعة.", recommendation: "تعيين مسؤول بنطاق واضح وموعد متابعة منتظم." },
    kpi: { title: "القياس من أجل القيادة", anomaly: "أداء هذا الموضوع لا يُقاس بانتظام.", risk: "تُكتشف الانحرافات متأخرة فيرتفع ثمن تصحيحها.", recommendation: "تحديد 3 إلى 5 مؤشرات بسيطة ومراجعتها كل شهر." },
    risks: { title: "رسم خريطة المخاطر", anomaly: "المخاطر الكبرى غير محددة أو غير متابَعة بشكل كامل.", risk: "قد يوقف حادث غير متوقع النشاط أو يكلّف كثيراً.", recommendation: "حصر المخاطر الرئيسية وتقييمها وتحديد إجراء وقائي لكل منها." },
    tools: { title: "تحديث الأدوات", anomaly: "الأدوات لا تغطي الحاجيات جيداً أو لا تتواصل في ما بينها.", risk: "تتراكم إعادة الإدخال والأخطاء وضياع الوقت.", recommendation: "جرد الأدوات وإعطاء الأولوية لما يعرقل العمل اليومي." },
    incidents: { title: "معالجة الحوادث الأخيرة", anomaly: "وقعت حوادث أو تأخيرات أو شكايات مهمة خلال 12 شهراً.", risk: "بدون تحليل الأسباب قد تتكرر وتمس الثقة.", recommendation: "تحليل أسباب الحوادث البارزة وإطلاق إجراءات تصحيحية." },
    documentation: { title: "توثيق قواعد العمل", anomaly: "الإجراءات والمسؤوليات غير موثّقة أو غير محيّنة.", risk: "تعتمد الاستمرارية على أشخاص قلائل وتتكرر الأخطاء.", recommendation: "تحرير الإجراءات الأساسية وتحديد من يفعل ماذا." },
    skills: { title: "تعزيز الكفاءات", anomaly: "الكفاءات أو الموارد المتاحة غير كافية.", risk: "يرتفع الضغط والأخطاء وتتأخر المشاريع.", recommendation: "تحديد النواقص والاختيار بين التكوين أو التوظيف أو الدعم الخارجي." },
  },
  verifyChain: { title: "توضيح ما يبقى غير مؤكد", anomaly: "بعض الإجابات بقيت «لا أعرف».", risk: "قد تبقى أولوية حقيقية غير مرئية.", recommendation: "التحقق من هذه النقاط مع الشخص المعني قبل اتخاذ القرار." },
  chainLabels: { anomaly: "الملاحظة", risk: "الخطر", recommendation: "التوصية" },
  severity: { high: "أولوية مرتفعة", medium: "أولوية متوسطة", low: "أولوية أقل", verify: "للتحقق" },
  resultTitle: (domain: string) => `أولوياتكم: ${domain}`,
  resultIntro: "تنبع هذه الأولويات مباشرة من إجاباتكم. إنها إضاءة أولية إرشادية، دون نقطة أو تصنيف.",
  resultContext: (sector: string, size: string) => `السياق المعتمد: ${sector} · ${size}.`,
  sourceLabel: "السؤال المصدر",
  recapTitle: "تحققوا من إجاباتكم",
  recapIntro: "يمكنكم تصحيح كل إجابة قبل رؤية أولوياتكم.",
  seePriorities: "عرض أولوياتي",
  prepareNeed: "إعداد طلبي انطلاقاً من هذا التقييم",
  prepareNeedHint: "سيُستعاد مجالكم وأولوياتكم دون إعادة إدخالها، ويمكنكم حفظ الطلب في فضاء الزبون.",
  noPriority: "لم تظهر أي أولوية خاصة من إجاباتكم. هذه النتيجة ليست شهادة.",
  changeDomain: "تغيير الموضوع",
  needSummary: (domain: string, items: readonly string[]) => `تشخيص ماتريسيا الأولي — ${domain}. الأولويات: ${items.join("؛ ")}.`,
};

export type DomainCopy = typeof fr;
export function getDiagnosticDomainCopy(locale: Locale): DomainCopy { return locale === "ar" ? ar : fr; }
export type { SpecificDomainId };
