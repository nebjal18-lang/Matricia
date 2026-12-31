import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import { casablancaDayKey,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { AdminWorkItem } from "./model";

export type AdminWorkSummary = {
  ordered: AdminWorkItem[];
  /** Overdue or CRITICAL/HIGH — treat first. */
  priorityNow: AdminWorkItem[];
  /** Remaining ordered items after priorityNow. */
  remaining: AdminWorkItem[];
  critical: number;
  overdue: number;
  dueToday: number;
  humanReview: number;
  exceptions: number;
};

const priorityRank: Record<AdminWorkItem["priority"], number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

function dayInMorocco(value: string | Date) {
  // Bundled transitions, not host ICU: server and browser must agree (hydration).
  return casablancaDayKey(value);
}

export function isWorkOverdue(dueAt: string, currentTime: string) {
  return new Date(dueAt).getTime() < new Date(currentTime).getTime();
}

export function workItemDueTone(dueAt: string, currentTime: string, priority: AdminWorkItem["priority"]): "critical" | "high" | "ok" | "default" {
  if (isWorkOverdue(dueAt, currentTime)) return priority === "CRITICAL" ? "critical" : "high";
  if (dayInMorocco(dueAt) === dayInMorocco(currentTime)) return "high";
  return "default";
}

function isPriorityNow(item: AdminWorkItem, now: number) {
  const overdue = new Date(item.dueAt).getTime() < now;
  return overdue || item.priority === "CRITICAL" || item.priority === "HIGH";
}

export function summarizeAdminWork(items: AdminWorkItem[], currentTime: string): AdminWorkSummary {
  const now = new Date(currentTime).getTime();
  const today = dayInMorocco(currentTime);
  const ordered = [...items].sort((left, right) => {
    const leftOverdue = new Date(left.dueAt).getTime() < now ? 0 : 1;
    const rightOverdue = new Date(right.dueAt).getTime() < now ? 0 : 1;
    return (
      leftOverdue - rightOverdue ||
      priorityRank[left.priority] - priorityRank[right.priority] ||
      new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime()
    );
  });
  const priorityNow = ordered.filter((item) => isPriorityNow(item, now));
  const remaining = ordered.filter((item) => !isPriorityNow(item, now));
  return {
    ordered,
    priorityNow,
    remaining,
    critical: items.filter((item) => item.priority === "CRITICAL").length,
    overdue: items.filter((item) => new Date(item.dueAt).getTime() < now).length,
    dueToday: items.filter((item) => dayInMorocco(item.dueAt) === today).length,
    humanReview: items.filter((item) => item.sourceKind === "RISK_FLAG" || item.sourceKind === "MANUAL_REVIEW").length,
    exceptions: items.filter((item) => item.sourceKind === "EXCEPTION").length,
  };
}

const motifFr: Record<string, string> = {
  RISK_FLAG: "Signal de risque à revue humaine",
  EXCEPTION: "Exception opérationnelle",
  MANUAL_REVIEW: "Revue manuelle requise",
  APPROVAL: "Approbation en attente",
  SLA: "Échéance ou délai dépassé",
  COMPLIANCE: "Conformité à traiter",
  QUALIFICATION: "Qualification prestataire",
};

const motifAr: Record<string, string> = {
  RISK_FLAG: "إشارة مخاطر تحتاج مراجعة بشرية",
  EXCEPTION: "استثناء تشغيلي",
  MANUAL_REVIEW: "مراجعة يدوية مطلوبة",
  APPROVAL: "موافقة معلّقة",
  SLA: "تجاوز الموعد أو المهلة",
  COMPLIANCE: "امتثال يجب معالجته",
  QUALIFICATION: "تأهيل مقدم الخدمة",
};

const nextFr: Record<string, string> = {
  OPEN: "Prendre en charge",
  CLAIMED: "Résoudre ou demander un complément",
  WAITING_INFORMATION: "Examiner le complément reçu",
};

const nextAr: Record<string, string> = {
  OPEN: "تولي المعالجة",
  CLAIMED: "حل المهمة أو طلب تكملة",
  WAITING_INFORMATION: "مراجعة التكملة المستلمة",
};

export function workItemMotif(item: AdminWorkItem, locale: "fr" | "ar") {
  const map = locale === "ar" ? motifAr : motifFr;
  return map[item.sourceKind] ?? (locale === "ar" ? "متابعة مطلوبة" : "Suivi requis");
}

export function workItemNextAction(item: AdminWorkItem, locale: "fr" | "ar") {
  const map = locale === "ar" ? nextAr : nextFr;
  return map[item.status] ?? (locale === "ar" ? "مراجعة الملف" : "Examiner le dossier");
}

/** Nom d'organisation sans identifiant technique (uuid ou empreinte hexadécimale). */
export function readableWorkOrganization(name: string, locale: "fr" | "ar"): string {
  const label = organizationDisplayLabel(name, locale)
    .replace(/\b[0-9a-f]{16,}\b/giu, "")
    .replace(/\s+/gu, " ")
    .trim();
  return label.length >= 2 ? label : (locale === "ar" ? "مؤسسة غير مبيّنة" : "Organisation à préciser");
}

/** Prefer enrichment, then a title segment after · / —, then a stable org ref — never a vague “Plateforme”. */
export function workItemOrganizationLabel(
  item: AdminWorkItem,
  locale: "fr" | "ar",
  enrichmentName?: string | null,
) {
  const named = enrichmentName?.trim();
  if (named) return readableWorkOrganization(named, locale);
  const title = (locale === "ar" ? item.titleAr : item.titleFr).trim();
  // A hyphen only separates when it stands alone: « sous-traitant » is one word, not a title and a company.
  const parts = title.split(/\s*[·|—–]\s*|\s+-\s+/u).map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const tail = parts[parts.length - 1]!;
    if (tail.length > 2) return readableWorkOrganization(tail, locale);
  }
  // Known tenant without enrichment: keep a reproducible dossier identity instead of a dead-end label.
  if (item.organizationId) {
    const ref = shortReference(item.organizationId, 6);
    return locale === "ar" ? `منظمة ${ref}` : `Organisation ${ref}`;
  }
  return locale === "ar" ? "منظمة غير مبيّنة" : "Organisation à préciser";
}

