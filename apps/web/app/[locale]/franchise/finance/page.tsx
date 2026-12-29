import { FranchiseAccessPage } from "@/modules/franchise/ui/franchise-access-page";
import { spacePageGoal } from "@/modules/franchise/data/spaces/page-goals";
import { notFound } from "next/navigation";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { FranchiseFinanceBoard } from "@/modules/franchise/screens/spaces/boards";
import { franchiseCommandScope, franchiseMandateName, loadFranchiseSpaceFromLibrary, requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { commissionShareModel } from "@/modules/franchise/data/finance/commission-shares";
import { loadFranchiseCommissionShares } from "@/modules/franchise/data/finance/commission-shares-repository";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("finance");

export default async function FranchiseFinancePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({ returnPath: `/${locale}/franchise/finance`, returnQuery: query, locale, organizationId: query.organizationId, franchiseId: query.franchiseId });
  if (result.status === "error") return <FranchiseAccessPage locale={locale} space={space} reason={result.reason} active="finance" returnPath={space.currentPath} />;
  const c = franchiseCopy(locale);
  const mandateName = franchiseMandateName(result);
  const [board, shares] = await Promise.all([
    loadFranchiseSpaceFromLibrary({ locale, query: space.selectedQuery, result }),
    loadFranchiseCommissionShares(result.workspace.mandate.franchiseId),
  ]);
  const commissions = shares.status === "success" ? { status: "success" as const, model: commissionShareModel(shares.rows, locale), truncated: shares.truncated } : { status: "error" as const };
  const scope = franchiseCommandScope(result, space.selectedOrganizationId);
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="finance" {...(spacePageGoal("finance", board, locale, space.selectedQuery) ?? {})} title={c.finTitle} lead={c.finLead} kicker={c.kicker} mandateName={mandateName}>
      <FranchiseFinanceBoard locale={locale} query={space.selectedQuery} mandateName={mandateName} board={board} libraryId={scope.libraryId} organizationId={scope.organizationId} commissions={commissions} />
    </FranchiseAppShell>
  );
}
