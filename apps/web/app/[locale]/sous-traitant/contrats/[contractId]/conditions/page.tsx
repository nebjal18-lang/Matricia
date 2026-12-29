import { notFound, redirect } from "next/navigation";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { conditionsMessages } from "@/modules/shared/lib/contract-conditions/messages";
import { loadContractConditions } from "@/modules/shared/lib/contract-conditions/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ContractConditionsScreen } from "@/modules/shared/ui/contract-conditions/screen";

export function generateMetadata({ params }: { params: Promise<{ locale: string; contractId: string }> }) {
  return pageTitleMetadata(params, { fr: "Conditions et obligations", ar: "الشروط والالتزامات" });
}

export default async function ProviderContractConditionsPage({ params, searchParams }: { params: Promise<{ locale: string; contractId: string }>; searchParams: Promise<{ organizationId?: string; done?: string }> }) {
  const [{ locale, contractId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const path = `/${locale}/sous-traitant/contrats/${contractId}/conditions`;
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: path }));
  const m = conditionsMessages(locale);
  const contextState = providerContextReadState(space, query.organizationId);
  const organizationId = space.selectedOrganizationId ?? "";
  return (
    <ProviderAppShell
      locale={locale}
      active="contracts"
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      title={m.pageTitle}
      lead={m.pageLead}
      languagePath={`${path}${space.selectedQuery}`}
    >
      <main className="client-page">
        {contextState ? (
          <ProviderReadState locale={locale} organizations={space.organizations} state={contextState} retryHref={`${path}${space.selectedQuery}`} reason={space.readError ?? undefined} />
        ) : (
          <ContractConditionsScreen result={await loadContractConditions("PROVIDER", organizationId, contractId)} side="PROVIDER" organizationId={organizationId} contractId={contractId} locale={locale} done={query.done} />
        )}
      </main>
    </ProviderAppShell>
  );
}
