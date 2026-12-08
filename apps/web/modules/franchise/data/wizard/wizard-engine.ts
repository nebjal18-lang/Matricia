import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * Guided assistants of the franchise space. Pure rules, shared by the server
 * actions and the UI: which steps exist, which fields each step requires,
 * what blocks submission. The UI renders the evaluation and never decides.
 */

export const WIZARD_KINDS = ["QUESTIONNAIRE", "SERVICE", "RULE", "CSV_IMPORT", "INVITE_CLIENT", "INVITE_PROVIDER", "FOLLOWUP", "ACTIVATION", "CORRECTIVE_PLAN"] as const;
export type WizardKind = (typeof WIZARD_KINDS)[number];

type Bilingual = readonly [fr: string, ar: string];
export type FieldRule = {
  key: string;
  label: Bilingual;
  /** Both FR and AR values are required (stored as `${key}Fr` / `${key}Ar`). */
  bilingual?: boolean;
  minLength?: number;
  /** Closed list of answers, rendered as radio buttons. */
  choices?: ReadonlyArray<{ value: string; label: Bilingual; hint?: Bilingual }>;
};

export type WizardStepDefinition = {
  key: string;
  title: Bilingual;
  help: Bilingual;
  fields: readonly FieldRule[];
};

export type WizardDefinition = {
  kind: WizardKind;
  title: Bilingual;
  steps: readonly WizardStepDefinition[];
  /** Shown on the final review: what happens after submission. */
  outcome: Bilingual;
};

const STEP_REVIEW: WizardStepDefinition = {
  key: "review",
  title: ["Vérification", "التحقق"],
  help: ["Relisez le récapitulatif. Les points bloquants sont listés ; corrigez-les avant d'envoyer.", "راجعوا الملخص. النقاط المانعة مذكورة؛ صحِّحوها قبل الإرسال."],
  fields: [],
};

