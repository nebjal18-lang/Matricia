import { notFound } from "next/navigation";
import { libraryPageGoal } from "@/modules/franchise/data/spaces/page-goals";
import { FranchiseAccessState, FranchiseOrganizationSelector } from "@/modules/franchise/ui/franchise-access-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { FranchiseLibraryOverviewBoard } from "@/modules/franchise/screens/library/library-boards";
import { requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("bibliotheque");

export default async function FranchiseLibraryPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?:string; q?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({ returnPath: `/${locale}/franchise/bibliotheque`, returnQuery: query, locale, organizationId: query.organizationId, franchiseId:query.franchiseId });
  const c = libraryCopy(locale);
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="library" {...(result.status === "success" ? libraryPageGoal("library", result.workspace, locale, space.selectedQuery) : {})} title={c.libraryTitle} lead={c.libraryLead} kicker={c.scope} mandateName={result.status === "success" ? result.workspace.mandate.libraryName : null}>
      <FranchiseOrganizationSelector locale={locale} organizations={space.organizations} selectedOrganizationId={space.selectedOrganizationId} returnPath={`/${locale}/franchise/bibliotheque`} />
      {result.status === "error" ? (
        <FranchiseAccessState locale={locale} reason={result.reason} returnPath={`/${locale}/franchise/bibliotheque${space.selectedQuery}`} />
      ) : (
        <FranchiseLibraryOverviewBoard locale={locale} query={space.selectedQuery} workspace={result.workspace} />
      )}
    </FranchiseAppShell>
  );
}