export type ActionIdentityHint = {
  organizationName?: string | null;
  resourceLabel?: string | null;
  resourceId?: string | null;
};

/**
 * Soften seed/demo reasons without collapsing distinct dossiers into one subtitle.
 * Always keep organisation / type / short ref when provided.
 */
export function humanizeActionReason(
  reason: string,
  locale: "fr" | "ar",
  identity?: ActionIdentityHint,
) {
  const text = reason.trim();
  const isDemo = /d[eé]mo|parcours admin|اختبار|تجريب/iu.test(text);
  const org = identity?.organizationName?.trim() || null;
  const type = identity?.resourceLabel?.trim() || null;
  const shortRef = identity?.resourceId ? shortReference(identity.resourceId, 6) : null;
  const refLabel = shortRef ? (locale === "ar" ? `مرجع ${shortRef}` : `réf. ${shortRef}`) : null;
  if (!isDemo) {
    if (!org && !refLabel) return text;
    return [text, org, refLabel].filter((part): part is string => Boolean(part)).join(" · ");
  }
  const base = locale === "ar" ? "طلب إسناد للتحقق" : "Demande d’attribution à valider";
  return [base, org || type, refLabel].filter((part): part is string => Boolean(part)).join(" · ");
}

/** Stable short dossier label shared by row and decision panel. */
export function actionDossierLabel(
  action: { resourceType: string; resourceId: string; reason: string },
  locale: "fr" | "ar",
  actionTitle: string,
  organizationName?: string | null,
) {
  const identity = humanizeActionReason(action.reason, locale, {
    organizationName,
    resourceLabel: actionResourceLabel(action.resourceType, locale),
    resourceId: action.resourceId,
  });
  return { title: actionTitle, identity, ref: shortReference(action.resourceId, 6) };
}