export const WIZARDS: Record<WizardKind, WizardDefinition> = {
  QUESTIONNAIRE: {
    kind: "QUESTIONNAIRE",
    title: ["Créer un questionnaire", "إنشاء استبيان"],
    outcome: ["Le questionnaire est créé en brouillon dans votre bibliothèque. Vous ajoutez ensuite ses questions et ses règles, puis vous le soumettez à Matricia : rien n'est publié avant sa décision.", "يُنشأ الاستبيان كمسودة في مكتبتكم. تضيفون بعدها أسئلته وقواعده ثم تقدّمونه إلى Matricia: لا يُنشر شيء قبل قرارها."],
    steps: [
      { key: "identity", title: ["Nom et objectif", "الاسم والهدف"], help: ["Un nom clair et une phrase qui explique au client ce que ce diagnostic lui apporte. Exemple : « Diagnostic RH — évaluez vos obligations sociales ».", "اسم واضح وجملة تشرح للعميل ما يقدمه له هذا التشخيص. مثال: «تشخيص الموارد البشرية — قيِّموا التزاماتكم الاجتماعية»."], fields: [{ key: "title", label: ["Nom", "الاسم"], bilingual: true, minLength: 3 }, { key: "description", label: ["Objectif pour le client", "الهدف بالنسبة للعميل"], bilingual: true, minLength: 10 }] },
      { key: "section", title: ["Première partie", "الجزء الأول"], help: ["Un questionnaire est organisé en parties. Nommez la première (par exemple « Situation actuelle ») ; vous pourrez en ajouter d'autres ensuite.", "يتكون الاستبيان من أجزاء. سمّوا الجزء الأول (مثلاً «الوضعية الحالية»)؛ ويمكنكم إضافة أجزاء أخرى لاحقاً."], fields: [{ key: "sectionLabel", label: ["Nom de la partie", "اسم الجزء"], bilingual: true, minLength: 2 }] },
      { key: "sensitivity", title: ["Validation centrale", "المصادقة المركزية"], help: ["Indiquez si ce questionnaire touche à des sujets financiers ou juridiques sensibles : dans ce cas, Matricia le valide avant toute diffusion.", "حدِّدوا ما إذا كان هذا الاستبيان يتناول مواضيع مالية أو قانونية حساسة: في هذه الحالة تصادق عليه Matricia قبل أي نشر."], fields: [{ key: "sensitive", label: ["Sujet sensible", "موضوع حساس"], choices: [
        { value: "no", label: ["Non, contenu ordinaire", "لا، محتوى عادي"], hint: ["Matricia examine le contenu avant publication, comme pour tout contenu.", "تراجع Matricia المحتوى قبل النشر كأي محتوى."] },
        { value: "yes", label: ["Oui, sujet financier ou juridique", "نعم، موضوع مالي أو قانوني"], hint: ["Une validation centrale renforcée est demandée.", "تُطلب مصادقة مركزية معزَّزة."] },
      ] }] },
      STEP_REVIEW,
    ],
  },
  SERVICE: {
    kind: "SERVICE",
    title: ["Créer un service", "إنشاء خدمة"],
    outcome: ["Le service est enregistré en brouillon. Soumettez-le quand son questionnaire est prêt.", "تُسجَّل الخدمة كمسودة. قدِّموها عندما يكون استبيانها جاهزاً."],
    steps: [
      { key: "category", title: ["Catégorie", "الفئة"], help: ["Rangez le service dans la bonne catégorie : vos clients le trouveront plus facilement.", "صنِّفوا الخدمة في الفئة المناسبة ليجدها عملاؤكم بسهولة."], fields: [{ key: "subcategoryId", label: ["Catégorie", "الفئة"] }] },
      { key: "identity", title: ["Nom et description", "الاسم والوصف"], help: ["Décrivez le résultat obtenu par le client, en français et en arabe.", "صِفوا النتيجة التي يحصل عليها العميل بالفرنسية والعربية."], fields: [{ key: "name", label: ["Nom", "الاسم"], bilingual: true, minLength: 3 }, { key: "description", label: ["Description", "الوصف"], bilingual: true, minLength: 20 }] },
      { key: "deliverables", title: ["Livrables", "المخرجات"], help: ["Listez ce que le client reçoit à la fin (rapport, plan d'action…).", "اذكروا ما يتسلمه العميل في النهاية (تقرير، خطة عمل…)."], fields: [{ key: "deliverables", label: ["Livrables (un par ligne)", "المخرجات (واحد في كل سطر)"], bilingual: true, minLength: 3 }] },
      STEP_REVIEW,
    ],
  },
  RULE: {
    kind: "RULE",
    title: ["Créer une règle", "إنشاء قاعدة"],
    outcome: ["La règle est enregistrée en brouillon et pourra être associée à vos questionnaires.", "تُسجَّل القاعدة كمسودة ويمكن ربطها باستبياناتكم."],
    steps: [
      { key: "trigger", title: ["Question déclencheuse", "السؤال المُحفِّز"], help: ["Choisissez la question Oui/Non dont la réponse déclenche la règle. Pour un autre type de question, utilisez le mode expert.", "اختاروا سؤال نعم/لا الذي تُفعِّل إجابته القاعدة. لنوع آخر من الأسئلة استعملوا الوضع المتقدم."], fields: [{ key: "questionVersionId", label: ["Question", "السؤال"] }] },
      { key: "condition", title: ["Condition", "الشرط"], help: ["Indiquez la réponse qui déclenche la règle.", "حدِّدوا الإجابة التي تُفعِّل القاعدة."], fields: [{ key: "answer", label: ["La règle s'applique quand la réponse est", "تُطبَّق القاعدة عندما تكون الإجابة"], choices: [
        { value: "yes", label: ["Oui", "نعم"] },
        { value: "no", label: ["Non", "لا"] },
      ] }] },
      { key: "result", title: ["Résultat", "النتيجة"], help: ["Choisissez ce que produit la règle et rédigez ce que le client verra, en français et en arabe.", "اختاروا ما تُنتجه القاعدة وحرِّروا ما سيراه العميل بالفرنسية والعربية."], fields: [
        { key: "outcome", label: ["La règle produit", "تُنتج القاعدة"], choices: [
          { value: "ANOMALY_WARNING", label: ["Une anomalie à surveiller", "ملاحظة للمتابعة"], hint: ["Signalée au client sans bloquer.", "تُبلَّغ للعميل دون حظر."] },
          { value: "ANOMALY_CRITICAL", label: ["Une anomalie critique", "ملاحظة حرجة"], hint: ["Mise en avant dans le diagnostic.", "تُبرَز في التشخيص."] },
          { value: "HUMAN_REVIEW", label: ["Une revue par un expert", "مراجعة من خبير"], hint: ["Le dossier est relu avant la suite.", "يُراجَع الملف قبل المتابعة."] },
        ] },
        { key: "title", label: ["Titre", "العنوان"], bilingual: true, minLength: 3 },
        { key: "clientText", label: ["Explication pour le client", "شرح للعميل"], bilingual: true, minLength: 10 },
      ] },
      STEP_REVIEW,
    ],
  },
  CSV_IMPORT: {
    kind: "CSV_IMPORT",
    title: ["Importer un fichier", "استيراد ملف"],
    outcome: ["Les lignes valides sont importées en brouillon ; rien n'est publié.", "تُستورد الأسطر الصالحة كمسودات؛ ولا يُنشر شيء."],
    steps: [
      { key: "file", title: ["Fichier", "الملف"], help: ["Téléchargez le modèle, remplissez-le puis déposez-le.", "حمِّلوا النموذج واملؤوه ثم أودعوه."], fields: [{ key: "fileName", label: ["Fichier", "الملف"] }] },
      STEP_REVIEW,
    ],
  },
  INVITE_CLIENT: {
    kind: "INVITE_CLIENT",
    title: ["Inviter un client", "دعوة عميل"],
    outcome: ["L'invitation est envoyée et suivie dans votre réseau ; une relance vous sera proposée après 7 jours.", "تُرسل الدعوة وتُتابع في شبكتكم؛ وستُقترح عليكم متابعة بعد 7 أيام."],
    steps: [
      { key: "contact", title: ["Contact", "جهة الاتصال"], help: ["Nom et adresse e-mail de la personne à inviter.", "اسم الشخص المدعو وبريده الإلكتروني."], fields: [{ key: "displayName", label: ["Nom", "الاسم"], minLength: 2 }, { key: "email", label: ["E-mail", "البريد الإلكتروني"] }] },
      { key: "message", title: ["Message", "الرسالة"], help: ["Un message est proposé ; vous pouvez l'adapter.", "رسالة مقترحة يمكنكم تعديلها."], fields: [{ key: "message", label: ["Message", "الرسالة"], minLength: 10 }] },
      STEP_REVIEW,
    ],
  },
  INVITE_PROVIDER: {
    kind: "INVITE_PROVIDER",
    title: ["Inviter un sous-traitant", "دعوة مقاول من الباطن"],
    outcome: ["L'invitation est envoyée ; le professionnel rejoint votre réseau après son inscription.", "تُرسل الدعوة؛ وينضم المهني إلى شبكتكم بعد تسجيله."],
    steps: [
      { key: "contact", title: ["Contact", "جهة الاتصال"], help: ["Nom et adresse e-mail du professionnel.", "اسم المهني وبريده الإلكتروني."], fields: [{ key: "displayName", label: ["Nom", "الاسم"], minLength: 2 }, { key: "email", label: ["E-mail", "البريد الإلكتروني"] }] },
      { key: "message", title: ["Message", "الرسالة"], help: ["Un message est proposé ; vous pouvez l'adapter.", "رسالة مقترحة يمكنكم تعديلها."], fields: [{ key: "message", label: ["Message", "الرسالة"], minLength: 10 }] },
      STEP_REVIEW,
    ],
  },
  FOLLOWUP: {
    kind: "FOLLOWUP",
    title: ["Relancer un contact", "متابعة جهة اتصال"],
    outcome: ["La relance est enregistrée et la prochaine échéance recalculée.", "تُسجَّل المتابعة ويُعاد حساب الموعد التالي."],
    steps: [
      { key: "contact", title: ["Contact", "جهة الاتصال"], help: ["Choisissez le contact à relancer.", "اختاروا جهة الاتصال المراد متابعتها."], fields: [{ key: "prospectId", label: ["Contact", "جهة الاتصال"] }] },
      { key: "channel", title: ["Canal et message", "القناة والرسالة"], help: ["Choisissez le canal puis relisez le message proposé.", "اختاروا القناة ثم راجعوا الرسالة المقترحة."], fields: [{ key: "channel", label: ["Canal", "القناة"] }, { key: "summary", label: ["Résumé", "الملخص"], minLength: 3 }] },
      STEP_REVIEW,
    ],
  },
  ACTIVATION: {
    kind: "ACTIVATION",
    title: ["Terminer l'activation", "إتمام التفعيل"],
    outcome: ["Matricia vérifie vos pièces et vous prévient dès l'activation.", "تتحقق Matricia من وثائقكم وتُشعركم فور التفعيل."],
    steps: [
      { key: "documents", title: ["Pièces", "الوثائق"], help: ["Déposez les pièces de gouvernance demandées.", "أودعوا وثائق الحوكمة المطلوبة."], fields: [] },
      STEP_REVIEW,
    ],
  },
  CORRECTIVE_PLAN: {
    kind: "CORRECTIVE_PLAN",
    title: ["Avancer sur le plan correctif", "التقدم في الخطة التصحيحية"],
    outcome: ["Votre commentaire et vos preuves sont transmis à Matricia.", "يُحال تعليقكم وأدلتكم إلى Matricia."],
    steps: [
      { key: "comment", title: ["Commentaire et preuves", "التعليق والأدلة"], help: ["Expliquez ce qui a été fait et joignez une preuve si possible.", "اشرحوا ما تم إنجازه وأرفقوا دليلاً إن أمكن."], fields: [{ key: "comment", label: ["Commentaire", "التعليق"], minLength: 10 }] },
      STEP_REVIEW,
    ],
  },
};

