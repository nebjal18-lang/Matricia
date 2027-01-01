import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { classifyAuthReadFailure } from "@/modules/shared/lib/auth/read-failure";
import { translateLocalPath } from "@/modules/shared/lib/auth/workspace-navigation";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound, redirect } from "next/navigation";
import { Pencil,Building2 } from "lucide-react";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Button } from "@/modules/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/modules/shared/ui/card";
import { getDictionary } from "@/modules/shared/lib/i18n/dictionaries";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { resolveConnectedSpace } from "@/modules/shared/lib/account-security/connected-space";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { CompanyBoard, CompanySetup } from "@/modules/client/screens/spaces/boards";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { listOrganizationRoles } from "@/app/[locale]/organisation/roles/actions";
import { getRoleMessages } from "@/app/[locale]/organisation/roles/messages";
import { listClientOnboarding } from "@/modules/client/screens/onboarding/actions";
import { toCompanyFile } from "@/modules/client/data/spaces/company-view";
import { OrganizationForm } from "./organization-form";
import { organizationReturnPath } from "./return-path";

export default async function OrganizationPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ role?: string; organizationId?: string; next?: string }> }) {
  const { locale } = await params;
  const query = await searchParams;
  if (!isLocale(locale)) notFound();
  const returnTo = organizationReturnPath(locale, query.next);
  const selfParams = new URLSearchParams();
  if (query.role === "fournisseur" || query.role === "franchise") selfParams.set("role", query.role);
  if (returnTo) selfParams.set("next", returnTo);
  if (query.organizationId) selfParams.set("organizationId", query.organizationId);
  const selfHref = `/${locale}/organisation${selfParams.size ? `?${selfParams}` : ""}`;
  const supabase = await getSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  const authFailure = classifyAuthReadFailure(authError);
  if (authFailure === "UNAVAILABLE") return <main className="client-page"><WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={selfHref} supportReference="ORGANIZATION_IDENTITY" /></main>;
  if (authFailure === "UNAUTHENTICATED" || !user) redirect(connexionHref(locale, { next: selfHref }));
  const messages = getDictionary(locale).organization;
  const alternate = locale === "fr" ? "ar" : "fr";
  const defaultRole = query.role === "fournisseur" ? "PROVIDER_OWNER" : query.role === "franchise" ? "FRANCHISE_OWNER" : "CLIENT_OWNER";
  const languageParams = new URLSearchParams(selfParams);
  if (returnTo) languageParams.set("next", translateLocalPath(returnTo, locale, alternate));
  const roleQuery = languageParams.size ? `?${languageParams}` : "";
  if (query.role === "fournisseur" || query.role === "franchise") {
    return (
      <main className="min-h-dvh bg-muted/40 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto w-full max-w-2xl space-y-5">
          <nav aria-label={messages.backToDashboard} className="flex flex-wrap items-center justify-between gap-3">
            <Button asChild variant="ghost"><Link href={`/${locale}/tableau-de-bord`}>{messages.backToDashboard}</Link></Button>
            <Link href={`/${alternate}/organisation${roleQuery}`} hrefLang={alternate} className="rounded-md px-3 py-2 text-sm font-medium text-primary">{messages.language}</Link>
          </nav>
          <Card className="shadow-xl">
            <CardHeader className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{messages.eyebrow}</p>
              <CardTitle className="text-2xl sm:text-3xl">{messages.title}</CardTitle>
              <CardDescription className="leading-6">{messages.description}</CardDescription>
            </CardHeader>
            <CardContent><p className="mb-4"><Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/organisation/rattachements`}>{locale==="fr"?"Rejoindre une entreprise existante":"الانضمام إلى مؤسسة موجودة"}</Link></p><OrganizationForm locale={locale} idempotencyKey={randomUUID()} defaultRole={defaultRole} returnTo={returnTo} fixedRole /></CardContent>
          </Card>
        </div>
      </main>
    );
  }
  const space = await resolveConnectedSpace({ locale, ...(query.organizationId !== undefined && { organizationId: query.organizationId }) });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: selfHref }));
  const c = spaceCopy(locale);
  const roles = space.selectedOrganizationId ? await listOrganizationRoles() : null;
  const selectedRoles = roles?.status === "success"
    ? roles.organizations.find((organization) => organization.id === space.selectedOrganizationId)?.currentRoles ?? []
    : [];
  const isClient = selectedRoles.some((role) => role.startsWith("CLIENT_"));
  // Same rule as the database: only the owner and administrators read and complete the legal file.
  const managesFile = selectedRoles.some((role) => role === "CLIENT_OWNER" || role === "CLIENT_ADMIN");
  const profileHref = isClient ? `/${locale}/client/onboarding${space.selectedQuery}` : undefined;
  const onboarding = managesFile ? await listClientOnboarding(locale) : null;
  const record = onboarding?.status === "success" ? onboarding.organizations.find((organization) => organization.id === space.selectedOrganizationId) : undefined;
  const file = record ? toCompanyFile(record) : managesFile ? "unavailable" as const : isClient ? "restricted" as const : "none" as const;
  const roleMessages = getRoleMessages(locale);
  const members = roles?.status === "success"
    ? roles.memberships
      .filter((membership) => membership.organizationId === space.selectedOrganizationId && membership.status !== "REVOKED")
      .sort((a, b) => Number(b.isCurrentUser) - Number(a.isCurrentUser))
      .map((membership) => ({ id: membership.id, isCurrentUser: membership.isCurrentUser, active: membership.status === "ACTIVE", status: roleMessages.membershipStatuses[membership.status], roles: membership.roles.map((role) => roleMessages.roles[role]) }))
    : null;
  const languageHrefs = { [locale]: selfHref, [alternate]: translateLocalPath(selfHref, locale, alternate) } as Record<"fr" | "ar", string>;
  return (
    <ConnectedAppShell
      locale={locale}
      {...(query.organizationId !== undefined && { organizationId: query.organizationId })}
      currentPath={selfHref}
      title={c.orgTitle}
      lead={space.selectedOrganizationId ? c.orgLead : c.orgSetupLead}
      kicker={c.kicker}
      actions={space.selectedOrganizationId && profileHref ? <Link href={profileHref} className="client-cta"><Pencil className="size-4" aria-hidden />{c.editInfo}</Link> : undefined}
      clientActive="company"
      providerActive="company"
      franchiseActive="governance"
    >
      {!space.selectedOrganizationId ? (
        <CompanySetup locale={locale}>
          <OrganizationForm locale={locale} idempotencyKey={randomUUID()} defaultRole={defaultRole} returnTo={returnTo} fixedRole />
        </CompanySetup>
      ) : space.organizationName ? (
        <>
          <nav className="client-section-tabs" aria-label={locale === "fr" ? "Rubriques de Mon entreprise" : "أقسام مؤسستي"}>
            <Link href={selfHref} aria-current="page" data-active="true">{locale === "fr" ? "Profil et personnes" : "الملف والأشخاص"}</Link>
            <Link href={`/${locale}/organisation/approbations${space.selectedQuery}`}>{locale === "fr" ? "Règles d’approbation" : "قواعد الموافقة"}</Link>
            <Link href={`/${locale}/organisation/rattachements${space.selectedQuery}`}>{locale === "fr" ? "Rattachements" : "الانتماءات"}</Link>
            <Link href={`/${locale}/securite/compte${space.selectedQuery}`}>{locale === "fr" ? "Sécurité" : "الأمان"}</Link>
          </nav>
          {roles?.status === "error" ? <WorkspaceFailure locale={locale} reason={roles.reason === "UNAUTHENTICATED" ? "UNAUTHENTICATED" : "QUERY_FAILED"} returnPath={selfHref} supportReference="ORGANIZATION_ROLES" /> : null}
          <CompanyBoard locale={locale} query={space.selectedQuery} organizationName={space.organizationName} file={file} profileHref={profileHref} members={members} userEmail={space.userEmail} languageHrefs={languageHrefs}>
          <WorkspaceDisclosure className="client-ops" id="creer-autre" Icon={Building2} tone="peach" title={c.createAnotherBusiness} detail={locale === "ar" ? "شركة أخرى، بملفاتها الخاصة." : "Une autre société, avec ses propres dossiers."}>
            <OrganizationForm locale={locale} idempotencyKey={randomUUID()} defaultRole={defaultRole} returnTo={returnTo} />
          </WorkspaceDisclosure>
          </CompanyBoard>
        </>
      ) : (
        <main className="client-page"><WorkspaceFailure locale={locale} reason="QUERY_FAILED" returnPath={selfHref} supportReference="ORGANIZATION_PROFILE" /></main>
      )}
    </ConnectedAppShell>
  );
}
