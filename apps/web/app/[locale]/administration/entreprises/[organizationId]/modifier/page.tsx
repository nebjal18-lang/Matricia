import {randomUUID} from "node:crypto";
import {getSupabaseServerClient} from "@/modules/shared/lib/supabase/server";
import {CanonicalOrganizationIdentityPanel} from "@/modules/admin/screens/organization-identity/panel";
import {organizationIdentityContextSchema} from "@/modules/admin/screens/organization-identity/model";
import { IdCard } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { loadAdminOrganizationFiche } from "@/modules/admin/data/supervision/repository";
import { EditOrganizationForm } from "@/modules/admin/screens/spaces/org-forms";
import { AdminAppShell, AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { isDemoOnlyRecordId } from "@/modules/admin/data/spaces/demo-records";
import { DemoRecordNotice } from "@/modules/admin/screens/spaces/demo-record-notice";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function AdminEnterpriseEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale, organizationId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveAdminSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/administration/entreprises/${organizationId}/modifier` }));
  const result = await loadAdminOrganizationFiche(organizationId);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/entreprises/${organizationId}/modifier` }));
  if (result.status === "error" && result.reason === "NOT_FOUND") notFound();
  const c = adminCopy(locale);
  const alternate = locale === "fr" ? "ar" : "fr";
  const org = result.status === "success" ? result.value.organization : null;
  const identityResponse=org?await(await getSupabaseServerClient()).rpc("get_admin_organization_identity_edit_context_v1",{p_organization_id:org.id}):null;
  const identityContext=organizationIdentityContextSchema.safeParse(identityResponse?.data);
  // P0002: the database has no such company, so an example row has nothing to edit.
  if (identityResponse?.error?.code === "P0002" && isDemoOnlyRecordId(organizationId)) return <DemoRecordNotice locale={locale} active="actors" path={`entreprises/${organizationId}/modifier`} backPath="entreprises" />;

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="actors"
      actorCurrent="orgs"
      searchAction={`/${locale}/administration/entreprises`}
      searchPlaceholder={c.searchList}
      alternateHref={`/${alternate}/administration/entreprises/${organizationId}/modifier${space.selectedQuery}`}
      crumb={<AdminCrumb locale={locale} query={space.selectedQuery} organizationName={org?.display_name} current={c.edit} />}
      title={c.editOrg}
      lead={c.editLead}
    >
      {result.status === "error" || !org ? (
        <div className="client-page">
          <WorkspaceFailure locale={locale} reason={result.status === "error" && result.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE"} returnPath={`/${locale}/administration/entreprises/${organizationId}/modifier${space.selectedQuery}`} />
        </div>
      ) : (
        <div className="client-page client-stack">
          <EditOrganizationForm idempotencyKey={randomUUID()}
            locale={locale}
            query={space.selectedQuery}
            organizationId={org.id}
            displayName={org.display_name}
            legalName={org.legal_name}
            status={org.status}
            details={org.administration_details}
            rowVersion={org.row_version}
            updatedAt={org.updated_at}
          />
          {identityContext.success && !identityResponse?.error ? (
            <CanonicalOrganizationIdentityPanel locale={locale} data={identityContext.data} requestKey={randomUUID()} />
          ) : (
            <WorkspaceEmpty
              Icon={IdCard}
              title={locale === "ar" ? "الهوية القانونية: للقراءة فقط" : "Identité juridique : lecture seule"}
              detail={locale === "ar" ? "يعدّلها مسؤول مركزي بعد التحقق المزدوج." : "Seul un administrateur central peut la modifier, après la double vérification."}
            />
          )}
        </div>
      )}
    </AdminAppShell>
  );
}
