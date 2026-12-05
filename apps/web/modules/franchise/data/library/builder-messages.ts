import { getBuilderMessages, type BuilderMessages } from "@/modules/shared/catalogue-builders/messages";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

type FranchiseOverrides = Partial<Omit<BuilderMessages, "ruleActions">> & { ruleActions?: Partial<BuilderMessages["ruleActions"]> };

/** Business wording of the shared catalogue builders for franchisees: no release, key or engine vocabulary. */
const overrides: Record<Locale, FranchiseOverrides> = {
  fr: {
    questionTitle: "Ajouter une question",
    questionDescription: "Rédigez la question en français et en arabe. Elle reste en brouillon jusqu’à sa validation par Matricia.",
    questionKey: "Code de la question",
    dataKey: "Code de la donnée",
    confirmQuestion: "J’ai vérifié les libellés en français et en arabe, le service et la sensibilité.",
    questionCreated: "Question enregistrée en brouillon.",
    ruleTitle: "Créer une règle",
    ruleDescription: "Choisissez la question à évaluer, la réponse attendue et ce qui doit se passer. La règle reste en brouillon jusqu’à sa validation.",
    ruleKey: "Code de la règle",
    predicateQuestionKey: "Question évaluée",
    confirmRule: "J’ai vérifié la condition, l’action, la cible et la sensibilité.",
    ruleCreated: "Règle enregistrée en brouillon.",
    ruleActions: { BLOCK_RFQ: "Bloquer la demande de devis" },
    formTitle: "Créer un questionnaire",
    formDescription: "Donnez un titre en français et en arabe et nommez la première section. Le questionnaire reste en brouillon jusqu’à sa validation.",
    catalogReleaseId: "Publication de rattachement",
    engineVersion: "Version du questionnaire",
    policyVersion: "Version des règles applicables",
    sectionKey: "Code de la première section",
    confirmForm: "J’ai vérifié les contenus en français et en arabe, le public visé et la sensibilité.",
    formCreated: "Questionnaire enregistré en brouillon avec sa première section.",
    changeReason: "Motif de la modification",
  },
  ar: {
    questionTitle: "إضافة سؤال",
    questionDescription: "اكتبوا السؤال بالفرنسية والعربية. يبقى مسودة إلى حين اعتماده من Matricia.",
    questionKey: "رمز السؤال",
    dataKey: "رمز المعطى",
    confirmQuestion: "تحققت من النصين الفرنسي والعربي والخدمة ودرجة الحساسية.",
    questionCreated: "تم حفظ السؤال كمسودة.",
    ruleTitle: "إنشاء قاعدة",
    ruleDescription: "اختاروا السؤال المقيَّم والإجابة المتوقعة وما يجب أن يحدث. تبقى القاعدة مسودة حتى اعتمادها.",
    ruleKey: "رمز القاعدة",
    predicateQuestionKey: "السؤال المقيَّم",
    confirmRule: "تحققت من الشرط والإجراء والهدف ودرجة الحساسية.",
    ruleCreated: "تم حفظ القاعدة كمسودة.",
    ruleActions: { BLOCK_RFQ: "حظر طلب عرض السعر" },
    formTitle: "إنشاء استبيان",
    formDescription: "أدخلوا عنواناً بالفرنسية والعربية وسمّوا القسم الأول. يبقى الاستبيان مسودة حتى اعتماده.",
    catalogReleaseId: "النشر المرتبط",
    engineVersion: "نسخة الاستبيان",
    policyVersion: "نسخة القواعد المطبقة",
    sectionKey: "رمز القسم الأول",
    confirmForm: "تحققت من المحتوى بالفرنسية والعربية والجمهور المستهدف ودرجة الحساسية.",
    formCreated: "تم حفظ الاستبيان كمسودة مع قسمه الأول.",
    changeReason: "سبب التعديل",
  },
};

export function getFranchiseBuilderMessages(locale: Locale): BuilderMessages {
  const base = getBuilderMessages(locale);
  const { ruleActions, ...rest } = overrides[locale];
  return { ...base, ...rest, ruleActions: { ...base.ruleActions, ...ruleActions } };
}
