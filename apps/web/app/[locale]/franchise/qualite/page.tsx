import { FranchiseAccessPage } from "@/modules/franchise/ui/franchise-access-page";
import { spacePageGoal } from "@/modules/franchise/data/spaces/page-goals";
import { notFound } from "next/navigation";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { QualityBoard } from "@/modules/franchise/screens/spaces/boards";
import { franchiseCommandScope, franchiseMandateName, loadFranchiseSpaceFromLibrary, requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("qualite");

export default async function FranchiseQualityPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?:string; q?: string; page?: string; itemId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({ returnPath: `/${locale}/franchise/qualite`, returnQuery: query, locale, organizationId: query.organizationId, franchiseId:query.franchiseId });
  if (result.status === "error") return <FranchiseAccessPage locale={locale} space={space} reason={result.reason} active="quality" returnPath={space.currentPath} />;
  const c = franchiseCopy(locale);
  const mandateName = franchiseMandateName(result);
  const board = await loadFranchiseSpaceFromLibrary({ locale, query: space.selectedQuery, result });
  const scope = franchiseCommandScope(result, space.selectedOrganizationId);
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="quality" {...(spacePageGoal("quality", board, locale, space.selectedQuery) ?? {})} title={c.qualTitleRich} lead={c.qualLeadRich} kicker={c.kicker} mandateName={mandateName}>
      <QualityBoard locale={locale} query={space.selectedQuery} mandateName={mandateName} board={board} search={query.q} page={query.page} itemId={query.itemId} libraryId={scope.libraryId} organizationId={scope.organizationId} services={scope.services} />
    </FranchiseAppShell>
  );
}
