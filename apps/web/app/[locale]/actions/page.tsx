import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { loadUserActionCenter } from "@/modules/shared/lib/action-center/repository";
import { loadMyPlatformAccess, hasPlatformRole } from "@/modules/shared/lib/account-security/platform-access";
import { PLATFORM_ADMIN_ROLES } from "@/modules/shared/lib/connected-space/workspace-landing";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { ActionsPanel } from "./actions-panel";
import { getActionCenterMessages } from "./messages";

export default async function ActionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const access = await loadMyPlatformAccess();
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/actions` }));
  if (access.status === "error") return <WorkspaceFailure locale={locale} reason={access.reason} returnPath={`/${locale}/actions`} />;
  const includeAdmin = hasPlatformRole(access.roles, PLATFORM_ADMIN_ROLES);
  if (includeAdmin && !access.requirementSatisfied) return <WorkspaceFailure locale={locale} reason="MFA_REQUIRED" returnPath={`/${locale}/actions`} />;
  const result = await loadUserActionCenter(locale, new Date().toISOString(), undefined, { includeAdmin });
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/actions` }));
  const m = getActionCenterMessages(locale);
  return <ConnectedAppShell locale={locale} currentPath={`/${locale}/actions`} title={m.title} lead={m.description} kicker={m.eyebrow} clientActive="actions" providerActive="home" franchiseActive="home">{result.status === "error" ? <WorkspaceFailure locale={locale} reason={result.reason} returnPath={`/${locale}/actions`} /> : <ActionsPanel center={result.value} locale={locale} m={m} />}</ConnectedAppShell>;
}

