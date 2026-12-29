import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatReviewBusinessDays } from "@/modules/shared/lib/provider-review-sla";
import { formatMinor } from "@/modules/provider/data/billing/model";
import type { ProviderSectionKey } from "@/modules/provider/ui/provider-nav";
import type { ProviderQualificationProgress } from "../qualification/progress";
import type { MatriciaBalance } from "../billing/matricia-balance";

/** Facts read from the provider snapshot; null means the source could not be read. */
export type ProviderObjectiveFacts = {
  profileStatus: string | null;
  qualification: ProviderQualificationProgress | null;
  consultationsDue: number | null;
  quotesInProgress: number | null;
  activeMissions: number | null;
  deliverablesDue: number | null;
  invoicesOutstanding: number | null;
  matriciaBalance: MatriciaBalance | null;
  documentsExpired: number | null;
  documentsExpiringSoon: number | null;
  /** Declared intervention regions; 0 blocks every request. */
  regionCount?: number | null;
  /** Global availability used by matching (AVAILABLE, LIMITED, FULL, PAUSED). */
  capacityStatus?: string | null;
  /** Still to collect from clients (contract price minus declared receipts); null when unreadable. */
  clientReceivables?: { totals: Array<{ currency: string; amountMinor: string }>; billableNow: number } | null;
  /** Délai annoncé pour la revue du dossier, en jours ouvrés ; null ou absent : aucun délai n'est annoncé. */
  reviewSlaBusinessDays?: number | null;
};

export type ProviderObjectiveStatus = {
  /** One factual sentence: where the provider stands on this page's objective. */
  status: string;
  tone: "ok" | "todo" | "urgent";
  action: { label: string; href: string } | null;
};

export type ProviderRestriction = { code: string; title: string; why: string; action: { label: string; href: string } };

const RESTRICTIONS = new Set(["FINANCIAL_RESTRICTED", "QUALITY_RESTRICTED", "COMPLIANCE_RESTRICTED", "SUSPENDED", "TERMINATED"]);

/** The one-sentence purpose of each menu entry; fixed product copy. */
export function providerSectionObjective(section: ProviderSectionKey, locale: Locale): string {
  const fr: Record<ProviderSectionKey, string> = {
    home: "Savoir quoi faire aujourd’hui pour recevoir, livrer et être payé.",
    opportunities: "Répondre aux demandes des clients pour gagner des missions.",
    missions: "Réaliser le travail, déposer les preuves et faire valider chaque étape par le client.",
    billing: "Être payé par vos clients et régler ce que vous devez à Matricia.",
    messages: "Échanger avec vos clients sur leurs demandes et vos missions.",
    company: "Faire accepter votre entreprise par Matricia, puis rester en règle.",
    growth: "Faire connaître votre entreprise et inviter vos clients à travailler avec vous sur Matricia.",
  };
  const ar: Record<ProviderSectionKey, string> = {
    home: "معرفة ما يجب فعله اليوم لاستقبال الطلبات والإنجاز وتحصيل المستحقات.",
    opportunities: "الرد على طلبات العملاء للفوز بالمهام.",
    missions: "إنجاز العمل وإيداع الإثباتات والحصول على مصادقة العميل على كل مرحلة.",
    billing: "تحصيل مستحقاتكم من العملاء وأداء ما عليكم لماتريسيا.",
    messages: "التواصل مع عملائكم حول طلباتهم ومهامكم.",
    company: "قبول مؤسستكم من طرف ماتريسيا ثم البقاء في وضعية سليمة.",
    growth: "التعريف بمؤسستكم ودعوة عملائكم للعمل معكم عبر ماتريسيا.",
  };
  return (locale === "ar" ? ar : fr)[section];
}

