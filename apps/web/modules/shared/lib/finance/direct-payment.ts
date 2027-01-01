import { formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Paiement direct client → sous-traitant : Matricia ne détient jamais le capital, elle ne fait que tracer la déclaration. */
export type DirectPaymentState = { status: "idle" } | { status: "success"; code: string } | { status: "error"; code: string };
export const directPaymentIdle: DirectPaymentState = { status: "idle" };

export const paymentMethods = ["BANK_TRANSFER", "CARD", "CHECK", "CASH", "OTHER"] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

/** Exact decimal text ("12500,50") to minor units, without any floating point. */
export function decimalToMinor(value: string): string | null {
  const match = /^(\d{1,12})(?:[.,](\d{1,2}))?$/u.exec(value.trim());
  if (!match) return null;
  const minor = BigInt(match[1]!) * 100n + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  return minor > 0n ? minor.toString() : null;
}

/** Minor units to plain decimal text ("1200000" → "12000.00"), exact. */
export function minorToDecimal(minor: string): string {
  const digits = minor.replace(/\D/gu, "").padStart(3, "0");
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

export function formatMinor(minor: string, currency: string, locale: Locale): string {
  return formatMinorAmount(minor, currency, locale);
}

export type DirectPaymentRow = {
  id: string;
  missionId: string;
  clientName: string;
  providerName: string;
  contractualMinor: string;
  paidMinor: string;
  currency: string;
  paidAt: string;
  method: string;
  reference: string;
  decision: "DECLARED" | "CONFIRMED" | "DISPUTED";
  decisionReason: string | null;
  recordedByCurrentUser: boolean;
};

export type CommissionReceivable = {
  allocationId: string;
  clientName: string;
  providerName: string;
  paymentReference: string;
  commissionMinor: string;
  receivedMinor: string;
  outstandingMinor: string;
  currency: string;
  paidAt: string;
};

const fr = {
  declareTitle: "Déclarer un paiement au sous-traitant",
  declareIntro: "Vous payez le sous-traitant directement : Matricia ne détient jamais cet argent. Votre déclaration doit être confirmée par le sous-traitant avant que la commission soit répartie.",
  amount: "Montant payé (TTC, en dirhams)",
  paidAt: "Date du paiement",
  method: "Mode de paiement",
  reference: "Référence du paiement (virement, chèque…)",
  declare: "Déclarer le paiement",
  history: "Paiements déclarés pour cette mission",
  none: "Aucun paiement déclaré pour le moment.",
  paid: "payé le",
  methods: { BANK_TRANSFER: "Virement", CARD: "Carte", CHECK: "Chèque", CASH: "Espèces", OTHER: "Autre" } as Record<string, string>,
  status: { DECLARED: "En attente de confirmation du sous-traitant", CONFIRMED: "Confirmé par le sous-traitant", DISPUTED: "Contesté par le sous-traitant" } as Record<string, string>,
  decideTitle: "Paiements déclarés par vos clients",
  decideIntro: "Confirmez la réception de l’argent ou contestez le montant. La décision est définitive et sert de base à la répartition de la commission.",
  decisionReason: "Motif (10 caractères minimum)",
  confirm: "Confirmer la réception",
  dispute: "Contester",
  decideNone: "Aucun paiement à confirmer.",
  allocateTitle: "Paiements confirmés à répartir",
  allocateIntro: "Chaque paiement confirmé par le sous-traitant donne lieu à une répartition unique de la commission, selon la règle active à la date du paiement.",
  priceExTax: "Prix HT de la mission (en dirhams)",
  fees: "Frais à retirer, une ligne par frais : CATÉGORIE;montant;référence (laisser vide s’il n’y en a pas)",
  allocate: "Répartir la commission",
  allocateNone: "Aucun paiement confirmé en attente de répartition.",
  allocateIt: "Mission IT : la commission nette revient à la franchise IT et à Jalil-NEOXA selon la règle active, après la prime d’apport éventuelle. Rien pour Mme Asma ni pour un autre franchisé.",
  allocateItMissing: "Mission IT : aucune franchise IT n’est en activité. La répartition sera possible dès qu’une franchise IT sera activée.",
  client: "Client",
  provider: "Sous-traitant",
  receiptTitle: "Commissions à encaisser",
  receiptIntro: "Enregistrez ce que Matricia a réellement reçu du sous-traitant, sans la TVA. Chaque encaissement est définitif.",
  receiptNone: "Aucune commission en attente d’encaissement.",
  receiptLoadFailed: "Les commissions à encaisser ne peuvent pas être affichées pour le moment. Réessayez.",
  commissionDue: "Commission due (HT)",
  commissionReceived: "Déjà encaissé",
  commissionOutstanding: "Reste à encaisser",
  clientPaymentReference: "Référence du paiement du client",
  receiptAmount: "Montant HT reçu (en dirhams)",
  receivedOn: "Date d’encaissement",
  recordReceipt: "Enregistrer l’encaissement",
  results: {
    MISSION_COMMISSION_PRICE_ABOVE_CONTRACT: "Le prix dépasse la part hors taxe du montant payé d’après le devis signé. Saisissez le montant sans la TVA.",
    MISSION_COMMISSION_RECEIPT_RECORDED: "Encaissement enregistré.",
    INVALID_MISSION_COMMISSION_RECEIPT: "Encaissement refusé : vérifiez le montant et la date (ni avant le paiement du client, ni dans le futur).",
    MISSION_COMMISSION_RECEIPT_ABOVE_DUE: "Le montant dépasse ce qui reste à encaisser.",
    MISSION_COMMISSION_RECEIPT_DUPLICATE: "Cette référence est déjà enregistrée pour cette commission.",
    MISSION_COMMISSION_RECEIPT_DENIED: "Action réservée à la finance, avec authentification renforcée.",
    DIRECT_PAYMENT_RECORDED: "Paiement déclaré. Le sous-traitant doit maintenant le confirmer.",
    DIRECT_PAYMENT_CONFIRMED: "Réception confirmée.",
    DIRECT_PAYMENT_DISPUTED: "Paiement contesté.",
    MISSION_COMMISSION_ALLOCATED: "Commission répartie.",
    VALIDATION: "Formulaire incomplet ou invalide.",
    INVALID_DIRECT_PAYMENT_DECISION: "Motif trop court (10 caractères minimum).",
    DIRECT_PAYMENT_NOT_DECIDABLE: "Ce paiement ne peut pas être décidé par vous : il doit avoir été déclaré par le client.",
    DIRECT_PAYMENT_ALREADY_DECIDED: "Ce paiement a déjà été décidé.",
    DIRECT_PAYMENT_DECISION_DENIED: "Action réservée au propriétaire ou à la comptabilité du sous-traitant.",
    INVALID_MISSION_COMMISSION_ALLOCATION: "Répartition impossible : paiement non confirmé ou prix supérieur au montant payé.",
    INVALID_MISSION_COMMISSION_FRANCHISE: "Répartition refusée : la franchise liée ne correspond pas à cette mission. Une mission IT n’accepte que la franchise IT.",
    MISSION_COMMISSION_ALREADY_ALLOCATED: "La commission de ce paiement est déjà répartie.",
    MISSION_COMMISSION_NO_RULE_AT_PAYMENT: "Aucune règle de commission n’était active à la date du paiement.",
    MISSION_COMMISSION_ALLOCATION_DENIED: "Action réservée à la finance, avec authentification renforcée.",
    INVALID_MISSION_COMMISSION_FEE: "Frais invalides : catégorie non prévue par la règle active, montant ou référence manquant.",
    ERROR: "L’opération n’a pas abouti. Vérifiez les champs puis réessayez.",
  } as Record<string, string>,
};

const ar: typeof fr = {
  declareTitle: "التصريح بدفعة للمقاول من الباطن",
  declareIntro: "تدفعون للمقاول من الباطن مباشرة: ماتريسيا لا تحتفظ بهذا المال أبداً. يجب أن يؤكد المقاول تصريحكم قبل توزيع العمولة.",
  amount: "المبلغ المدفوع (شاملاً الضريبة، بالدرهم)",
  paidAt: "تاريخ الدفع",
  method: "طريقة الدفع",
  reference: "مرجع الدفع (تحويل، شيك…)",
  declare: "التصريح بالدفعة",
  history: "الدفعات المصرح بها لهذه المهمة",
  none: "لا توجد دفعة مصرح بها حالياً.",
  paid: "دُفعت في",
  methods: { BANK_TRANSFER: "تحويل بنكي", CARD: "بطاقة", CHECK: "شيك", CASH: "نقداً", OTHER: "أخرى" },
  status: { DECLARED: "في انتظار تأكيد المقاول من الباطن", CONFIRMED: "أكدها المقاول من الباطن", DISPUTED: "اعترض عليها المقاول من الباطن" },
  decideTitle: "الدفعات التي صرح بها عملاؤكم",
  decideIntro: "أكدوا استلام المبلغ أو اعترضوا عليه. القرار نهائي ويُبنى عليه توزيع العمولة.",
  decisionReason: "السبب (10 أحرف على الأقل)",
  confirm: "تأكيد الاستلام",
  dispute: "اعتراض",
  decideNone: "لا توجد دفعة للتأكيد.",
  allocateTitle: "دفعات مؤكدة في انتظار التوزيع",
  allocateIntro: "كل دفعة يؤكدها المقاول من الباطن تُوزَّع عمولتها مرة واحدة وفق القاعدة السارية يوم الدفع.",
  priceExTax: "سعر المهمة دون ضريبة (بالدرهم)",
  fees: "الرسوم المقتطعة، سطر لكل رسم: الفئة;المبلغ;المرجع (اتركوه فارغاً إن لم توجد)",
  allocate: "توزيع العمولة",
  allocateNone: "لا توجد دفعة مؤكدة في انتظار التوزيع.",
  allocateIt: "مهمة تكنولوجيا المعلومات: يعود صافي العمولة إلى امتياز تكنولوجيا المعلومات وإلى جليل-NEOXA حسب القاعدة السارية، بعد مكافأة الجلب إن وُجدت. لا شيء للسيدة أسماء ولا لصاحب امتياز آخر.",
  allocateItMissing: "مهمة تكنولوجيا المعلومات: لا يوجد امتياز تكنولوجيا معلومات نشط. يصبح التوزيع ممكناً عند تفعيل أحدها.",
  client: "العميل",
  provider: "المقاول من الباطن",
  receiptTitle: "عمولات في انتظار التحصيل",
  receiptIntro: "سجلوا ما توصلت به ماتريسيا فعلاً من المقاول من الباطن، دون ضريبة. كل تحصيل نهائي.",
  receiptNone: "لا توجد عمولة في انتظار التحصيل.",
  receiptLoadFailed: "تعذر عرض العمولات في انتظار التحصيل حالياً. أعيدوا المحاولة.",
  commissionDue: "العمولة المستحقة (دون ضريبة)",
  commissionReceived: "المحصَّل",
  commissionOutstanding: "الباقي للتحصيل",
  clientPaymentReference: "مرجع دفعة العميل",
  receiptAmount: "المبلغ المستلم دون ضريبة (بالدرهم)",
  receivedOn: "تاريخ التحصيل",
  recordReceipt: "تسجيل التحصيل",
  results: {
    MISSION_COMMISSION_PRICE_ABOVE_CONTRACT: "السعر يفوق المبلغ دون ضريبة من الدفعة حسب عرض السعر الموقع. أدخلوا المبلغ دون الضريبة.",
    MISSION_COMMISSION_RECEIPT_RECORDED: "تم تسجيل التحصيل.",
    INVALID_MISSION_COMMISSION_RECEIPT: "رُفض التحصيل: تحققوا من المبلغ والتاريخ (ليس قبل دفع العميل ولا في المستقبل).",
    MISSION_COMMISSION_RECEIPT_ABOVE_DUE: "المبلغ يفوق الباقي للتحصيل.",
    MISSION_COMMISSION_RECEIPT_DUPLICATE: "هذا المرجع مسجل من قبل لهذه العمولة.",
    MISSION_COMMISSION_RECEIPT_DENIED: "الإجراء مخصص للمالية مع مصادقة معززة.",
    DIRECT_PAYMENT_RECORDED: "تم التصريح بالدفعة. على المقاول من الباطن تأكيدها الآن.",
    DIRECT_PAYMENT_CONFIRMED: "تم تأكيد الاستلام.",
    DIRECT_PAYMENT_DISPUTED: "تم الاعتراض على الدفعة.",
    MISSION_COMMISSION_ALLOCATED: "تم توزيع العمولة.",
    VALIDATION: "النموذج غير مكتمل أو غير صالح.",
    INVALID_DIRECT_PAYMENT_DECISION: "السبب قصير جداً (10 أحرف على الأقل).",
    DIRECT_PAYMENT_NOT_DECIDABLE: "لا يمكنكم اتخاذ قرار بشأن هذه الدفعة: يجب أن يصرح بها العميل.",
    DIRECT_PAYMENT_ALREADY_DECIDED: "سبق اتخاذ قرار بشأن هذه الدفعة.",
    DIRECT_PAYMENT_DECISION_DENIED: "الإجراء مخصص لمالك المقاول من الباطن أو محاسبته.",
    INVALID_MISSION_COMMISSION_ALLOCATION: "التوزيع غير ممكن: دفعة غير مؤكدة أو سعر يفوق المبلغ المدفوع.",
    INVALID_MISSION_COMMISSION_FRANCHISE: "رُفض التوزيع: الامتياز المرتبط لا يطابق هذه المهمة. مهمة تكنولوجيا المعلومات لا تقبل إلا امتياز تكنولوجيا المعلومات.",
    MISSION_COMMISSION_ALREADY_ALLOCATED: "سبق توزيع عمولة هذه الدفعة.",
    MISSION_COMMISSION_NO_RULE_AT_PAYMENT: "لم تكن هناك قاعدة عمولة سارية يوم الدفع.",
    MISSION_COMMISSION_ALLOCATION_DENIED: "الإجراء مخصص للمالية مع مصادقة معززة.",
    INVALID_MISSION_COMMISSION_FEE: "رسوم غير صالحة: فئة غير واردة في القاعدة السارية أو مبلغ أو مرجع ناقص.",
    ERROR: "لم تنجح العملية. تحققوا من الحقول ثم أعيدوا المحاولة.",
  },
};

export const directPaymentCopy = (locale: Locale) => (locale === "ar" ? ar : fr);

/** PostgREST error text carries the SQL exception name: keep only a known code, never raw database text. */
export function errorCode(message: string | undefined, known: Record<string, string>): string {
  const code = /[A-Z][A-Z_]{5,}/u.exec(message ?? "")?.[0];
  return code && code in known ? code : "ERROR";
}
