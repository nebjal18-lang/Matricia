import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { buildHubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import { loadAdminSupervisionDashboard } from "@/modules/admin/data/supervision/repository";
import { ActorsHub } from "@/modules/admin/screens/spaces/hub-pages";
import { AdminAppShell,AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function AdminActorsHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveAdminSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/administration/acteurs` }));
  const c = adminCopy(locale);
  const alternate = locale === "fr" ? "ar" : "fr";
  const supervision = await loadAdminSupervisionDashboard({ sections: ["organizations"] });
  const metrics = supervision.status === "success" ? buildHubMetrics("actors", supervision.value, locale) : null;

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="actors"
      alternateHref={`/${alternate}/administration/acteurs${space.selectedQuery}`}
      crumb={
        <AdminCrumb
          locale={locale}
          query={space.selectedQuery}
          items={[
            { href: `/${locale}/administration/command-center${space.selectedQuery}`, label: c.crumbAdmin },
            { label: c.navActors },
          ]}
        />
      }
      title={c.actors}
      lead={
        locale === "fr"
          ? "Qui est sur la plateforme, comment une entreprise y entre, et ce que chacun peut faire."
          : "من يوجد على المنصة، وكيف تدخلها المؤسسة، وما يمكن لكل واحد فعله."
      }
      kicker={c.kicker}
    >
      <ActorsHub locale={locale} query={space.selectedQuery} metrics={metrics} />
    </AdminAppShell>
  );
}
