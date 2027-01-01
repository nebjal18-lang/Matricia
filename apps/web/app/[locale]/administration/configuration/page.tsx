import { randomUUID } from "node:crypto";
import { notFound,unstable_rethrow } from "next/navigation";
import { ConfigurationPanel } from "@/modules/admin/screens/configuration/panel";
import { configurationCopy } from "@/modules/admin/screens/configuration/copy";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { loadConfigurationDashboard } from "@/modules/shared/lib/platform-configuration/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFailure,type WorkspaceFailureReason } from "@/modules/shared/ui/workspace-failure";
import { LaunchFeaturesPanel } from "@/modules/admin/screens/configuration/launch-features-panel";
import { LAUNCH_FEATURES,openLaunchFeatures } from "@/modules/shared/lib/launch-features";
import { loadLaunchFeatureEnv } from "@/modules/shared/lib/launch-features-server";
import { AdminStep1Gate } from "@/modules/admin/ui/admin-step1-gate";

export const dynamic = "force-dynamic";
export default async function ConfigurationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const c = configurationCopy(locale);
  const context = await sensitivePageContext({ locale, path: "configuration", active: "settings", title: c.title, lead: c.lead, roles: ["SUPER_ADMIN", "MATRICIA_ADMIN"] });
  if (context.status === "blocked") return context.view;
  let data: Awaited<ReturnType<typeof loadConfigurationDashboard>> | undefined;
  let failure: WorkspaceFailureReason = "QUERY_FAILED";
  try {
    data = await loadConfigurationDashboard();
  } catch (error) {
    unstable_rethrow(error);
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    failure = /AAL2|MFA/u.test(code)
      ? "MFA_REQUIRED"
      : /FORBIDDEN|DENIED/u.test(code)
        ? "FORBIDDEN"
        : /CONFIGURATION|ENCRYPTION|MIGRATION/u.test(code)
          ? "CONFIGURATION"
          : "QUERY_FAILED";
  }
  const openFeatures = openLaunchFeatures(await loadLaunchFeatureEnv());
  const miseEnService = (
    <>
      <LaunchFeaturesPanel locale={locale} rows={LAUNCH_FEATURES.map((code) => ({ code, open: openFeatures.has(code), idempotencyKey: randomUUID() }))} />
      <AdminStep1Gate locale={locale} current="configuration" />
    </>
  );
  if (!data) {
    return context.wrap(
      <>
        {miseEnService}
        <WorkspaceFailure locale={locale} reason={failure} returnPath={context.selfPath} />
      </>,
    );
  }
  const keys: Record<string, string> = {};
  for (const section of data.sections) {
    keys[`save:${section.section}`] = randomUUID();
    for (const revision of section.revisions) keys[`revision:${revision.id}`] = randomUUID();
  }
  return context.wrap(
    <>
      <ConfigurationPanel locale={locale} data={data} keys={keys} observedAt={new Date().toISOString()} />
      {miseEnService}
    </>,
  );
}