export const RESOLUTION_CODES = [
  { code: "COMPLETED", fr: "Traité et clos", ar: "تمت المعالجة والإغلاق" },
  { code: "INFO_REQUESTED", fr: "Complément demandé", ar: "طلب تكملة" },
  { code: "ESCALATED", fr: "Escaladé", ar: "تم التصعيد" },
  { code: "NO_ACTION", fr: "Aucune action supplémentaire", ar: "لا إجراء إضافي" },
  { code: "FALSE_POSITIVE", fr: "Fausse alerte", ar: "إنذار كاذب" },
] as const;

// A resource ID is not its parent's ID. Only routes backed by a projection
// keyed by this exact resource type may receive it as a detail segment.
const detailSpaces: Record<string, string> = {
  dispute: "litiges", dispute_case: "litiges", mission_dispute: "litiges",
  service_request: "demandes",
  quote: "devis", matching_run: "matching",
  milestone: "jalons", mission_milestone: "jalons",
  amendment: "avenants", contract_amendment: "avenants",
  mission: "missions", contract: "contrats",
  diagnostic: "diagnostics", diagnostic_run: "diagnostics",
  provider_document_version: "documents", client_compliance_document: "documents",
};
const queueSpaces: Record<string, string> = {
  rfq: "matching", rfq_provider: "matching",
  deliverable: "missions", mission_deliverable: "missions",
  quote_version: "devis", contract_version: "contrats",
  provider_document: "documents", document: "documents",
};

const resourceTypeFr: Record<string, string> = {
  organization: "Entreprise",
  provider: "Sous-traitant",
  client: "Client",
  case: "Dossier",
  user: "Utilisateur",
  membership: "Adhésion",
  release: "Publication",
  configuration: "Configuration",
  franchise: "Franchise",
  mission: "Mission",
  contract: "Contrat",
  quote: "Devis",
  dispute: "Litige",
  diagnostic: "Diagnostic",
  inventory_pool: "Stock d’avantages",
  client_compliance: "Conformité du client",
  service_request: "Demande",
  billing_exception: "Exception de facturation",
  questionnaire: "Questionnaire",
  client_assistance_request: "Demande d’assistance",
  franchise_control_plan_owner: "Plan d’action franchise",
  franchise_performance: "Performance de la franchise",
  payment: "Paiement",
  catalog_service_version: "Service du catalogue",
  dispute_case: "Litige",
  provider_document: "Document du sous-traitant",
  provider_document_version: "Document du sous-traitant",
  franchise_governance_signal_review: "Signalement franchise",
  franchise_governance_review: "Revue de la franchise",
  privacy_retention_action: "Conservation des données",
  notification_template_review: "Modèle de notification",
  mission_scope_reconciliation: "Périmètre de mission",
  membership_capability_review: "Revue des droits",
};

const resourceTypeAr: Record<string, string> = {
  organization: "مؤسسة",
  provider: "مقدم خدمة",
  client: "عميل",
  case: "ملف",
  user: "مستخدم",
  membership: "عضوية",
  release: "نشر",
  configuration: "إعداد",
  franchise: "امتياز",
  mission: "مهمة",
  contract: "عقد",
  quote: "عرض سعر",
  dispute: "نزاع",
  diagnostic: "تشخيص",
  inventory_pool: "مخزون المزايا",
  client_compliance: "مطابقة العميل",
  service_request: "طلب",
  billing_exception: "استثناء في الفوترة",
  questionnaire: "استبيان",
  client_assistance_request: "طلب مساعدة",
  franchise_control_plan_owner: "خطة عمل الامتياز",
  franchise_performance: "أداء الامتياز",
  payment: "دفعة",
  catalog_service_version: "خدمة في الكتالوج",
  dispute_case: "نزاع",
  provider_document: "وثيقة المقاول من الباطن",
  provider_document_version: "وثيقة المقاول من الباطن",
  franchise_governance_signal_review: "إشعار الامتياز",
  franchise_governance_review: "مراجعة الامتياز",
  privacy_retention_action: "حفظ البيانات",
  notification_template_review: "قالب الإشعار",
  mission_scope_reconciliation: "نطاق المهمة",
  membership_capability_review: "مراجعة الصلاحيات",
};

