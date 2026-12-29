import { notFound, redirect } from "next/navigation";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { conditionsMessages } from "@/modules/shared/lib/contract-conditions/messages";
import { loadContractConditions } from "@/modules/shared/lib/contract-conditions/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ContractConditionsScreen } from "@/modules/shared/ui/contract-conditions/screen";

export function generateMetadata({ params }: { params: Promise<{ locale: string; contractId: string }> }) {
  return pageTitleMetadata(params, { fr: "Conditions et obligations", ar: "الشروط والالتزامات" });
}

export default async function ClientContractConditionsPage({ params, searchParams }: { params: Promise<{ locale: string; contractId: string }>; searchParams: Promise<{ organizationId?: string; done?: string }> }) {
  const [{ locale, contractId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const path = `/${locale}/client/contrats/${contractId}/conditions`;
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: path }));
  const m = conditionsMessages(locale);
  const organizationId = space.selectedOrganizationId ?? "";
  const result = await loadContractConditions("CLIENT", organizationId, contractId);
  return (
    <ClientAppShell
      languagePath={`${path}${space.selectedQuery}`}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="contracts"
      title={m.pageTitle}
      lead={m.pageLead}
      kicker={spaceCopy(locale).kicker}
    >
      <main className="client-page">
        <ContractConditionsScreen result={result} side="CLIENT" organizationId={organizationId} contractId={contractId} locale={locale} done={query.done} />
      </main>
    </ClientAppShell>
  );
}
