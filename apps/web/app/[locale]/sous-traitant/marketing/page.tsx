import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert, AlertTitle } from "@/modules/shared/ui/alert";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadWorkspaceMarketingDashboard } from "@/modules/shared/lib/marketing-autopilot/repository";
import { loadMarketingBrandDefaults } from "@/modules/shared/lib/marketing-autopilot/brand-defaults";
import { marketingActionKeys } from "@/modules/admin/screens/marketing-autopilot/action-keys";
import { ProviderMarketingWizard, parseProviderMarketingStep } from "@/modules/provider/screens/marketing/marketing-wizard";
import { getMarketingMessages } from "@/modules/admin/screens/marketing-autopilot/messages";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Marketing", ar: "التسويق" });
}

export default async function ProviderMarketingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; etape?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/marketing` }));
  const base = getMarketingMessages(locale);
  const m = {
    ...base,
    workspaceLead: locale === "ar" ? "عرّفوا بمؤسستكم في شبكاتكم الاجتماعية: علامتكم، موافقاتكم، ثم حملتكم الأولى." : "Faites connaître votre entreprise sur vos réseaux : votre marque, vos autorisations, puis votre première campagne.",
    loadFailed: locale === "ar" ? "تعذر تحميل فضاء التسويق." : "Impossible de charger votre espace marketing.",
  };
  const contextState = providerContextReadState(space, query.organizationId);
  if (contextState) {
    return (
      <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="marketing" title={m.workspaceTitle} lead={m.workspaceLead}><main className="client-page">
        <ProviderReadState locale={locale} organizations={space.organizations} state={contextState} retryHref={`/${locale}/sous-traitant/marketing${space.selectedQuery}`} reason={space.readError ?? undefined} />
      </main></ProviderAppShell>
    );
  }
  const result = await loadWorkspaceMarketingDashboard(space.selectedOrganizationId);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/marketing` }));
  const brandDefaults = result.status === "success" && space.selectedOrganizationId ? await loadMarketingBrandDefaults(space.selectedOrganizationId, locale) : null;
  return (
    <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="marketing" title={m.workspaceTitle} lead={m.workspaceLead}><main className="client-page">
      {result.status === "error" ? (
        <Alert variant={result.reason === "NO_ORGANIZATION" ? "default" : "destructive"}>
          <AlertTitle>{result.reason === "NO_ORGANIZATION" ? m.noOrganization : result.reason === "FORBIDDEN" ? m.accessDenied : m.loadFailed}</AlertTitle>
          
        </Alert>
      ) : (
        <ProviderMarketingWizard locale={locale} query={space.selectedQuery} step={parseProviderMarketingStep(query.etape)} dashboard={result.dashboard} brandDefaults={brandDefaults} m={m} keys={marketingActionKeys(result.dashboard)} />
      )}
    </main></ProviderAppShell>
  );
}
