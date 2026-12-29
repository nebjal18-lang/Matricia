import type { FranchiseCrmDashboard } from "@/modules/franchise/data/crm/model";
import { humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import { franchiseeAllocation, type FranchiseDashboard } from "@/modules/franchise/data/governance/model";
import type { FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import { isOverdueFollowup } from "@/modules/franchise/data/followups/model";
import type { FranchiseCorrectivePlan } from "@/modules/franchise/data/quality/repository";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { evaluateWizard, WIZARD_ROUTES, type WizardKind, type WizardPayload } from "@/modules/franchise/data/wizard/wizard-engine";

/**
 * Franchise home dashboard, computed on the server from sources the caller is
 * already authorized to read. The UI only renders this model: it does no
 * business computation. A source that failed to load is reported as
 * unavailable, never replaced by zero.
 */

export type DashboardTone = "critical" | "action" | "info" | "done";

/** A guided action: what to do, why, and the steps the assistant walks through. */
export type AssistedAction = {
  label: string;
  href: string;
  /** Short explanation of the action and its outcome. */
  help: string;
  /** Ordered steps shown in the « Comment faire ? » guide. */
  steps: string[];
};

export type ActivationStep = {
  key: "library" | "mandate" | "entryFee" | "governance";
  done: boolean;
  title: string;
  detail: string;
  action: AssistedAction | null;
};

export type DashboardPriority = {
  key: string;
  tone: DashboardTone;
  title: string;
  detail: string;
  action: AssistedAction;
};

export type DashboardMetric = { key: string; label: string; value: string; hint: string; href: string; tone: DashboardTone };

export type FranchiseDashboardModel = {
  activation: { available: boolean; complete: boolean; steps: ActivationStep[] };
  priorities: DashboardPriority[];
  metrics: DashboardMetric[];
  library: {
    href: string;
    services: number;
    questionnaires: number;
    publishedQuestionnaires: number;
    rules: number;
    questions: number;
    versions: { drafts: number; inReview: number; returns: number; published: number };
    missing: string[];
    actions: AssistedAction[];
  };
  score: null | {
    globalPercent: string;
    health: string;
    healthTone: DashboardTone;
    period: string;
    axes: Array<{ label: string; percent: string; tone: DashboardTone }>;
    openAlerts: number;
    objectives: Array<{ title: string; progress: string; dueOn: string; overdue: boolean }>;
    activePlans: number;
    overduePlans: number;
  };
  network: null | {
    clients: number;
    providers: number;
    pendingInvitations: number;
    staleInvitations: number;
    registered: number;
    actions: AssistedAction[];
  };
  operations: null | { stages: Array<{ label: string; count: number }>; overdueFollowups: number };
  finance: null | {
    period: string | null;
    distributable: string | null;
    franchiseeShare: string | null;
    sharePercent: string | null;
    entryFee: null | { mode: string; remaining: string; dueOn: string };
    exempt: boolean;
    /** Finance page, where statements and the commission shares are detailed. */
    href: string;
  };
  recent: Array<{ id: string; title: string; detail: string; at: string; count: number }>;
  unavailable: Array<"CRM" | "GOVERNANCE" | "QUALITY">;
};

export type FranchiseDashboardInput = {
  locale: Locale;
  query: string;
  now: string;
  library: FranchiseLibraryWorkspace;
  crm: FranchiseCrmDashboard | null;
  governance: FranchiseDashboard | null;
  plans: FranchiseCorrectivePlan[] | null;
  /** Open assistant drafts of the signed-in user (resume them from « À faire maintenant »). */
  drafts?: Array<{ kind: WizardKind; stepIndex: number; payload: WizardPayload }>;
};

const STALE_INVITATION_MS = 7 * 24 * 60 * 60 * 1000;
const ACTIVE_MANDATE = new Set(["ACTIVE", "ACTIF", "APPROVED"]);
const PENDING_APPROVAL = new Set(["PENDING", "REQUESTED", "OPEN", "SUBMITTED"]);
const PUBLISHED = new Set(["PUBLISHED", "APPROVED"]);

function percentFromBps(bps: number): string {
  const whole = Math.trunc(bps / 100);
  const decimals = Math.abs(bps % 100);
  return decimals === 0 ? `${whole} %` : `${whole},${String(decimals).padStart(2, "0")} %`;
}

/** Formats a minor-unit amount (string of digits, may be signed) without floats. */
export function formatMinorAmount(minor: string, currency: string, locale: Locale): string {
  const value = BigInt(minor);
  const negative = value < BigInt(0);
  const abs = negative ? -value : value;
  const units = abs / BigInt(100);
  const cents = String(abs % BigInt(100)).padStart(2, "0");
  const grouped = units.toString().replace(/\B(?=(\d{3})+(?!\d))/gu, " ");
  const amount = `${negative ? "-" : ""}${grouped},${cents}`;
  return locale === "ar" ? `${amount} ${currency === "MAD" ? "د.م." : currency}` : `${amount} ${currency}`;
}

function bigSum(values: string[]): bigint {
  return values.reduce((total, value) => total + BigInt(value), BigInt(0));
}

function scoreTone(bps: number): DashboardTone {
  if (bps < 5000) return "critical";
  if (bps < 7500) return "action";
  return "done";
}

export function buildFranchiseDashboardModel(input: FranchiseDashboardInput): FranchiseDashboardModel {
  const { locale, query, library, crm, governance, plans } = input;
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const base = `/${locale}/franchise`;
  const nowMs = Date.parse(input.now);
  const franchiseId = library.mandate.franchiseId;
  const unavailable: FranchiseDashboardModel["unavailable"] = [];
  if (!crm) unavailable.push("CRM");
  if (!governance) unavailable.push("GOVERNANCE");
  if (!plans) unavailable.push("QUALITY");

  // ---------- Assisted actions (shared) ----------
  const createService: AssistedAction = {
    label: t("Créer un service", "إنشاء خدمة"),
    href: `${base}/services/nouveau${query}`,
    help: t("Un service décrit ce que vos clients peuvent demander. Il est créé en brouillon : rien n'est publié sans validation.", "الخدمة تصف ما يمكن لعملائكم طلبه. تُنشأ كمسودة ولا يُنشر شيء دون مصادقة."),
    steps: [
      t("Choisissez la catégorie du service.", "اختاروا فئة الخدمة."),
      t("Donnez un nom et une description en français et en arabe.", "أدخلوا اسماً ووصفاً بالفرنسية والعربية."),
      t("Précisez les livrables attendus.", "حدِّدوا المخرجات المنتظرة."),
      t("Enregistrez : le service reste en brouillon jusqu'à votre soumission.", "احفظوا: تبقى الخدمة مسودة حتى تقديمها."),
    ],
  };
  const createQuestionnaire: AssistedAction = {
    label: t("Créer un questionnaire", "إنشاء استبيان"),
    href: `${base}/questionnaires/nouveau${query}`,
    help: t("Le questionnaire guide le diagnostic du client. Vous le composez sans écrire de code.", "يوجّه الاستبيان تشخيص العميل. تُنشئونه دون أي برمجة."),
    steps: [
      t("Choisissez le service auquel le questionnaire se rattache.", "اختاروا الخدمة المرتبطة بالاستبيان."),
      t("Ajoutez les sections puis les questions (choix, texte, nombre…).", "أضيفوا الأقسام ثم الأسئلة (اختيار، نص، رقم…)."),
      t("Associez les règles qui détectent anomalies et recommandations.", "اربطوا القواعد التي تكشف الملاحظات والتوصيات."),
      t("Testez le parcours comme un client, puis proposez la version à Matricia.", "جرّبوا المسار كعميل ثم اقترحوا النسخة على Matricia."),
    ],
  };
  const createRule: AssistedAction = {
    label: t("Créer une règle", "إنشاء قاعدة"),
    href: `${base}/regles/nouvelle${query}`,
    help: t("Une règle transforme les réponses en anomalie, recommandation ou opportunité.", "تحوّل القاعدة الإجابات إلى ملاحظة أو توصية أو فرصة."),
    steps: [
      t("Choisissez la question déclencheuse.", "اختاروا السؤال المُحفِّز."),
      t("Définissez la condition (par exemple « réponse = Non »).", "حدِّدوا الشرط (مثلاً «الإجابة = لا»)."),
      t("Rédigez le résultat affiché au client, en français et en arabe.", "حرِّروا النتيجة المعروضة للعميل بالفرنسية والعربية."),
    ],
  };
  const submitDrafts: AssistedAction = {
    label: t("Finaliser et soumettre", "إكمال وتقديم"),
    href: `${base}/validations/brouillons${query}`,
    help: t("Un brouillon complet en français et en arabe peut être soumis à la validation de Matricia.", "يمكن تقديم المسودة المكتملة بالفرنسية والعربية لمصادقة Matricia."),
    steps: [
      t("Ouvrez le brouillon et complétez les champs signalés.", "افتحوا المسودة وأكملوا الحقول المشار إليها."),
      t("Vérifiez l'aperçu côté client.", "تحقَّقوا من المعاينة من جهة العميل."),
      t("Cliquez sur « Soumettre » : Matricia examine et vous prévient.", "انقروا «تقديم»: تراجع Matricia وتُشعركم."),
    ],
  };
  const fixReturns: AssistedAction = {
    label: t("Corriger", "تصحيح"),
    href: `${base}/validations/corrections${query}`,
    help: t("Matricia a renvoyé ces éléments avec un commentaire qui explique quoi corriger.", "أعادت Matricia هذه العناصر مع تعليق يشرح ما يجب تصحيحه."),
    steps: [
      t("Lisez le commentaire de Matricia.", "اقرؤوا تعليق Matricia."),
      t("Corrigez l'élément indiqué.", "صحِّحوا العنصر المعني."),
      t("Soumettez de nouveau.", "أعيدوا التقديم."),
    ],
  };
  const inviteProvider: AssistedAction = {
    label: t("Inviter un sous-traitant", "دعوة مقاول من الباطن"),
    href: `${base}/fournisseurs/inviter${query}`,
    help: t("Le professionnel invité rejoint votre réseau ; son origine reste tracée à votre franchise.", "ينضم المهني المدعو إلى شبكتكم ويبقى مصدره منسوباً إلى امتيازكم."),
    steps: [
      t("Saisissez le nom et l'adresse e-mail du professionnel.", "أدخلوا اسم المهني وبريده الإلكتروني."),
      t("Relisez le message d'invitation proposé.", "راجعوا رسالة الدعوة المقترحة."),
      t("Envoyez : vous suivez ensuite l'ouverture et l'inscription.", "أرسلوا: تتابعون بعدها الفتح والتسجيل."),
    ],
  };
  const inviteClient: AssistedAction = {
    label: t("Inviter un client", "دعوة عميل"),
    href: `${base}/clients/inviter${query}`,
    help: t("Le client invité est rattaché à votre franchise sans vous donner accès à ses données hors de votre bibliothèque.", "يُنسب العميل المدعو إلى امتيازكم دون منحكم الوصول إلى بياناته خارج مكتبتكم."),
    steps: [
      t("Saisissez le nom et l'adresse e-mail du client.", "أدخلوا اسم العميل وبريده الإلكتروني."),
      t("Relisez le message proposé.", "راجعوا الرسالة المقترحة."),
      t("Envoyez puis suivez l'invitation dans votre réseau.", "أرسلوا ثم تابعوا الدعوة في شبكتكم."),
    ],
  };
  const followupsAction: AssistedAction = {
    label: t("Relancer", "متابعة"),
    href: `${base}/relances${query}`,
    help: t("Une relance rappelle au contact l'invitation ou l'étape en attente.", "تذكّر المتابعة جهة الاتصال بالدعوة أو الخطوة المعلّقة."),
    steps: [
      t("Ouvrez la liste des relances dues.", "افتحوا قائمة المتابعات المستحقة."),
      t("Choisissez le contact et le canal.", "اختاروا جهة الاتصال والقناة."),
      t("Enregistrez la relance : la prochaine échéance est recalculée.", "سجِّلوا المتابعة: يُعاد حساب الموعد التالي."),
    ],
  };
  const qualityAction: AssistedAction = {
    label: t("Voir le plan d'action", "عرض خطة العمل"),
    href: `${base}/qualite${query}`,
    help: t("Chaque alerte explique sa cause. Le plan correctif fixe des objectifs datés ; vous pouvez commenter et joindre des preuves.", "كل تنبيه يشرح سببه. تحدد الخطة التصحيحية أهدافاً مؤرخة ويمكنكم التعليق وإرفاق الأدلة."),
    steps: [
      t("Lisez l'explication de l'alerte.", "اقرؤوا شرح التنبيه."),
      t("Réalisez l'action conseillée.", "نفِّذوا الإجراء المقترح."),
      t("Ajoutez un commentaire ou une preuve.", "أضيفوا تعليقاً أو دليلاً."),
    ],
  };

  // ---------- Activation ----------
  const govFranchise = governance?.franchises.find((item) => item.id === franchiseId) ?? governance?.franchises[0] ?? null;
  const book = governance?.books.find((item) => item.franchiseId === franchiseId) ?? governance?.books[0] ?? null;
  const isIt = library.mandate.type === "IT";
  const mandateActive = ACTIVE_MANDATE.has((govFranchise?.mandate?.status ?? govFranchise?.status ?? "").toUpperCase());
  const entryFeeSettled = isIt || govFranchise?.mandate?.entryFeeMode === "EXEMPT" || book?.entryFee != null;
  const pendingApprovals = (governance?.approvals ?? []).filter((item) => item.franchiseId === franchiseId && PENDING_APPROVAL.has(item.status.toUpperCase()));
  const governanceHref = `${base}/gouvernance${query}`;
  const steps: ActivationStep[] = [
    {
      key: "library",
      done: true,
      title: t("Bibliothèque attribuée", "المكتبة مُسندة"),
      detail: t(`Vous êtes le franchisé de « ${library.mandate.libraryName} ».`, `أنتم صاحب امتياز «${library.mandate.libraryName}».`),
      action: null,
    },
    {
      key: "mandate",
      done: mandateActive,
      title: t("Contrat de mandat signé et actif", "عقد التفويض موقَّع ونشِط"),
      detail: mandateActive ? t("Votre mandat est actif.", "تفويضكم نشِط.") : t("Votre mandat doit être signé puis activé par Matricia.", "يجب توقيع تفويضكم ثم تفعيله من طرف Matricia."),
      action: mandateActive ? null : {
        label: t("Voir mon mandat", "عرض تفويضي"),
        href: `${base}/perimetre${query}`,
        help: t("Le mandat fixe votre bibliothèque, votre territoire et vos droits.", "يحدد التفويض مكتبتكم ونطاقكم وحقوقكم."),
        steps: [t("Relisez le contrat de mandat.", "راجعوا عقد التفويض."), t("Signez-le depuis la page Documents.", "وقِّعوه من صفحة الوثائق."), t("Matricia active le mandat et vous prévient.", "تفعّل Matricia التفويض وتُشعركم.")],
      },
    },
    {
      key: "entryFee",
      done: entryFeeSettled,
      title: isIt ? t("Droit d'entrée : non applicable (franchise IT)", "رسم الدخول: غير مطبَّق (امتياز تقنية المعلومات)") : t("Droit d'entrée réglé ou en retenue", "رسم الدخول مؤدّى أو قيد الاقتطاع"),
      detail: isIt
        ? t("La franchise IT est exemptée de droit d'entrée.", "امتياز تقنية المعلومات معفى من رسم الدخول.")
        : entryFeeSettled
          ? t("Le règlement est enregistré : comptant ou retenue sur votre part, 6 mois au plus.", "الأداء مسجَّل: نقداً أو اقتطاعاً من حصتكم لمدة 6 أشهر كحد أقصى.")
          : t("Choisissez le mode de règlement : comptant ou retenue sur votre part pendant 6 mois au plus.", "اختاروا طريقة الأداء: نقداً أو اقتطاعاً من حصتكم لمدة 6 أشهر كحد أقصى."),
      action: entryFeeSettled ? null : {
        label: t("Choisir le règlement", "اختيار طريقة الأداء"),
        href: `${base}/finance${query}`,
        help: t("Le droit d'entrée est fixé par votre contrat ; Matricia enregistre le mode choisi.", "يحدد عقدكم رسم الدخول وتسجّل Matricia الطريقة المختارة."),
        steps: [t("Consultez le montant prévu par le contrat.", "اطّلعوا على المبلغ المحدد في العقد."), t("Choisissez comptant ou retenue (6 mois maximum).", "اختاروا نقداً أو اقتطاعاً (6 أشهر كحد أقصى)."), t("Matricia confirme l'échéancier.", "تؤكد Matricia الجدول الزمني.")],
      },
    },
    {
      key: "governance",
      done: pendingApprovals.length === 0,
      title: t("Dossier de gouvernance complet", "ملف الحوكمة مكتمل"),
      detail: pendingApprovals.length === 0
        ? t("Aucune décision en attente.", "لا قرار معلّق.")
        : plural(pendingApprovals.length, locale, { one: "{n} décision en attente de Matricia.", other: "{n} décisions en attente de Matricia." }, { one: "قرار واحد في انتظار Matricia.", two: "قراران في انتظار Matricia.", few: "{n} قرارات في انتظار Matricia.", other: "{n} قرار في انتظار Matricia." }),
      action: pendingApprovals.length === 0 ? null : {
        label: t("Suivre les décisions", "متابعة القرارات"),
        href: governanceHref,
        help: t("Les changements sensibles (financiers, juridiques) attendent une décision centrale motivée.", "التغييرات الحساسة (المالية والقانونية) تنتظر قراراً مركزياً معلَّلاً."),
        steps: [t("Ouvrez la gouvernance.", "افتحوا الحوكمة."), t("Complétez les pièces demandées, s'il y en a.", "أكملوا الوثائق المطلوبة إن وُجدت."), t("Attendez la décision : vous êtes prévenu.", "انتظروا القرار: ستُشعرون.")],
      },
    },
  ];
  const activation = { available: governance !== null, complete: governance !== null && steps.every((step) => step.done), steps };

  // ---------- Library ----------
  const questionnaires = library.questionnaires.filter((item) => item.status !== "ARCHIVED" && item.status !== "RETIRED");
  const services = library.services.filter((item) => item.status !== "ARCHIVED" && item.status !== "RETIRED");
  const rules = library.rules.filter((item) => item.status !== "ARCHIVED" && item.status !== "RETIRED");
  const publishedQuestionnaires = questionnaires.filter((item) => PUBLISHED.has(item.status)).length;
  const missing: string[] = [];
  if (services.length === 0) missing.push(t("Aucun service : commencez par décrire ce que vous proposez.", "لا توجد خدمة: ابدؤوا بوصف ما تقدّمونه."));
  if (questionnaires.length === 0) missing.push(t("Aucun questionnaire : vos clients ne peuvent pas encore faire de diagnostic.", "لا يوجد استبيان: لا يمكن لعملائكم إجراء تشخيص بعد."));
  else if (publishedQuestionnaires === 0) missing.push(t("Aucun questionnaire publié : soumettez-en un à Matricia.", "لا يوجد استبيان منشور: قدّموا واحداً إلى Matricia."));
  if (rules.length === 0) missing.push(t("Aucune règle : les anomalies et recommandations ne seront pas détectées.", "لا توجد قاعدة: لن تُكتشف الملاحظات والتوصيات."));
  if (services.length > 0 && questionnaires.length < services.length) {
    const gap = services.length - questionnaires.length;
    missing.push(plural(gap, locale, { one: "{n} service sans questionnaire associé.", other: "{n} services sans questionnaire associé." }, { one: "خدمة واحدة دون استبيان مرتبط.", two: "خدمتان دون استبيان مرتبط.", few: "{n} خدمات دون استبيان مرتبط.", other: "{n} خدمة دون استبيان مرتبط." }));
  }

  // ---------- Score & corrective plan ----------
  const snapshots = (crm?.snapshots ?? []).filter((item) => item.franchiseId === franchiseId).sort((a, b) => b.periodEnd.localeCompare(a.periodEnd));
  const latest = snapshots[0] ?? null;
  const openAlerts = (crm?.alerts ?? []).filter((item) => item.franchiseId === franchiseId && item.status === "OPEN");
  const objectives = (crm?.objectives ?? []).filter((item) => item.franchiseId === franchiseId && item.status === "ACTIVE");
  const activePlans = (plans ?? []).filter((item) => item.franchiseId === franchiseId && (item.status === "ACTIVE" || item.status === "APPROVED"));
  const overduePlans = activePlans.filter((item) => Date.parse(item.dueOn) < nowMs);
  const HEALTH: Record<string, [string, string, DashboardTone]> = {
    HEALTHY: ["Bonne santé", "وضع جيد", "done"],
    ATTENTION: ["À surveiller", "يحتاج متابعة", "action"],
    IMPROVEMENT_PLAN: ["Plan d'amélioration", "خطة تحسين", "action"],
    UNDER_REVIEW: ["En revue par Matricia", "قيد مراجعة Matricia", "critical"],
  };
  const metricLabel = new Map((crm?.metrics ?? []).map((metric) => [metric.axis, ar ? metric.labelAr : metric.labelFr]));
  const score = crm && latest ? {
    globalPercent: percentFromBps(latest.globalScoreBps),
    health: (HEALTH[latest.healthSuggestion] ?? HEALTH.ATTENTION!)[ar ? 1 : 0],
    healthTone: (HEALTH[latest.healthSuggestion] ?? HEALTH.ATTENTION!)[2],
    period: `${humanizeIsoDatesInText(latest.periodStart, locale)} – ${humanizeIsoDatesInText(latest.periodEnd, locale)}`,
    axes: Object.entries(latest.axisScores).map(([axis, bps]) => ({ label: metricLabel.get(axis) ?? axis.replace(/_/gu, " ").toLowerCase(), percent: percentFromBps(bps), tone: scoreTone(bps) })),
    openAlerts: openAlerts.length,
    objectives: objectives.map((item) => ({
      title: ar ? item.titleAr : item.titleFr,
      progress: `${item.currentValue} / ${item.targetValue}`,
      dueOn: item.dueOn,
      overdue: Date.parse(item.dueOn) < nowMs,
    })),
    activePlans: activePlans.length,
    overduePlans: overduePlans.length,
  } : null;

  // ---------- Network ----------
  const prospects = (crm?.prospects ?? []).filter((item) => item.franchiseId === franchiseId);
  const pendingInvites = prospects.filter((item) => item.stage === "SENT" || item.stage === "OPENED");
  const staleInvites = pendingInvites.filter((item) => {
    const sent = item.invitation?.sentAt ?? item.createdAt ?? null;
    return sent !== null && nowMs - Date.parse(sent) > STALE_INVITATION_MS;
  });
  const network = crm ? {
    clients: prospects.filter((item) => item.type === "CLIENT").length,
    providers: prospects.filter((item) => item.type === "PROVIDER").length,
    pendingInvitations: pendingInvites.length,
    staleInvitations: staleInvites.length,
    registered: prospects.filter((item) => item.stage !== "SENT" && item.stage !== "OPENED").length,
    actions: [inviteClient, inviteProvider],
  } : null;

  // ---------- Operations ----------
  const STAGE_LABELS: Array<[string, string, string[]]> = [
    ["Diagnostics", "التشخيصات", ["DIAGNOSTIC_STARTED"]],
    ["Opportunités", "الفرص", ["OPPORTUNITY_CREATED"]],
    ["Devis", "عروض الأسعار", ["RFQ_STARTED"]],
    ["Contrats", "العقود", ["CONTRACT_SIGNED"]],
  ];
  const overdueFollowups = prospects.filter((item) => isOverdueFollowup(item.stage, item.nextFollowupAt, nowMs)).length;
  const operations = crm ? {
    stages: STAGE_LABELS.map(([fr, arLabel, codes]) => ({ label: ar ? arLabel : fr, count: prospects.filter((item) => codes.includes(item.stage)).length })),
    overdueFollowups,
  } : null;

  // ---------- Finance (read-only, versioned engine data) ----------
  let finance: FranchiseDashboardModel["finance"] = null;
  if (governance) {
    const closure = book?.latestClosure ?? null;
    const latestFull = book?.closures.find((item) => item.id === closure?.id) ?? null;
    const share = book ? franchiseeAllocation(book.type, latestFull?.allocations ?? book.allocations) : null;
    let entryFee: NonNullable<FranchiseDashboardModel["finance"]>["entryFee"] = null;
    if (book?.entryFee && !isIt) {
      const ledger = book.entryFeeLedger ?? [];
      const settled = bigSum(ledger.filter((item) => item.entryType === "PAYMENT" || item.entryType === "WITHHOLDING").map((item) => item.amountMinor))
        - bigSum(ledger.filter((item) => item.entryType === "REVERSAL").map((item) => item.amountMinor.replace(/^-/u, "")));
      const remaining = BigInt(book.entryFee.principalMinor) - settled;
      const MODES: Record<string, [string, string]> = {
        UPFRONT: ["Comptant", "نقداً"],
        INSTALLMENT: ["Échéancier", "أقساط"],
        REVENUE_WITHHOLDING: ["Retenue sur votre part", "اقتطاع من حصتكم"],
        EXEMPT: ["Exonéré", "معفى"],
      };
      entryFee = {
        mode: (MODES[book.entryFee.mode] ?? [book.entryFee.mode, book.entryFee.mode])[ar ? 1 : 0],
        remaining: formatMinorAmount((remaining > BigInt(0) ? remaining : BigInt(0)).toString(), book.currency, locale),
        dueOn: book.entryFee.dueOn,
      };
    }
    finance = {
      period: closure ? `${humanizeIsoDatesInText(closure.periodStart, locale)} – ${humanizeIsoDatesInText(closure.periodEnd, locale)}` : null,
      distributable: closure && book ? formatMinorAmount(closure.profitMinor, book.currency, locale) : null,
      franchiseeShare: share && book && "amountMinor" in share ? formatMinorAmount(share.amountMinor, book.currency, locale) : null,
      sharePercent: share ? percentFromBps(share.shareBps) : null,
      entryFee,
      exempt: isIt,
      href: `${base}/finance${query}`,
    };
  }

  // ---------- Priorities (« À faire maintenant ») ----------
  const priorities: DashboardPriority[] = [];
  for (const draft of input.drafts ?? []) {
    const route = WIZARD_ROUTES[draft.kind];
    if (!route) continue;
    const evaluation = evaluateWizard(draft.kind, draft.payload, draft.stepIndex, locale);
    const stepLabel = t(`étape ${evaluation.current + 1} sur ${evaluation.steps.length}`, `الخطوة ${evaluation.current + 1} من ${evaluation.steps.length}`);
    priorities.push({
      key: `draft-${draft.kind}`,
      tone: "action",
      title: t(`Reprendre : ${evaluation.title}`, `استئناف: ${evaluation.title}`),
      detail: t(`Brouillon enregistré, ${stepLabel} (« ${evaluation.steps[evaluation.current]!.title} »).`, `مسودة محفوظة، ${stepLabel} («${evaluation.steps[evaluation.current]!.title}»).`),
      action: {
        label: t("Reprendre", "استئناف"),
        href: `${base}/${route}${query}`,
        help: t("Vous reprenez exactement là où vous vous êtes arrêté ; rien n'a été envoyé.", "تستأنفون من حيث توقفتم بالضبط؛ لم يُرسل أي شيء."),
        steps: evaluation.steps.map((step) => step.title),
      },
    });
  }
  for (const step of steps) {
    if (!step.done && step.action) priorities.push({ key: `activation-${step.key}`, tone: "critical", title: step.title, detail: step.detail, action: step.action });
  }
  if (overduePlans.length > 0) priorities.push({
    key: "plans",
    tone: "critical",
    title: plural(overduePlans.length, locale, { one: "{n} action du plan correctif en retard", other: "{n} actions du plan correctif en retard" }, { one: "إجراء واحد متأخر في الخطة التصحيحية", two: "إجراءان متأخران في الخطة التصحيحية", few: "{n} إجراءات متأخرة في الخطة التصحيحية", other: "{n} إجراءً متأخرًا في الخطة التصحيحية" }),
    detail: t("Réalisez l'action ou expliquez le retard avec une preuve.", "نفِّذوا الإجراء أو برِّروا التأخير بدليل."),
    action: qualityAction,
  });
  if (library.counts.returns > 0) priorities.push({
    key: "returns",
    tone: "action",
    title: plural(library.counts.returns, locale, { one: "{n} élément renvoyé en correction par Matricia", other: "{n} éléments renvoyés en correction par Matricia" }, { one: "عنصر واحد أعادته Matricia للتصحيح", two: "عنصران أعادتهما Matricia للتصحيح", few: "{n} عناصر أعادتها Matricia للتصحيح", other: "{n} عنصرًا أعادتها Matricia للتصحيح" }),
    detail: t("Lisez le commentaire, corrigez puis soumettez de nouveau.", "اقرؤوا التعليق وصحِّحوا ثم أعيدوا التقديم."),
    action: fixReturns,
  });
  const criticalAlerts = openAlerts.filter((item) => item.severity === "CRITICAL");
  if (criticalAlerts.length > 0) priorities.push({
    key: "alerts",
    tone: "critical",
    title: plural(criticalAlerts.length, locale, { one: "{n} alerte critique de qualité", other: "{n} alertes critiques de qualité" }, { one: "تنبيه جودة حرج واحد", two: "تنبيها جودة حرجان", few: "{n} تنبيهات جودة حرجة", other: "{n} تنبيه جودة حرج" }),
    detail: humanizeIsoDatesInText(ar ? criticalAlerts[0]!.explanationAr : criticalAlerts[0]!.explanationFr, locale),
    action: qualityAction,
  });
  if (services.length === 0) priorities.push({ key: "start", tone: "action", title: t("Créez votre premier service", "أنشئوا خدمتكم الأولى"), detail: createService.help, action: createService });
  else if (questionnaires.length === 0) priorities.push({ key: "questionnaire", tone: "action", title: t("Créez votre premier questionnaire", "أنشئوا استبيانكم الأول"), detail: createQuestionnaire.help, action: createQuestionnaire });
  if (library.counts.drafts > 0) priorities.push({
    key: "drafts",
    tone: "action",
    title: plural(library.counts.drafts, locale, { one: "{n} brouillon à finaliser", other: "{n} brouillons à finaliser" }, { one: "مسودة واحدة للإكمال", two: "مسودتان للإكمال", few: "{n} مسودات للإكمال", other: "{n} مسودة للإكمال" }),
    detail: t("Complétez en français et en arabe, puis soumettez à Matricia.", "أكملوا بالفرنسية والعربية ثم قدّموا إلى Matricia."),
    action: submitDrafts,
  });
  if (overdueFollowups > 0) priorities.push({
    key: "followups",
    tone: "action",
    title: plural(overdueFollowups, locale, { one: "{n} relance en retard", other: "{n} relances en retard" }, { one: "متابعة واحدة متأخرة", two: "متابعتان متأخرتان", few: "{n} متابعات متأخرة", other: "{n} متابعة متأخرة" }),
    detail: t("Vos contacts attendent un suivi.", "جهات اتصالكم تنتظر المتابعة."),
    action: followupsAction,
  });
  if (staleInvites.length > 0) priorities.push({
    key: "invitations",
    tone: "info",
    title: plural(staleInvites.length, locale, { one: "{n} invitation sans réponse depuis plus de 7 jours", other: "{n} invitations sans réponse depuis plus de 7 jours" }, { one: "دعوة واحدة دون رد منذ أكثر من 7 أيام", two: "دعوتان دون رد منذ أكثر من 7 أيام", few: "{n} دعوات دون رد منذ أكثر من 7 أيام", other: "{n} دعوة دون رد منذ أكثر من 7 أيام" }),
    detail: t("Une relance augmente nettement le taux d'inscription.", "المتابعة ترفع نسبة التسجيل بوضوح."),
    action: followupsAction,
  });
  const RANK: Record<DashboardTone, number> = { critical: 0, action: 1, info: 2, done: 3 };
  priorities.sort((a, b) => RANK[a.tone] - RANK[b.tone]);
  if (priorities.length === 0) priorities.push({
    key: "upToDate",
    tone: "done",
    title: t("Tout est à jour", "كل شيء محدَّث"),
    detail: t("Développez votre réseau : invitez un nouveau professionnel.", "طوِّروا شبكتكم: ادعوا مهنياً جديداً."),
    action: inviteProvider,
  });

  // ---------- Key metrics ----------
  const metrics: DashboardMetric[] = [
    {
      key: "library",
      label: t("Questionnaires publiés", "الاستبيانات المنشورة"),
      value: `${publishedQuestionnaires} / ${questionnaires.length}`,
      // « Actif » only for what clients can use: a service counts once it is published, like the questionnaires beside it.
      hint: plural(services.filter((item) => PUBLISHED.has(item.status)).length, locale, { one: "{n} service publié", other: "{n} services publiés" }, { one: "خدمة منشورة واحدة", two: "خدمتان منشورتان", few: "{n} خدمات منشورة", other: "{n} خدمة منشورة" }),
      href: `${base}/questionnaires${query}`,
      tone: questionnaires.length === 0 ? "action" : "info",
    },
    {
      key: "toProcess",
      label: t("Contenus à traiter", "محتويات للمعالجة"),
      value: String(library.counts.drafts + library.counts.returns),
      hint: t(`${library.counts.inReview} en validation`, `${library.counts.inReview} قيد المصادقة`),
      href: `${base}/validations${query}`,
      tone: library.counts.returns > 0 ? "action" : "info",
    },
    {
      key: "network",
      label: t("Réseau", "الشبكة"),
      value: network ? String(network.registered) : "—",
      hint: network ? plural(network.pendingInvitations, locale, { one: "{n} invitation en attente", other: "{n} invitations en attente" }, { one: "دعوة واحدة معلّقة", two: "دعوتان معلّقتان", few: "{n} دعوات معلّقة", other: "{n} دعوة معلّقة" }) : t("Données indisponibles", "بيانات غير متاحة"),
      href: `${base}/fournisseurs${query}`,
      tone: "info",
    },
    {
      key: "score",
      label: t("Score de contrôle", "مؤشر المراقبة"),
      value: score ? score.globalPercent : "—",
      hint: score ? score.health : t("Pas encore de mesure", "لا قياس بعد"),
      href: `${base}/performance${query}`,
      tone: score ? score.healthTone : "info",
    },
  ];

  // ---------- Recent activity ----------
  const recent = prospects
    .flatMap((prospect) => [
      ...prospect.activities.map((activity) => ({ id: `a:${activity.id}`, title: prospect.displayName, detail: activity.summary, at: activity.occurredAt })),
      ...prospect.pipelineEvents.map((event) => ({ id: `e:${event.id}`, title: prospect.displayName, detail: stageLabel(event.to, locale), at: event.occurredAt })),
    ])
    .sort((a, b) => b.at.localeCompare(a.at))
    // Same event on the same file the same day is one line « × 3 », not three identical rows.
    .reduce<Array<{ id: string; title: string; detail: string; at: string; count: number }>>((rows, item) => {
      const same = rows.find((row) => row.title === item.title && row.detail === item.detail && row.at.slice(0, 10) === item.at.slice(0, 10));
      if (same) same.count += 1;
      else rows.push({ ...item, count: 1 });
      return rows;
    }, [])
    .slice(0, 5);

  return {
    activation,
    priorities: priorities.slice(0, 5),
    metrics,
    library: {
      href: `${base}/bibliotheque${query}`,
      services: services.length,
      questionnaires: questionnaires.length,
      publishedQuestionnaires,
      rules: rules.length,
      questions: library.questions.length,
      versions: { ...library.counts },
      missing,
      actions: [createService, createQuestionnaire, createRule],
    },
    score,
    network,
    operations,
    finance,
    recent,
    unavailable,
  };
}

const STAGES: Record<string, [string, string]> = {
  SENT: ["Invitation envoyée", "أُرسلت الدعوة"],
  OPENED: ["Invitation ouverte", "فُتحت الدعوة"],
  REGISTERED: ["Inscription", "تسجيل"],
  PROFILE_STARTED: ["Profil commencé", "بدء الملف"],
  VERIFIED: ["Profil vérifié", "ملف موثَّق"],
  DIAGNOSTIC_STARTED: ["Diagnostic commencé", "بدء التشخيص"],
  OPPORTUNITY_CREATED: ["Opportunité créée", "إنشاء فرصة"],
  RFQ_STARTED: ["Devis demandé", "طلب عرض سعر"],
  CONTRACT_SIGNED: ["Contrat signé", "توقيع العقد"],
};

function stageLabel(stage: string, locale: Locale): string {
  const label = STAGES[stage];
  return label ? label[locale === "ar" ? 1 : 0] : stage;
}