/** The name of a kind of file, or null when it is not a known kind. */
export function knownResourceLabel(resourceType: string, locale: "fr" | "ar"): string | null {
  return (locale === "ar" ? resourceTypeAr : resourceTypeFr)[resourceType.trim().toLowerCase()] ?? null;
}

export function actionResourceLabel(resourceType: string, locale: "fr" | "ar") {
  return knownResourceLabel(resourceType, locale) ?? (locale === "ar" ? "مورد" : "Ressource");
}

export function shortReference(value: string, keep = 8) {
  const clean = value.trim();
  if (clean.length <= keep * 2 + 1) return clean;
  return `${clean.slice(0, keep)}…${clean.slice(-4)}`;
}

/** Machine datetime for <time dateTime> without leaking raw high-precision payloads. */
export function compactDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 19);
  return date.toISOString().replace(/\.\d{3}Z$/u, "Z");
}

export function formatAdminDateTime(value: string, locale: "fr" | "ar") {
  return formatDateTimeCasablanca(value, locale);
}

export function actionStatusTone(status: string): "critical" | "high" | "ok" | "default" {
  if (status === "FAILED" || status === "REJECTED") return "critical";
  if (status === "PENDING_APPROVAL" || status === "AUTHORIZED" || status === "REQUEST_TRACKED") return "high";
  if (status === "EXECUTED") return "ok";
  return "default";
}

export function actionEnvironmentTone(environment: string): "critical" | "high" | "default" {
  if (environment === "PRODUCTION") return "critical";
  if (environment === "STAGING") return "high";
  return "default";
}

export function dossierHref(locale: "fr" | "ar", item: AdminWorkItem, query = "") {
  const type = item.resourceType.trim().toLowerCase();
  const id = encodeURIComponent(item.resourceId);
  const base = `/${locale}/administration`;
  let path: string;
  if (["", ".", ".."].includes(item.resourceId)) path = `${base}/command-center`;
  else if (type === "franchise_governance_signal_review") path = `${base}/gouvernance-franchise/signalements/${id}`;
  else if (type === "franchise_control_plan_owner") path = `${base}/gouvernance-franchise/plans/${id}/responsable`;
  else if (type === "notification_template_review") path = `${base}/messagerie/preferences`;
  else if (type === "membership_capability_review") path = `${base}/revues-capacites`;
  else if (type === "privacy_retention_action") path = `${base}/confidentialite`;
  else if (type === "client_assistance_request") path = `${base}/assistance/${id}`;
  else if (Object.hasOwn(detailSpaces, type)) path = `${base}/${detailSpaces[type]}/${id}`;
  else if (Object.hasOwn(queueSpaces, type)) path = `${base}/${queueSpaces[type]}`;
  else if (type.includes("compliance")) path = `${base}/conformite-clients`;
  else if (type.includes("provider") || type.includes("qualification")) path = `${base}/providers`;
  else if (type.includes("document")) path = `${base}/documents`;
  else if (type.includes("payment") || type.includes("finance") || type.includes("invoice") || item.sourceKind === "FINANCE") path = `${base}/finance`;
  else if (type.includes("pool") || item.sourceKind === "POOL") path = `${base}/achats-groupes`;
  else if (item.organizationId) path = `${base}/entreprises/${encodeURIComponent(item.organizationId)}`;
  else path = `${base}/command-center`;
  // Search and approval pagination belong to the command center. Only the
  // organization context follows a link into another business module.
  const organizationId = new URLSearchParams(query).get("organizationId");
  return organizationId ? `${path}?${new URLSearchParams({ organizationId })}` : path;
}
