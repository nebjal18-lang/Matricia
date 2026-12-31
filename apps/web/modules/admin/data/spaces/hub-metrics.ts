import type { AdminSupervisionDashboard } from "@/modules/admin/data/supervision/types";
import type { AdminSpaceId } from "./admin-nav";
import { isOperationalFixtureName } from "./present-space-row";
import { isTestAccount } from "@/modules/shared/lib/test-accounts";
import { normalizeOrgTypeCodes } from "./directory";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type HubKpi = {
  id: string;
  label: string;
  value: number;
  tone: "violet" | "peach" | "mint" | "amber" | "sky" | "plum";
};

export type HubMetrics = {
  kpis: HubKpi[];
};

type Dash = AdminSupervisionDashboard | null | undefined;

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}

/** KPIs métier par hub Parcours (pas seulement le strip groupé). */
export function buildSpaceHubMetrics(
  space: AdminSpaceId,
  dash: Dash,
  locale: Locale,
  /** Rows the list shows (test accounts left out): the figures and the list must tell the same story. */
  rows?: readonly { id: string; status: string; cells?: readonly string[] }[],
): HubMetrics {
  const shown = rows ? new Set(rows.map((row) => row.id)) : null;
  const listed = <T extends { id: string }>(items: readonly T[]): readonly T[] => (shown ? items.filter((item) => shown.has(item.id)) : items);

  // Read only what this queue counts: a section that was not loaded must never be taken for an empty one.
  const of = <K extends "diagnostics" | "requests" | "matching" | "quotes" | "contracts" | "amendments" | "missions" | "milestones" | "documents" | "messages" | "notifications" | "exceptions">(section: K): NonNullable<NonNullable<Dash>[K]> => (dash?.[section] ?? []) as NonNullable<NonNullable<Dash>[K]>;

  if (space === "diagnostics") {
    const own = listed(of("diagnostics"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Diagnostics", "تشخيصات"), value: own.length, tone: "violet" },
        { id: "review", label: t(locale, "À revoir", "للمراجعة"), value: own.filter((item) => /DRAFT|IN_PROGRESS|STALE|IN_REVIEW/i.test(item.status)).length, tone: "peach" },
        { id: "done", label: t(locale, "Terminés", "منتهية"), value: own.filter((item) => /COMPLETED|SUBMITTED/i.test(item.status)).length, tone: "mint" },
        { id: "companies", label: t(locale, "Entreprises évaluées", "مؤسسات مُقيَّمة"), value: new Set(own.map((item) => item.organization_id)).size, tone: "sky" },
      ],
    };
  }
  if (space === "demandes") {
    const own = listed(of("requests"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Demandes", "طلبات"), value: own.length, tone: "violet" },
        { id: "incomplete", label: t(locale, "À compléter", "للاستكمال"), value: own.filter((item) => /DRAFT|INCOMPLETE/i.test(item.status) || (item.completeness_percent ?? 100) < 80).length, tone: "peach" },
        { id: "open", label: t(locale, "Ouvertes", "مفتوحة"), value: own.filter((item) => /OPEN|RFQ/i.test(item.status)).length, tone: "sky" },
        { id: "quotes", label: t(locale, "Avec offres", "بعروض"), value: own.filter((item) => item.quote_count > 0).length, tone: "mint" },
      ],
    };
  }
  if (space === "matching") {
    const own = listed(of("matching"));
    return {
      kpis: [
        { id: "runs", label: t(locale, "Recherches", "عمليات البحث"), value: rows?.length ?? own.length, tone: "violet" },
        { id: "review", label: t(locale, "À revoir", "للمراجعة"), value: own.filter((item) => item.eligible_count === 0 || item.excluded_count > 0 || item.rfq_count === 0).length, tone: "peach" },
        { id: "eligible", label: t(locale, "Éligibles", "مؤهلون"), value: own.reduce((sum, item) => sum + item.eligible_count, 0), tone: "mint" },
        { id: "excluded", label: t(locale, "Exclus", "مستبعدون"), value: own.reduce((sum, item) => sum + item.excluded_count, 0), tone: "amber" },
      ],
    };
  }
  if (space === "devis") {
    const own = listed(of("quotes"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Devis", "عروض"), value: own.length, tone: "violet" },
        { id: "review", label: t(locale, "À revoir", "للمراجعة"), value: own.filter((item) => /SUBMITTED|IN_REVIEW|RECEIVED/i.test(item.status)).length, tone: "peach" },
        { id: "selected", label: t(locale, "Sélectionnés", "مختارة"), value: own.filter((item) => /SELECTED|ACCEPTED/i.test(item.status)).length, tone: "mint" },
        { id: "expired", label: t(locale, "Expirés", "منتهية"), value: own.filter((item) => /EXPIRED|REJECTED/i.test(item.status)).length, tone: "amber" },
      ],
    };
  }
  if (space === "contrats") {
    const own = listed(of("contracts"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Contrats", "عقود"), value: own.length, tone: "violet" },
        { id: "signatures", label: t(locale, "Signatures en attente", "توقيعات معلّقة"), value: own.filter((item) => item.signature_count < 2 || /READY_FOR_SIGNATURE|SIGNING|DRAFT/i.test(item.status)).length, tone: "peach" },
        { id: "active", label: t(locale, "Actifs", "نشطة"), value: own.filter((item) => item.status === "ACTIVE").length, tone: "mint" },
        { id: "noMission", label: t(locale, "Sans mission", "بدون مهمة"), value: own.filter((item) => item.status === "ACTIVE" && !item.mission_id).length, tone: "amber" },
      ],
    };
  }
  if (space === "avenants") {
    const own = listed(of("amendments"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Avenants", "ملاحق"), value: own.length, tone: "violet" },
        { id: "draft", label: t(locale, "Brouillons", "مسودات"), value: own.filter((item) => /DRAFT|IN_REVIEW/i.test(item.status)).length, tone: "peach" },
        { id: "active", label: t(locale, "Activés", "مفعّلة"), value: own.filter((item) => /ACTIVE|ACTIV/i.test(item.status)).length, tone: "mint" },
        { id: "delta", label: t(locale, "Avec changement de prix", "بفرق سعر"), value: own.filter((item) => Boolean(item.price_delta_minor && item.price_delta_minor !== "0")).length, tone: "sky" },
      ],
    };
  }
  if (space === "missions") {
    const own = listed(of("missions"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Missions", "مهام"), value: own.length, tone: "violet" },
        { id: "blocked", label: t(locale, "Bloquées", "محظورة"), value: own.filter((item) => /BLOCKED|SUSPEND/i.test(item.status)).length, tone: "peach" },
        { id: "active", label: t(locale, "Actives", "نشطة"), value: own.filter((item) => item.status === "ACTIVE").length, tone: "mint" },
        { id: "milestones", label: t(locale, "Jalons", "معالم"), value: of("milestones").length, tone: "sky" },
      ],
    };
  }
  if (space === "jalons") {
    const own = listed(of("milestones"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Jalons", "معالم"), value: own.length, tone: "violet" },
        { id: "submitted", label: t(locale, "Remis, à valider", "مقدَّمة للاعتماد"), value: own.filter((item) => item.status === "SUBMITTED").length, tone: "peach" },
        { id: "pending", label: t(locale, "En attente", "معلّقة"), value: own.filter((item) => item.status === "PENDING").length, tone: "sky" },
        { id: "rejected", label: t(locale, "Rejetés / retard", "مرفوضة / تأخير"), value: own.filter((item) => /REJECTED|OVERDUE/i.test(item.status)).length, tone: "amber" },
      ],
    };
  }
  if (space === "documents") {
    const own = listed(of("documents"));
    return {
      kpis: [
        { id: "total", label: t(locale, "Documents", "وثائق"), value: own.length, tone: "violet" },
        { id: "review", label: t(locale, "À examiner", "للمعاينة"), value: own.filter((item) => /PENDING|SUBMITTED|UNDER_REVIEW|EXPIRING|EXPIRED/i.test(item.status)).length, tone: "peach" },
        { id: "ok", label: t(locale, "Conformes", "مطابقة"), value: own.filter((item) => /VERIFIED|CLEAN/i.test(item.status)).length, tone: "mint" },
        { id: "expiring", label: t(locale, "À renouveler", "للتجديد"), value: own.filter((item) => /EXPIR/i.test(item.status)).length, tone: "amber" },
      ],
    };
  }
  if (space === "messagerie") {
    return {
      kpis: [
        { id: "threads", label: t(locale, "Conversations", "محادثات"), value: of("messages").length, tone: "violet" },
        { id: "open", label: t(locale, "Ouvertes", "مفتوحة"), value: of("messages").filter((item) => item.status === "OPEN").length, tone: "peach" },
        { id: "notif", label: t(locale, "Notifications", "إشعارات"), value: of("notifications").length, tone: "sky" },
        { id: "unread", label: t(locale, "Non lues", "غير مقروءة"), value: of("notifications").filter((item) => !item.read_at).length, tone: "amber" },
      ],
    };
  }
  if (space === "litiges") {
    const cases = rows ?? of("exceptions");
    const closed = /DECIDED|RESOLVED|CLOSED|ARCHIVED/i;
    return {
      kpis: [
        { id: "total", label: t(locale, "Litiges", "نزاعات"), value: cases.length, tone: "violet" },
        { id: "open", label: t(locale, "À traiter", "للمعالجة"), value: cases.filter((item) => !closed.test(item.status)).length, tone: "peach" },
        { id: "decided", label: t(locale, "Décidés ou clos", "تم البت فيها أو أُغلقت"), value: cases.filter((item) => closed.test(item.status)).length, tone: "mint" },
      ],
    };
  }
  // Lists of companies, services and mandates: the figures come from the rows themselves.
  const people = actorFigures[space];
  if (!people || !rows) return { kpis: [] };
  const count = (pattern: RegExp) => rows.filter((row) => pattern.test(row.status)).length;
  return {
    kpis: [
      { id: "total", label: t(locale, ...people.total), value: rows.length, tone: "violet" },
      { id: "waiting", label: t(locale, ...people.waiting), value: count(/PENDING|SUBMITTED|REVIEW|REQUESTED|INCOMPLETE|PROPOSED|DRAFT|INFORMATION/i), tone: "peach" },
      { id: "ok", label: t(locale, ...people.ok), value: count(/^(ACTIVE|VERIFIED|APPROVED|CONDITIONAL|QUALIFIED|EXECUTED|ACCEPTED)$/i), tone: "mint" },
      { id: "stopped", label: t(locale, ...people.stopped), value: count(/REJECTED|SUSPENDED|EXPIRED|TERMINATED|ARCHIVED|REVOKED|CANCELLED|ENDED/i), tone: "amber" },
    ],
  };
}

