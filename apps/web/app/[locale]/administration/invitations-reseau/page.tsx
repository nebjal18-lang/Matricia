import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { loadAdminNetworkInvitationsSupervision } from "@/modules/admin/screens/network-invitations/load";
import { NetworkInvitationsScreen } from "@/modules/admin/screens/network-invitations/screen";
import { AdminAppShell,AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { AdminReadError } from "@/modules/admin/ui/admin-read-error";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { mfaRequiredMessage } from "@/modules/shared/lib/account-security/platform-access";

export default async function AdminNetworkInvitationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveAdminSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") {
    redirect(connexionHref(locale, { next: `/${locale}/administration/invitations-reseau` }));
  }
  const fr = locale === "fr";
  const alternate = fr ? "ar" : "fr";
  const loaded = await loadAdminNetworkInvitationsSupervision(locale);
  const q = space.selectedQuery;

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="actors"
      actorCurrent="network-invitations"
      alternateHref={`/${alternate}/administration/invitations-reseau${q}`}
      crumb={
        <AdminCrumb
          locale={locale}
          query={q}
          items={[
            { href: `/${locale}/administration/acteurs${q}`, label: fr ? "Acteurs" : "الفاعلون" },
            { label: fr ? "Invitations réseau" : "دعوات الشبكة" },
          ]}
        />
      }
      title={fr ? "Invitations réseau" : "دعوات الشبكة"}
      lead={fr ? "Les clients et les sous-traitants que les franchisés ont invités, et où chacun en est." : "العملاء والمقاولون الذين دعاهم أصحاب الامتياز، ومرحلة كل واحد منهم."}
    >
      {loaded.status === "error" ? (
        loaded.reason === "MFA_REQUIRED" ? (
          <Alert variant="destructive">
            <AlertTitle>{mfaRequiredMessage(locale)}</AlertTitle>
            <AlertDescription>
              {fr ? "La supervision reste masquée jusqu’au second facteur." : "يظل الإشراف محجوباً حتى العامل الثاني."}
            </AlertDescription>
          </Alert>
        ) : (
          <AdminReadError locale={locale} reason={loaded.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE"} retryHref={`/${locale}/administration/invitations-reseau${q}`} />
        )
      ) : (
        <NetworkInvitationsScreen locale={locale} query={q} rows={loaded.rows} />
      )}
    </AdminAppShell>
  );
}
