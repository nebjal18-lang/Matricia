import { isLaunchFeatureOpen } from "@/modules/shared/lib/launch-features";
import { loadLaunchFeatureEnv } from "@/modules/shared/lib/launch-features-server";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderSettingsBoard } from "@/modules/provider/screens/spaces/settings-board";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { loadNotificationCenter } from "@/modules/shared/lib/notifications/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Préférences", ar: "التفضيلات" });
}

export default async function ProviderSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/parametres` }));
  const title = locale === "ar" ? "التفضيلات" : "Préférences";
  const lead = locale === "ar"
    ? "عدّلوا طرق التدخل ووتيرة التنبيهات المرتبطة بمؤسستكم النشطة."
    : "Ajustez vos modalités d’intervention et le rythme de vos alertes pour l’organisation active.";
  const contextState = providerContextReadState(space, query.organizationId);
  if (contextState) {
    return (
      <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="settings" title={title} lead={lead}>
        <ProviderReadState locale={locale} organizations={space.organizations} state={contextState} retryHref={`/${locale}/sous-traitant/parametres${space.selectedQuery}`} reason={space.readError ?? undefined} />
      </ProviderAppShell>
    );
  }
  const organizationId = space.selectedOrganizationId ?? undefined;
  const notif = await loadNotificationCenter(locale, organizationId);
  if (notif.status === "error" && notif.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/parametres` }));
  if (notif.status === "error" && notif.reason === "FORBIDDEN") {
    return <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="settings" title={title} lead={lead}>
      <ProviderReadState locale={locale} state="forbidden" retryHref={`/${locale}/sous-traitant/parametres${space.selectedQuery}`} reason={notif.reason} />
    </ProviderAppShell>;
  }
  const notificationsLoaded = notif.status === "success";
  if (!notificationsLoaded) {
    return (
      <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="settings" title={title} lead={lead} kicker={locale === "ar" ? "فضاء المقاول من الباطن" : "Espace sous-traitant"}>
        <ProviderReadState
          locale={locale}
          state="unavailable"
          retryHref={`/${locale}/sous-traitant/parametres${space.selectedQuery}`}
          unavailableMessage={locale === "ar" ? "تعذر تحميل التفضيلات. أعيدوا المحاولة." : "Impossible de charger les préférences. Réessayez."}
          reason={notif.status === "error" ? notif.reason : undefined}
        />
      </ProviderAppShell>
    );
  }
  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations} selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="settings"
      title={title}
      lead={lead}
    >
      <ProviderSettingsBoard
        creditsOpen={isLaunchFeatureOpen("CREDITS", await loadLaunchFeatureEnv())}
        locale={locale}
        query={space.selectedQuery}
        notifications={notificationsLoaded ? notif.dashboard : null}
        notificationsUnavailable={!notificationsLoaded}
      />
    </ProviderAppShell>
  );
}
