import { isCatalogFixtureOrganizationName } from "@/modules/shared/module-hub-copy";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { AdminAppShell } from "@/modules/admin/ui/admin-app-shell";
import { SignaturePolicyForms } from "@/modules/admin/screens/signatures/forms";
import { governanceSchema,policyRoles } from "@/modules/admin/screens/signatures/model";
import { hasPlatformRole,loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { PLATFORM_ADMIN_ROLES } from "@/modules/shared/lib/connected-space/workspace-landing";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";

export default async function SignaturePoliciesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const access = await loadMyPlatformAccess();
  const ar = locale === "ar";
  const selfPath = `/${locale}/administration/signatures`;
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: selfPath }));
  // A verified platform role is required even to present the Administration shell.
  if (access.status === "error" || !hasPlatformRole(access.roles, PLATFORM_ADMIN_ROLES))
    return (
      <main dir={ar ? "rtl" : "ltr"} className="mx-auto max-w-3xl p-6">
        <WorkspaceFailure locale={locale} reason={access.status === "error" ? access.reason : "FORBIDDEN"} returnPath={selfPath} />
      </main>
    );
  const canRead = hasPlatformRole(access.roles, [...policyRoles, "READ_ONLY_AUDITOR"]);
  const shell = {
    locale,
    selectedQuery: "",
    selectedOrganizationId: null,
    userEmail: access.email,
    active: "settings" as const,
    alternateHref: `/${ar ? "fr" : "ar"}/administration/signatures`,
    title: ar ? "قواعد التوقيع" : "Règles de signature",
    lead: ar ? "حددوا كيفية توقيع العقود والملاحق وتفويضات الامتياز." : "Choisissez comment sont signés les contrats, les avenants et les mandats franchisés.",
  };
  if (!canRead || !access.requirementSatisfied)
    return (
      <AdminAppShell {...shell}>
        <WorkspaceFailure locale={locale} reason={!canRead ? "FORBIDDEN" : "MFA_REQUIRED"} returnPath={selfPath} />
      </AdminAppShell>
    );
  const result = await access.client.rpc("list_signature_policy_governance_v1");
  const parsed = governanceSchema.safeParse(result.data);
  const companies = result.error || !parsed.success ? null : await access.client.from("organizations").select("id,display_name").eq("status", "ACTIVE").order("display_name").limit(500);
  const issuers = new Set(parsed.success ? parsed.data.proposals.map((item) => item.issuer_organization_id) : []);
  // Test companies never appear in the choice; one that already issued a rule keeps its name.
  const organizations = (companies?.data ?? []).filter((item) => issuers.has(item.id) || !isCatalogFixtureOrganizationName(item.display_name)).map((item) => ({ id: item.id, name: actorOrganizationLabel(item.display_name, locale) }));
  return (
    <AdminAppShell {...shell}>
      <div className="client-page">
        {result.error || !parsed.success ? (
          <WorkspaceFailure locale={locale} reason={result.error ? "QUERY_FAILED" : "INVALID_RESPONSE"} returnPath={selfPath} />
        ) : (
          <>
            {!parsed.data.can_write ? <p className="client-access-note">{ar ? "يمكنكم القراءة فقط." : "Vous pouvez lire cette page, sans rien modifier."}</p> : null}
            <SignaturePolicyForms
              locale={locale}
              data={parsed.data}
              organizations={organizations}
              proposalKey={randomUUID()}
              simulationKey={randomUUID()}
              cancellationKeys={Object.fromEntries(parsed.data.local_envelopes.map((envelope) => [envelope.id, randomUUID()]))}
            />
          </>
        )}
      </div>
    </AdminAppShell>
  );
}
