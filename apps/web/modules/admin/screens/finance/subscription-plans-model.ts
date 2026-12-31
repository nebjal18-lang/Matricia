import type { Locale } from "@/modules/shared/lib/i18n/locale";

export const subscriptionPlanCodes = ["PREMIUM", "GOLD", "PLATINUM"] as const;
export type SubscriptionPlanCode = typeof subscriptionPlanCodes[number];

/**
 * Fictitious example offers proposed until the business sets its real prices.
 * Amounts are exact minor units (centimes), never floating-point numbers.
 */
export const subscriptionPlanSamples: Record<SubscriptionPlanCode, { monthlyPriceMinor: string; annualPriceMinor: string; monthlyCreditGrant: string; coreAllocationBasisPoints: number }> = {
  PREMIUM: { monthlyPriceMinor: "29900", annualPriceMinor: "299000", monthlyCreditGrant: "20", coreAllocationBasisPoints: 8000 },
  GOLD: { monthlyPriceMinor: "59900", annualPriceMinor: "599000", monthlyCreditGrant: "45", coreAllocationBasisPoints: 8000 },
  PLATINUM: { monthlyPriceMinor: "119900", annualPriceMinor: "1199000", monthlyCreditGrant: "100", coreAllocationBasisPoints: 8000 },
};

export function planLabel(code: SubscriptionPlanCode, locale: Locale) {
  if (locale === "ar") return code === "PREMIUM" ? "بريميوم" : code === "GOLD" ? "ذهبي" : "بلاتينيوم";
  return code === "PREMIUM" ? "Premium" : code === "GOLD" ? "Gold" : "Platinum";
}

/** 8000 → "80 %" without floating-point arithmetic. */
export function basisPointsLabel(basisPoints: number) {
  const whole = Math.trunc(basisPoints / 100), rest = basisPoints % 100;
  const value = rest ? `${whole},${String(rest).padStart(2, "0")}` : String(whole);
  return `${value} %`;
}

