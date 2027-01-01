import { notFound } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { franchiseMandateName,requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAccessPage } from "@/modules/franchise/ui/franchise-access-page";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { loadNeedQuestions,loadNeedServices } from "@/modules/franchise/screens/besoin/data";
import { needCopy } from "@/modules/franchise/screens/besoin/model";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";
import { NeedQuestionForm,NeedQuestionList } from "@/modules/franchise/screens/besoin/panel";

export const generateMetadata = franchiseRouteMetadata("besoin");

export default async function FranchiseNeedQuestionsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({
    returnPath: `/${locale}/franchise/besoin`,
    returnQuery: query,
    locale,
    organizationId: query.organizationId,
    franchiseId: query.franchiseId,
  });
  if (result.status === "error") return <FranchiseAccessPage locale={locale} space={space} reason={result.reason} active="needs" returnPath={space.currentPath} />;
  const franchiseId = result.workspace.mandate.franchiseId;
  const [rows, services] = await Promise.all([loadNeedQuestions(franchiseId), loadNeedServices(franchiseId)]);
  const c = needCopy(locale);
  return (
    <FranchiseAppShell
      languagePath={space.currentPath}
      locale={locale}
      selectedQuery={space.selectedQuery}
      mandates={space.mandates}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="needs"
      title={c.title}
      lead={c.lead}
      mandateName={franchiseMandateName(result)}
    >
      <main className="client-page client-stack">
        <NeedQuestionList locale={locale} franchiseId={franchiseId} rows={rows} />
        <NeedQuestionForm locale={locale} franchiseId={franchiseId} services={services} />
      </main>
    </FranchiseAppShell>
  );
}
