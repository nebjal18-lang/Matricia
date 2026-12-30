import { randomUUID } from "node:crypto";
import type { ReactNode } from "react";
import type { DashboardActionSummary } from "@/modules/shared/lib/action-center/dashboard-summary";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderHomeSnapshot } from "@/modules/provider/data/home/repository";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import type { UserActionItem } from "@/modules/shared/lib/action-center/model";
import { ProviderHomeBoard } from "@/modules/provider/screens/home/home-board";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";

export function ProviderDashboardHome({
  locale,
  userEmail,
  organizationName,
  selectedQuery,
  searchedItems,
  snapshot,
}: {
  locale: Locale;
  userEmail: string | null;
  organizationName: string | null;
  selectedOrganizationId?: string | null;
  selectedQuery: string;
  alternate: "fr" | "ar";
  search: string;
  searchedItems: readonly UserActionItem[];
  summary: DashboardActionSummary;
  snapshot: ProviderHomeSnapshot;
  membershipSwitcher: ReactNode;
  signOutAction: (formData: FormData) => Promise<void>;
}): ReactNode {
  const c = providerCopy(locale);
  // The query also carries workspace=provider: read the parameter, never the raw tail of the string.
  const selectedOrganizationId = new URLSearchParams(selectedQuery.replace(/^\?/u, "")).get("organizationId");
  return (
    <ProviderAppShell
      locale={locale}
      selectedQuery={selectedQuery}
      selectedOrganizationId={selectedOrganizationId}
      userEmail={userEmail}
      active="home"
      ownHeader
      title={c.homeTitle}
      lead={c.homeLead}
      organizations={selectedOrganizationId && organizationName ? [{ id: selectedOrganizationId, name: organizationName }] : []}
    >
      <ProviderHomeBoard
        locale={locale}
        query={selectedQuery}
        actionItems={searchedItems}
        snapshot={snapshot}
        availabilityKey={randomUUID()}
        organizationName={organizationName}
      />
    </ProviderAppShell>
  );
}