export function subscriptionPlanCopy(locale: Locale) {
  const fr = locale === "fr";
  return {
    title: fr ? "Offres d’abonnement" : "عروض الاشتراك",
    lead: fr ? "Fixez les prix Premium, Gold et Platinum. Chaque changement est proposé puis approuvé par un second administrateur ; la version publiée devient immuable." : "حددوا أسعار بريميوم وذهبي وبلاتينيوم. يُقترح كل تغيير ثم يعتمده مسؤول ثانٍ، وتصبح النسخة المنشورة غير قابلة للتعديل.",
    current: fr ? "Offres publiées" : "العروض المنشورة",
    none: fr ? "Aucune offre n’est encore publiée : la page publique des abonnements reste vide. Proposez les offres d’exemple ci-dessous puis faites-les approuver." : "لا يوجد أي عرض منشور بعد، وتبقى صفحة الاشتراكات العامة فارغة. اقترحوا العروض النموذجية أدناه ثم اطلبوا اعتمادها.",
    sampleNotice: fr ? "Les valeurs pré-remplies sont des exemples fictifs. Remplacez-les par vos vrais prix avant de les proposer." : "القيم المعبأة مسبقاً أمثلة غير حقيقية. استبدلوها بأسعاركم الحقيقية قبل اقتراحها.",
    plan: fr ? "Offre" : "العرض",
    monthly: fr ? "Prix mensuel" : "السعر الشهري",
    annual: fr ? "Prix annuel" : "السعر السنوي",
    credits: fr ? "Crédits par mois" : "الأرصدة شهرياً",
    core: fr ? "Part de la plateforme" : "حصة المنصة",
    coreHint: fr ? "En pourcentage du prix. Le reste alimente le pot des avantages offerts aux abonnés." : "كنسبة من السعر. ويغذي الباقي صندوق المزايا المقدمة للمشتركين.",
    version: fr ? "Version" : "النسخة",
    since: fr ? "Depuis le" : "منذ",
    validFrom: fr ? "Date d’effet" : "تاريخ السريان",
    validFromHint: fr ? "La publication se fait au plus tôt à cette date, jamais de manière rétroactive." : "يتم النشر في هذا التاريخ على أقرب تقدير، ولا يكون بأثر رجعي.",
    currency: fr ? "Monnaie" : "العملة",
    amountHint: fr ? "Montant en dirhams, ex. 299 ou 299,50 (sans séparateur de milliers)." : "المبلغ بالدرهم، مثل 299 أو 299,50 (دون فاصل الآلاف).",
    reason: fr ? "Motif du changement" : "سبب التغيير",
    reasonHint: fr ? "10 caractères minimum, conservé dans le journal d’audit." : "10 أحرف على الأقل، ويُحفظ في سجل التدقيق.",
    figures: fr ? "Chiffres clés des offres" : "الأرقام الأساسية للعروض",
    offersOnSale: fr ? "Offres en vente" : "عروض معروضة للبيع",
    subscribers: fr ? "Entreprises abonnées" : "مؤسسات مشتركة",
    subscribersNote: fr ? "Essais en cours compris" : "بما فيها الفترات التجريبية الجارية",
    subscriberCount: (count: number) => fr ? `${count} abonné${count > 1 ? "s" : ""}` : `${count} مشترك`,
    waitingCount: fr ? "Prix à approuver" : "أسعار تنتظر الاعتماد",
    waitingNote: fr ? "Votre décision ou celle d’un autre administrateur" : "قراركم أو قرار مسؤول آخر",
    nothingWaiting: fr ? "Rien à décider" : "لا قرار مطلوب",
    waitingTitle: fr ? "À approuver" : "في انتظار الاعتماد",
    waitingLead: fr ? "Un prix proposé n’est jamais visible des clients avant cette décision." : "لا يظهر أي سعر مقترح للعملاء قبل هذا القرار.",
    soldToday: fr ? "Prix vendu aujourd’hui" : "السعر المعروض اليوم",
    samePrice: fr ? "Identique" : "نفس السعر",
    notSold: fr ? "Pas encore en vente" : "غير معروض بعد",
    proposedOn: fr ? "Proposé le" : "اقتُرح في",
    currentLead: fr ? "Ce que voient les clients aujourd’hui sur la page des abonnements." : "ما يراه العملاء اليوم في صفحة الاشتراكات.",
    perMonth: fr ? "par mois" : "شهرياً",
    proposeLead: fr ? "Une nouvelle version, à faire approuver par un autre administrateur.." : "نسخة جديدة تحتاج إلى اعتماد مسؤول آخر.",
    historyLead: fr ? "Prix publiés ou refusés, du plus récent au plus ancien." : "أسعار منشورة أو مرفوضة، من الأحدث إلى الأقدم.",
    propose: fr ? "Proposer cette version" : "اقتراح هذه النسخة",
    proposeTitle: fr ? "Proposer un prix" : "اقتراح سعر",
    proposals: fr ? "Propositions récentes" : "الاقتراحات الأخيرة",
    noProposal: fr ? "Aucune proposition pour le moment." : "لا توجد اقتراحات حالياً.",
    draft: fr ? "À approuver" : "في انتظار الاعتماد",
    published: fr ? "Publiée" : "منشورة",
    rejected: fr ? "Refusée" : "مرفوضة",
    yours: fr ? "Vous avez proposé cette version : un autre administrateur doit la valider." : "أنتم من اقترح هذه النسخة، ويجب أن يعتمدها مسؤول آخر.",
    decisionReason: fr ? "Motif de la décision" : "سبب القرار",
    confirm: fr ? "J’ai vérifié les montants, les crédits et la date d’effet." : "تحققت من المبالغ والأرصدة وتاريخ السريان.",
    approve: fr ? "Approuver et publier" : "اعتماد ونشر",
    reject: fr ? "Refuser" : "رفض",
    saved: fr ? "Enregistré." : "تم الحفظ.",
    errors: {
      UNAUTHENTICATED: fr ? "Votre session a expiré. Reconnectez-vous." : "انتهت جلستكم. أعيدوا تسجيل الدخول.",
      FORBIDDEN: fr ? "Accès réservé aux administrateurs finance avec double authentification active." : "الوصول مخصص لمسؤولي المالية مع تفعيل المصادقة الثنائية.",
      VALIDATION: fr ? "Vérifiez les montants, la date d’effet et le motif." : "تحققوا من المبالغ وتاريخ السريان والسبب.",
      STALE: fr ? "Cette proposition a changé entre-temps. Rechargez la page." : "تغير هذا الاقتراح في الأثناء. أعيدوا تحميل الصفحة.",
      SELF_REVIEW: fr ? "Vous ne pouvez pas approuver votre propre proposition." : "لا يمكنكم اعتماد اقتراحكم الخاص.",
      IN_USE: fr ? "La version actuelle est déjà utilisée par des abonnements ou paiements : elle ne peut pas être remplacée ici." : "النسخة الحالية مستخدمة في اشتراكات أو مدفوعات ولا يمكن استبدالها هنا.",
      NOT_YET_EFFECTIVE: fr ? "La date d’effet n’est pas encore atteinte : approuvez à partir de cette date." : "لم يحن تاريخ السريان بعد، اعتمدوا ابتداءً من هذا التاريخ.",
      UNAVAILABLE: fr ? "Service momentanément indisponible. Réessayez." : "الخدمة غير متاحة مؤقتاً. أعيدوا المحاولة.",
    },
  };
}
