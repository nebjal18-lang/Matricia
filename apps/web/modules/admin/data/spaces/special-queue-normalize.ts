import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { readableRowTitle } from "./code-labels";
import { getEligibilityReason,getProviderStatusLabel } from "@/modules/provider/screens/qualification/messages";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminSpaceId } from "./admin-nav";
import { humanizeTechnicalCode } from "./franchise-presentation";
import { spaceHref,statusTone,type SpaceTone } from "./screen-catalog";
import { localizeStatus } from "./view-model";

/** SQL status codes (QUALIFICATION_IN_PROGRESS, VERIFIED) become labels; free text and service codes stay as is. */
function statusCell(value: string | undefined, locale: Locale): string {
  if (!value) return "—";
  return /^[A-Z][A-Z0-9_]+$/u.test(value) ? localizeStatus(value, locale) : value;
}

export type QueueSpaceRow = {
  id: string;
  href: string;
  title: string;
  cells: string[];
  status: string;
  tone: SpaceTone;
  organizationId?: string;
  treat?: boolean;
  extras?: Record<string, string>;
};

/** Franchise governance request types read from SQL; unknown codes fall back to a readable form. */
const governanceRequestTypes: Record<string, [string, string]> = {
  INITIAL_ACTIVATION: ["Activation initiale", "تفعيل أولي"],
  MANDATE_REVISION: ["Révision du mandat", "مراجعة التفويض"],
  TERRITORY_REVISION: ["Révision du territoire", "مراجعة الإقليم"],
  MANDATE_APPROVAL: ["Approbation de mandat", "اعتماد التفويض"],
};
function governanceRequestLabel(code: string, locale: Locale): string {
  const known = governanceRequestTypes[code.trim().toUpperCase()];
  if (known) return locale === "ar" ? known[1] : known[0];
  return /^[A-Z0-9_]+$/u.test(code) ? humanizeTechnicalCode(code, locale) : code;
}

/** The answer already given, in words: « APPROVE » would otherwise read as an order. */
function decisionLabel(code: string | undefined, locale: Locale): string {
  if (code === "APPROVE" || code === "APPROVED") return locale === "ar" ? "معتمد" : "Approuvée";
  if (code === "REJECT" || code === "REJECTED") return locale === "ar" ? "مرفوض" : "Refusée";
  return code || "—";
}

function base(locale: Locale, space: AdminSpaceId, query: string, row: QueueSpaceRow, cells: string[]): QueueSpaceRow {
  return {
    ...row,
    href: spaceHref(locale, space, query, row.id),
    cells,
    tone: statusTone(row.status),
  };
}

/** Drop trailing duplicate status cells and repair known special-queue shifts. */
export function normalizeSpecialQueueRow(locale: Locale, space: AdminSpaceId, query: string, source: QueueSpaceRow): QueueSpaceRow {
  const row = { ...source, title: readableRowTitle(source.title, locale) };
  const cells = row.cells.map((cell) => readableRowTitle(cell, locale));
  if (space === "capacite") {
    // The document itself is stored under a code: « FFC_COM_FISCAL » reads « Document fiscal ».
    if (/^[A-Z0-9]+(?:_[A-Z0-9]+)+$/u.test(cells[1] ?? "")) cells[1] = providerDocumentLabel(cells[1]!, locale);
    // « INSURANCE v2 » : the kind of document is a code, its version stays as is.
    if (cells[5]) cells[5] = cells[5].replace(/^[A-Z_]+(?= v\d+$)/u, (kind) => getProviderStatusLabel(locale, kind));
    // legacy: name, code, status, —, —, docs, expires, status
    if (cells.length >= 8 && cells[7] === row.status) {
      return base(locale, space, query, row, cells.slice(0, 7));
    }
    return base(locale, space, query, { ...row, treat: /SUBMITTED|UNDER_REVIEW|EXPIRED|REJECTED/.test(row.status) }, cells.slice(0, 7));
  }
  if (space === "providers") {
    // legacy 7th duplicate overall_status
    if (cells.length >= 7 && cells[6] === row.status) {
      return base(locale, space, query, row, [
        cells[0] ?? row.title,
        cells[1] ?? "—",
        statusCell(cells[2] ?? row.status, locale),
        statusCell(cells[3], locale),
        cells[4] ?? "—",
        cells[5] && cells[5] !== row.status ? statusCell(cells[5], locale) : "—",
      ]);
    }
    return base(locale, space, query, row, cells.slice(0, 6).map((cell, index) => (index === 2 || index === 3 || index === 5 ? statusCell(cell, locale) : cell)));
  }
  if (space === "qualification") {
    // The database sends the decision and the first missing condition as codes.
    if (cells[4] && /^[A-Z_]+$/u.test(cells[4])) cells[4] = getProviderStatusLabel(locale, cells[4]);
    if (cells[5]) cells[5] = getEligibilityReason(locale, cells[5]);
    if (cells[3]) cells[3] = cells[3].charAt(0).toLocaleUpperCase(locale) + cells[3].slice(1);
    // legacy: name, service, request, eligibility, decision, reason, decision
    if (cells.length >= 7 && cells[6] === (cells[4] ?? row.status)) {
      return base(locale, space, query, row, [
        cells[0] ?? row.title,
        cells[1] ?? "—",
        "—",
        cells[3] ?? "—",
        cells[4] ?? row.status,
        cells[5] ?? "—",
      ]);
    }
    return base(locale, space, query, row, cells.slice(0, 6));
  }
  if (space === "gouvernance") {
    // legacy: id, franchise/library, requestType, territory, version, status, status, decision
    const territory = humanizeTechnicalCode(cells[3] ?? "", locale) || (cells[3] ?? "—");
    const requestLabel = governanceRequestLabel(cells[2] ?? row.title, locale);
    return base(locale, space, query, { ...row, title: governanceRequestLabel(row.title, locale) }, [
      cells[0] ?? row.id.slice(0, 8),
      cells[1] ?? "—",
      requestLabel,
      territory,
      cells[4] ?? "—",
      "—",
      row.status,
      decisionLabel(cells[7], locale),
    ]);
  }
  if (space === "litiges") {
    // legacy SQL put case status into Contradictoire [5]
    if (cells.length >= 9 && cells[5] === row.status) {
      return base(locale, space, query, { ...row, title: humanizeTechnicalCode(row.title, locale) || row.title }, [
        cells[0] ?? row.id.slice(0, 8),
        cells[1] ?? "—",
        cells[2] && cells[2] !== cells[3] ? cells[2]! : "—",
        humanizeTechnicalCode(cells[3] ?? row.title, locale) || cells[3] || "—",
        cells[4] ?? "—",
        "—",
        cells[6] ?? "—",
        cells[7] ?? "—",
        row.status,
      ]);
    }
    return base(locale, space, query, row, cells.slice(0, 9));
  }
  return row;
}