const n = (value: number | null) => value ?? 0;
const plural = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`;

/** A blocking account restriction, explained with its consequence and the way out (Gold Master §20.7). */
export function providerRestriction(facts: ProviderObjectiveFacts, locale: Locale, query: string): ProviderRestriction | null {
  const code = facts.profileStatus ?? "";
  if (!RESTRICTIONS.has(code)) return null;
  const ar = locale === "ar";
  const base = `/${locale}/sous-traitant`;
  const keep = ar ? "تبقى مهامكم الجارية وفواتيركم ونزاعاتكم متاحة." : "Vos missions en cours, factures et litiges restent accessibles.";
  if (code === "FINANCIAL_RESTRICTED") return {
    code,
    title: ar ? "حسابكم مقيد بسبب مستحقات غير مؤداة لماتريسيا" : "Compte restreint : facture Matricia impayée",
    why: ar ? `لن تصلكم طلبات جديدة إلى غاية الأداء. ${keep}` : `Vous ne recevez plus de nouvelles demandes jusqu’au paiement. ${keep}`,
    action: { label: ar ? "أداء ما علي" : "Régulariser mon paiement", href: `${base}/facturation/factures-matricia${query}` },
  };
  if (code === "COMPLIANCE_RESTRICTED") return {
    code,
    title: ar ? "حسابكم مقيد: وثائق غير مطابقة" : "Compte restreint : documents non conformes",
    why: ar ? `جددوا الوثائق المطلوبة لاستئناف استقبال الطلبات. ${keep}` : `Renouvelez les documents demandés pour recevoir à nouveau des demandes. ${keep}`,
    action: { label: ar ? "عرض وثائقي" : "Voir mes documents", href: `${base}/documents${query}` },
  };
  if (code === "QUALITY_RESTRICTED") return {
    code,
    title: ar ? "حسابكم مقيد بسبب الجودة" : "Compte restreint pour qualité",
    why: ar ? `قررت ماتريسيا تقييد الطلبات الجديدة بعد نزاع أو تقييم. ${keep}` : `Matricia limite les nouvelles demandes après un litige ou une évaluation. ${keep}`,
    action: { label: ar ? "عرض النزاعات" : "Voir mes litiges", href: `${base}/litiges${query}` },
  };
  return {
    code,
    title: ar ? "حسابكم موقوف" : "Compte suspendu",
    why: ar ? `تواصلوا مع ماتريسيا لمعرفة السبب. ${keep}` : `Contactez Matricia pour connaître la raison. ${keep}`,
    action: { label: ar ? "مراسلة ماتريسيا" : "Écrire à Matricia", href: `/${locale}/contact` },
  };
}

/** Where the provider stands on the page objective, with the single next action (data layer, no UI logic). */
/** Messages page: the inbox total comes from the page itself (no unread counter exists). */
export function providerMessagesStatus(total: number | null, locale: Locale, query: string): ProviderObjectiveStatus | null {
  if (total === null) return null;
  const ar = locale === "ar";
  if (total === 0) return {
    status: ar ? "لا توجد محادثة بعد. تبدأ المحادثة من طلب أو مهمة." : "Aucune conversation. Une conversation s’ouvre depuis une demande ou une mission.",
    tone: "ok",
    action: { label: ar ? "عرض الطلبات" : "Voir les demandes", href: `/${locale}/sous-traitant/consultations${query}` },
  };
  return { status: ar ? `${total} محادثة` : plural(total, "conversation", "conversations"), tone: "ok", action: null };
}

export function providerObjectiveStatus(section: ProviderSectionKey, facts: ProviderObjectiveFacts, locale: Locale, query: string): ProviderObjectiveStatus | null {
  const ar = locale === "ar";
  const base = `/${locale}/sous-traitant`;
  const q = facts.qualification;
  const qualified = q?.folderState === "qualified";
  const remaining = q ? q.total - q.completed : null;

  if (section === "home" || section === "company") {
    if (!q) return null;
    if (q.folderState === "restricted") return null;
    if (remaining && remaining > 0) return {
      status: ar ? `ملفكم مكتمل بنسبة ${q.percent}٪ — بقيت ${remaining} خطوات` : `Dossier complété à ${q.percent} % — ${plural(remaining, "étape restante", "étapes restantes")}`,
      tone: "todo",
      action: q.nextStep ? { label: ar ? "الخطوة التالية" : "Faire l’étape suivante", href: stepHref(q.nextStep, base, query) } : null,
    };
    if (!qualified) return {
      status: ar
        ? `ملفكم كامل وقيد المراجعة من طرف ماتريسيا.${facts.reviewSlaBusinessDays ? ` الأجل المعلن: ${formatReviewBusinessDays(facts.reviewSlaBusinessDays, "ar")}.` : ""}`
        : `Dossier complet, en cours d’examen par Matricia.${facts.reviewSlaBusinessDays ? ` Délai annoncé : ${formatReviewBusinessDays(facts.reviewSlaBusinessDays, "fr")}.` : ""}`,
      tone: "ok", action: null,
    };
    if (section === "company") {
      const expiring = n(facts.documentsExpired) + n(facts.documentsExpiringSoon);
      return expiring > 0
        ? { status: ar ? `${expiring} وثيقة منتهية أو قريبة الانتهاء` : `${plural(expiring, "document expiré ou bientôt expiré", "documents expirés ou bientôt expirés")}`, tone: "urgent", action: { label: ar ? "تجديد" : "Renouveler", href: `${base}/documents${query}` } }
        : { status: ar ? "مؤسستكم مقبولة ووثائقكم سارية." : "Entreprise acceptée, documents à jour.", tone: "ok", action: null };
    }
    const due = n(facts.consultationsDue), deliver = n(facts.deliverablesDue);
    if (facts.matriciaBalance?.overdue) return { status: ar ? "فاتورة ماتريسيا متأخرة." : "Une facture Matricia est en retard.", tone: "urgent", action: { label: ar ? "الأداء" : "Payer", href: `${base}/facturation/factures-matricia${query}` } };
    if (deliver > 0) return { status: ar ? `${deliver} تسليم منتظر` : plural(deliver, "livrable à remettre", "livrables à remettre"), tone: "urgent", action: { label: ar ? "فتح المهام" : "Ouvrir mes missions", href: `${base}/missions${query}` } };
    if (due > 0) return { status: ar ? `${due} طلب ينتظر ردكم` : plural(due, "demande attend votre réponse", "demandes attendent votre réponse"), tone: "todo", action: { label: ar ? "الرد" : "Répondre", href: `${base}/consultations${query}` } };
    return { status: ar ? "لا شيء عاجل اليوم." : "Rien d’urgent aujourd’hui.", tone: "ok", action: null };
  }

  if (section === "opportunities") {
    if (q && !qualified) return {
      status: ar ? "ستصلكم الطلبات بعد قبول ملفكم." : "Vous recevrez des demandes une fois votre dossier accepté.",
      tone: "todo",
      action: q.nextStep ? { label: ar ? "إكمال ملفي" : "Compléter mon dossier", href: stepHref(q.nextStep, base, query) } : null,
    };
    if (facts.consultationsDue === null) return null;
    const due = facts.consultationsDue, quotes = n(facts.quotesInProgress);
    if (due > 0) return { status: ar ? `${due} طلب للرد · ${quotes} عرض قيد الانتظار` : `${plural(due, "demande à répondre", "demandes à répondre")} · ${plural(quotes, "devis en attente", "devis en attente")}`, tone: "todo", action: { label: ar ? "الرد على الأقدم" : "Répondre à la plus ancienne", href: `${base}/consultations${query}` } };
    // Explain why nothing arrives, from the matching exclusion rules (REGION_MISMATCH, CAPACITY_UNAVAILABLE, contract).
    if (facts.regionCount === 0) return { status: ar ? "لا طلب جديد: لم تصرحوا بأي جهة تدخل." : "Pas de nouvelle demande : aucune région d’intervention déclarée.", tone: "urgent", action: { label: ar ? "التصريح بجهاتي" : "Déclarer mes régions", href: `${base}/qualification${query}#zones` } };
    if (facts.capacityStatus === "FULL" || facts.capacityStatus === "PAUSED") return { status: ar ? "لا طلب جديد: توفركم «ممتلئ» أو «متوقف»." : "Pas de nouvelle demande : votre disponibilité est « Complet » ou « En pause ».", tone: "todo", action: { label: ar ? "تغيير توفري" : "Changer ma disponibilité", href: `/${locale}/tableau-de-bord${query}` } };
    if (q && q.partnerContract !== "signed") return { status: ar ? "لا طلب جديد: عقد الشراكة غير موقع." : "Pas de nouvelle demande : contrat partenaire non signé.", tone: "urgent", action: { label: ar ? "عرض العقد" : "Voir le contrat", href: `${base}/entreprise/contrat${query}` } };
    return { status: ar ? `لا طلب جديد · ${quotes} عرض قيد الانتظار` : `Aucune nouvelle demande · ${plural(quotes, "devis en attente", "devis en attente")}`, tone: "ok", action: null };
  }

  if (section === "missions") {
    if (facts.activeMissions === null) return null;
    if (facts.activeMissions === 0) return {
      // The empty missions card already explains how a mission starts and links to the requests.
      status: ar ? "لا مهمة جارية." : "Aucune mission en cours.",
      tone: "ok",
      action: null,
    };
    const deliver = n(facts.deliverablesDue);
    return {
      status: ar ? `${facts.activeMissions} مهمة جارية · ${deliver} تسليم منتظر` : `${plural(facts.activeMissions, "mission en cours", "missions en cours")} · ${plural(deliver, "livrable à remettre", "livrables à remettre")}`,
      tone: deliver > 0 ? "urgent" : "ok",
      action: deliver > 0 ? { label: ar ? "تسليم العمل" : "Remettre le livrable", href: `${base}/missions${query}` } : null,
    };
  }

  if (section === "billing") {
    const balance = facts.matriciaBalance;
    const owed = balance && balance.due.length > 0 ? balance.due.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" + ") : null;
    // invoicesOutstanding counts unpaid Matricia invoices, never client invoices: clients are read from receivables.
    const receivables = facts.clientReceivables ?? null;
    const toCollect = receivables && receivables.totals.length > 0 ? receivables.totals.map((item) => formatMinor(item.amountMinor, item.currency, locale)).join(" + ") : null;
    const billable = receivables?.billableNow ?? 0;
    const parts: string[] = [];
    if (receivables) parts.push(toCollect ? (ar ? `للتحصيل من العملاء: ${toCollect}` : `À encaisser de vos clients : ${toCollect}`) : (ar ? "لا شيء للتحصيل" : "Rien à encaisser"));
    parts.push(owed ? (ar ? `عليكم لماتريسيا ${owed}${balance?.nextDueOn ? ` قبل ${formatDateCasablanca(balance.nextDueOn, locale)}` : ""}` : `Dû à Matricia : ${owed}${balance?.nextDueOn ? ` avant le ${formatDateCasablanca(balance.nextDueOn, locale)}` : ""}`) : (ar ? "لا شيء مستحق لماتريسيا" : "Rien à payer à Matricia"));
    if (balance === null && receivables === null) return null;
    if (balance?.overdue) return { status: parts.join(" · "), tone: "urgent", action: { label: ar ? "أداء ماتريسيا" : "Payer Matricia", href: `${base}/facturation/factures-matricia${query}` } };
    if (owed) return { status: parts.join(" · "), tone: "todo", action: { label: ar ? "عرض ما علي" : "Voir ce que je dois", href: `${base}/facturation/factures-matricia${query}` } };
    if (billable > 0) return { status: parts.join(" · "), tone: "todo", action: { label: ar ? "التصريح بتحصيل" : "Déclarer un encaissement", href: `${base}/facturation${query}#provider-client-receipt` } };
    return { status: parts.join(" · "), tone: "ok", action: null };
  }

  return null;
}

function stepHref(step: string, base: string, query: string): string {
  const path: Record<string, string> = { company: "identite", services: "services", documents: "documents", questionnaire: "qualification", capacity: "services", contract: "entreprise/contrat" };
  return `${base}/${path[step] ?? "qualification"}${query}`;
}