type Words = [fr: string, ar: string];
const actorFigures: Partial<Record<AdminSpaceId, { total: Words; waiting: Words; ok: Words; stopped: Words }>> = {
  providers: { total: ["Sous-traitants", "المقاولات"], waiting: ["À contrôler", "للمراجعة"], ok: ["Actifs", "نشطة"], stopped: ["Refusés ou suspendus", "مرفوضة أو موقوفة"] },
  qualification: { total: ["Services déclarés", "الخدمات المصرح بها"], waiting: ["À décider", "للبت"], ok: ["Qualifiés", "مؤهلة"], stopped: ["Refusés ou expirés", "مرفوضة أو منتهية"] },
  capacite: { total: ["Documents", "الوثائق"], waiting: ["À vérifier", "للمراجعة"], ok: ["Conformes", "مطابقة"], stopped: ["Refusés ou expirés", "مرفوضة أو منتهية"] },
  franchises: { total: ["Franchises", "الامتيازات"], waiting: ["En attente", "قيد الانتظار"], ok: ["Actives", "نشطة"], stopped: ["Arrêtées", "متوقفة"] },
  territoires: { total: ["Mandats", "التفويضات"], waiting: ["Proposés", "مقترحة"], ok: ["Actifs", "نشطة"], stopped: ["Terminés", "منتهية"] },
  gouvernance: { total: ["Demandes", "الطلبات"], waiting: ["À décider", "للبت"], ok: ["Approuvées", "تمت الموافقة عليها"], stopped: ["Refusées", "مرفوضة"] },
};