export type WizardPayload = Record<string, unknown>;

export type WizardStepEvaluation = {
  key: string;
  index: number;
  title: string;
  help: string;
  complete: boolean;
  missing: string[];
};

export type WizardEvaluation = {
  kind: WizardKind;
  title: string;
  outcome: string;
  steps: WizardStepEvaluation[];
  /** Furthest step the user may open: every earlier step must be complete. */
  reachable: number;
  /** Step to show: the requested one, clamped to what is reachable. */
  current: number;
  blockers: string[];
  canSubmit: boolean;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

function textValue(payload: WizardPayload, key: string): string {
  const value = payload[key];
  return typeof value === "string" ? value.trim() : "";
}

function listLength(payload: WizardPayload, key: string): number {
  const value = payload[key];
  return Array.isArray(value) ? value.length : 0;
}

/** Extra checks that are not plain required fields. */
function stepSpecificMissing(kind: WizardKind, step: string, payload: WizardPayload, ar: boolean): string[] {
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const missing: string[] = [];
  if (kind === "ACTIVATION" && step === "documents" && listLength(payload, "documentIds") === 0) missing.push(t("Au moins une pièce déposée", "وثيقة مودعة واحدة على الأقل"));
  if ((kind === "INVITE_CLIENT" || kind === "INVITE_PROVIDER") && step === "contact") {
    const email = textValue(payload, "email");
    if (email && !EMAIL.test(email)) missing.push(t("Adresse e-mail valide", "بريد إلكتروني صالح"));
  }
  return missing;
}

export function evaluateWizard(kind: WizardKind, payload: WizardPayload, requestedStep: number, locale: Locale): WizardEvaluation {
  const ar = locale === "ar";
  const pick = (value: Bilingual) => value[ar ? 1 : 0];
  const definition = WIZARDS[kind];
  const steps: WizardStepEvaluation[] = definition.steps.map((step, index) => {
    const missing: string[] = [];
    for (const field of step.fields) {
      const keys = field.bilingual ? [`${field.key}Fr`, `${field.key}Ar`] : [field.key];
      for (const key of keys) {
        const value = textValue(payload, key);
        const suffix = field.bilingual ? (key.endsWith("Fr") ? (ar ? " (بالفرنسية)" : " (français)") : (ar ? " (بالعربية)" : " (arabe)")) : "";
        const invalidChoice = field.choices !== undefined && !field.choices.some((choice) => choice.value === value);
        if (!value || invalidChoice || (field.minLength !== undefined && value.length < field.minLength)) missing.push(`${pick(field.label)}${suffix}`);
      }
    }
    missing.push(...stepSpecificMissing(kind, step.key, payload, ar));
    return { key: step.key, index, title: pick(step.title), help: pick(step.help), complete: missing.length === 0, missing };
  });
  const reviewIndex = steps.length - 1;
  const firstIncomplete = steps.findIndex((step, index) => index < reviewIndex && !step.complete);
  const reachable = firstIncomplete === -1 ? reviewIndex : firstIncomplete;
  const requested = Number.isInteger(requestedStep) ? requestedStep : 0;
  const current = Math.max(0, Math.min(requested, reachable));
  const blockers = steps.slice(0, reviewIndex).flatMap((step) => step.missing.map((item) => `${step.title} : ${item}`));
  return {
    kind,
    title: pick(definition.title),
    outcome: pick(definition.outcome),
    steps,
    reachable,
    current,
    blockers,
    canSubmit: blockers.length === 0,
  };
}

export function isWizardKind(value: string): value is WizardKind {
  return (WIZARD_KINDS as readonly string[]).includes(value);
}

/** Franchise route of each assistant that has its own page (relative to /{locale}/franchise/). */
export const WIZARD_ROUTES: Partial<Record<WizardKind, string>> = {
  QUESTIONNAIRE: "questionnaires/nouveau", SERVICE: "services/nouveau", RULE: "regles/nouvelle",
};
