import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { randomUUID } from "node:crypto";
import { loadTestAccounts } from "@/modules/shared/lib/load-test-accounts";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { adminAccessIssueFromReason } from "@/modules/admin/data/spaces/access-issue";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { canApplyAdminDemo,demoOrganizationFiche } from "@/modules/admin/data/spaces/demo-overlay";
import { buildOrganizationFicheTabs } from "@/modules/admin/data/spaces/organization-fiche-tabs";
import { adminStatusLabel } from "@/modules/admin/data/spaces/technical-labels";
import { loadAdminOrganizationFiche } from "@/modules/admin/data/supervision/repository";
import { OrganizationFicheBoard } from "@/modules/admin/screens/spaces/organization-fiche";
import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { AdminAppShell,AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function AdminEnterpriseFichePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; organizationId: string }>;
  searchParams: Promise<{ organizationId?: string;  }>;
}) {
  const [{ locale, organizationId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const selfPath = `/${locale}/administration/entreprises/${organizationId}`;
  const space = await resolveAdminSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: selfPath }));
  const result = await loadAdminOrganizationFiche(organizationId);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: selfPath }));
  if (result.status === "error" && result.reason === "NOT_FOUND" && !canApplyAdminDemo()) notFound();
  const demoFiche = result.status === "error" && canApplyAdminDemo() ? demoOrganizationFiche(organizationId) : null;
  const fiche = result.status === "success" ? result.value : demoFiche;
  if (!fiche && result.status === "error" && result.reason === "NOT_FOUND") notFound();
  const c = adminCopy(locale);
  const fr = locale !== "ar";
  const alternate = fr ? "ar" : "fr";
  const name = fiche?.organization.display_name ?? c.orgTitle;
  const tabs = fiche
    ? buildOrganizationFicheTabs(locale, space.selectedQuery, {
        organizationId,
        roleCodes: fiche.organization.role_codes ?? [],
        complianceCaseId: fiche.organization.client_compliance_snapshot?.case_id ?? null,
      })
    : [];
  const archiveHref = `${selfPath}/archiver${space.selectedQuery ? `${space.selectedQuery}&mode=disable` : "?mode=disable"}`;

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
      alternateHref={`/${alternate}/administration/entreprises/${organizationId}${space.selectedQuery}`}
      crumb={<AdminCrumb locale={locale} query={space.selectedQuery} organizationName={name} />}
      title={name}
      lead={fr ? "Ce qu’il reste à faire, son identité, son avancement et ses personnes." : "ما تبقى القيام به وهويتها وتقدمها وأشخاصها."}
      actions={
        fiche ? (
          <>
            <span className="client-status-chip" data-tone={statusTone(fiche.organization.status)}>{adminStatusLabel(fiche.organization.status, locale)}</span>
            <Link href={`${selfPath}/modifier${space.selectedQuery}`} className="admin-primary-cta">
              {c.edit}
            </Link>
            <Link href={archiveHref} className="admin-danger-cta">
              {c.disable}
            </Link>
          </>
        ) : null
      }
    >
      {!fiche ? (
        <div className="client-page">
          <AdminAccessIssue
            locale={locale}
            kind={adminAccessIssueFromReason(result.status === "error" ? result.reason : null)}
            retryHref={`${selfPath}${space.selectedQuery}`}
            requiredRole={fr ? "Administrateur Matricia" : "مسؤول ماتريسيا"}
          />
        </div>
      ) : (
        <>
          <nav className="client-tabs admin-fiche-tabs" aria-label={fr ? "Sections de la fiche" : "أقسام البطاقة"}>
            {tabs.map((tab) => (
              <Link key={tab.id} href={tab.href} data-active={tab.id === "synthese" ? "true" : undefined} aria-current={tab.id === "synthese" ? "page" : undefined}>
                {tab.label}
              </Link>
            ))}
          </nav>
          <OrganizationFicheBoard
              locale={locale}
              query={space.selectedQuery}
              fiche={fiche}
              testAccount={{ isTestAccount: (await loadTestAccounts()).ids.includes(organizationId), idempotencyKey: randomUUID() }}
            />
        </>
      )}
    </AdminAppShell>
  );
}