/** Figures of the two overview pages. Test accounts stay out, as in the lists these figures open. */
export function buildHubMetrics(groupId: "actors" | "parcours", dash: Dash, locale: Locale): HubMetrics {
  const real = (...names: Array<string | null | undefined>) => !isOperationalFixtureName(dash?.testAccounts, ...names);

  if (groupId === "actors") {
    const orgs = (dash?.organizations ?? []).filter((org) => !isTestAccount(dash?.testAccounts, { id: org.id }));
    const withRole = (role: "CLIENT" | "PROVIDER" | "FRANCHISE") => orgs.filter((org) => normalizeOrgTypeCodes(org.role_codes ?? []).includes(role)).length;
    return {
      kpis: [
        { id: "clients", label: t(locale, "Clients", "العملاء"), value: withRole("CLIENT"), tone: "violet" },
        { id: "providers", label: t(locale, "Sous-traitants", "المقاولون من الباطن"), value: withRole("PROVIDER"), tone: "sky" },
        { id: "franchises", label: t(locale, "Franchisés", "أصحاب الامتياز"), value: withRole("FRANCHISE"), tone: "mint" },
        { id: "pending", label: t(locale, "En attente ou suspendues", "معلقة أو موقوفة"), value: orgs.filter((org) => /PENDING|SUSPENDED|ARCHIVED/i.test(org.status)).length, tone: "peach" },
      ],
    };
  }

  return {
    kpis: [
      { id: "diag", label: t(locale, "Diagnostics", "التشخيصات"), value: (dash?.diagnostics ?? []).filter((item) => !isTestAccount(dash?.testAccounts, { id: item.organization_id })).length, tone: "peach" },
      { id: "requests", label: t(locale, "Demandes", "الطلبات"), value: (dash?.requests ?? []).filter((item) => real(item.organization_name)).length, tone: "violet" },
      { id: "quotes", label: t(locale, "Devis", "العروض"), value: (dash?.quotes ?? []).filter((item) => real(item.provider_name, item.client_name)).length, tone: "amber" },
      { id: "missions", label: t(locale, "Missions", "المهام"), value: (dash?.missions ?? []).filter((item) => real(item.client_name, item.provider_name)).length, tone: "mint" },
    ],
  };
}
