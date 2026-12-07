import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { buildFranchiseDashboardModel } from "@/modules/franchise/data/home/dashboard-model";
import { FranchiseDashboardBoard } from "@/modules/franchise/screens/home/dashboard-board";
import { FranchiseAccessState, FranchiseOrganizationSelector } from "@/modules/franchise/ui/franchise-access-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { loadFranchiseHomeSources, requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";

export default async function FranchiseHomePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?:string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({ returnPath: `/${locale}/franchise/accueil`, returnQuery: query, locale, organizationId: query.organizationId, franchiseId:query.franchiseId });
  const c = libraryCopy(locale);
  const mandateReady = result.status === "success";
  const sources = result.status === "success" ? await loadFranchiseHomeSources(result.workspace, locale) : null;
  if (sources?.unauthenticated) redirect(connexionHref(locale, { next: space.currentPath }));
  const model = result.status === "success" && sources
    ? buildFranchiseDashboardModel({ locale, query: space.selectedQuery, now: new Date().toISOString(), library: result.workspace, crm: sources.crm, governance: sources.governance, plans: sources.plans, drafts: sources.drafts })
    : null;
  const organizationName =
    space.organizationName
    ?? space.organizations.find((item) => item.id === space.selectedOrganizationId)?.name
    ?? space.organizations[0]?.name
    ?? null;
  const ar = locale === "ar";
  const remaining = model ? model.activation.steps.filter((step) => !step.done).length : 0;
  const homeStatus = !model ? undefined : model.activation.available && !model.activation.complete
    ? (ar ? `خطوات التفعيل المتبقية: ${remaining}` : `Étapes d'activation restantes : ${remaining}`)
    : model.priorities.length > 0
      ? (ar ? `مهام ذات أولوية: ${model.priorities.length}` : `Tâches prioritaires : ${model.priorities.length}`)
      : (ar ? "لا شيء عاجل اليوم." : "Rien d'urgent aujourd'hui.");
  const first = model?.priorities[0];
  const homeAction = first ? { href: first.action.href, label: first.action.label } : undefined;
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="home" title={c.homeTitle} lead={c.homeLead} kicker={c.scope} sceneHero mandateName={mandateReady ? result.workspace.mandate.libraryName : null} mandateReady={mandateReady} status={homeStatus} nextAction={homeAction}>
      <FranchiseOrganizationSelector locale={locale} organizations={space.organizations} selectedOrganizationId={space.selectedOrganizationId} returnPath={`/${locale}/franchise/accueil`} />
      {result.status === "error" ? (
        <FranchiseAccessState locale={locale} reason={result.reason} returnPath={`/${locale}/franchise/accueil${space.selectedQuery}`} organizationName={organizationName} />
      ) : (
        model ? <FranchiseDashboardBoard locale={locale} model={model} libraryName={result.workspace.mandate.libraryName} /> : null
      )}
    </FranchiseAppShell>
  );
}
