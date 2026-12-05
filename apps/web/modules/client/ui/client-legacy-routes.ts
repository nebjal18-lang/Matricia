import type { Locale } from "@/modules/shared/lib/i18n/locale";

/** Home anchor of the action inbox that replaced the former "À traiter" page. */
export const CLIENT_HOME_INBOX_ANCHOR = "a-traiter";

function queryString(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : "";
}

/** Approval rules and multi-person approvals now live under "Mon entreprise". */
export function clientApprovalsPath(locale: Locale, input: { organizationId?: string | null; approvalPage?: number } = {}): string {
  return `/${locale}/organisation/approbations${queryString({
    organizationId: input.organizationId ?? undefined,
    approvalPage: input.approvalPage && input.approvalPage > 1 ? String(input.approvalPage) : undefined,
  })}`;
}

/**
 * Former /client/actions URL: approval links (approvalPage or view=approvals) go to the
 * approvals page of "Mon entreprise"; every other link lands on the home action inbox.
 */
export function resolveLegacyClientActionsRedirect(
  locale: Locale,
  query: { organizationId?: string; approvalPage?: string; view?: string },
): string {
  const page = Number(query.approvalPage);
  if (query.view === "approvals" || Number.isInteger(page) && page >= 1 && query.approvalPage !== undefined) {
    return clientApprovalsPath(locale, { organizationId: query.organizationId, approvalPage: Number.isInteger(page) ? page : 1 });
  }
  return `/${locale}/tableau-de-bord${queryString({ organizationId: query.organizationId })}#${CLIENT_HOME_INBOX_ANCHOR}`;
}
