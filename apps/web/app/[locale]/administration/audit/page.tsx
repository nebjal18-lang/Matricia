import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { auditActionLabel, auditActorLabel, auditPageHref, auditResourceLabel, parseAuditQuery } from "@/modules/admin/data/audit/model";
import { loadAdminAuditEvents } from "@/modules/admin/data/audit/repository";
import { adminAccessIssueFromReason } from "@/modules/admin/data/spaces/access-issue";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { AdminAppShell } from "@/modules/admin/ui/admin-app-shell";
import { hasPlatformRole, loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export const dynamic = "force-dynamic";

/** Rôles autorisés par la politique RLS `audit_events_central_read`. */
const AUDIT_READER_ROLES = ["SUPER_ADMIN", "MATRICIA_ADMIN", "COMPLIANCE_MANAGER", "FINANCE_MANAGER", "DISPUTE_MANAGER", "READ_ONLY_AUDITOR"] as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: locale === "ar" ? "سجل التدقيق" : "Journal d’audit" };
}

export default async function AdminAuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; action?: string; resource?: string; organizationId?: string }>;
}) {
  const [{ locale }, raw] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const fr = locale !== "ar";
  const query = parseAuditQuery(raw);
  const selfPath = auditPageHref(locale, query, query.page);
  const space = await resolveAdminSpace({ locale, organizationId: raw.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: selfPath }));
  const access = await loadMyPlatformAccess();
  if (access.status === "error" && access.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: selfPath }));
  const issue = access.status === "error"
    ? adminAccessIssueFromReason(access.reason)
    : !hasPlatformRole(access.roles, AUDIT_READER_ROLES)
      ? "ROLE_MISSING"
      : !access.requirementSatisfied
        ? "MFA_REQUIRED"
        : null;
  const result = issue ? null : await loadAdminAuditEvents(query);
  const alternate = fr ? "ar" : "fr";

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="settings"
      alternateHref={auditPageHref(alternate, query, query.page)}
      title={fr ? "Journal d’audit" : "سجل التدقيق"}
      lead={fr ? "Toutes les actions sensibles, de la plus récente à la plus ancienne. Lecture seule : ce journal ne peut pas être modifié." : "كل الإجراءات الحساسة من الأحدث إلى الأقدم. قراءة فقط: لا يمكن تعديل هذا السجل."}
    >
      <div className="client-page">
        {issue || result?.status === "error" ? (
          <AdminAccessIssue
            locale={locale}
            kind={issue ?? adminAccessIssueFromReason(result?.status === "error" ? result.reason : null)}
            retryHref={selfPath}
            requiredRole={fr ? "Administrateur, conformité, finance, litiges ou auditeur" : "مسؤول أو امتثال أو مالية أو نزاعات أو مدقق"}
          />
        ) : result?.status === "success" ? (
          <>
            <form method="get" className="client-card admin-audit-filters mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto]">
              <label className="grid gap-1 text-sm">
                {fr ? "Action contient" : "الإجراء يحتوي"}
                <input name="action" defaultValue={query.action} maxLength={80} className="min-h-11 rounded-md border px-3" />
              </label>
              <label className="grid gap-1 text-sm">
                {fr ? "Type de ressource contient" : "نوع المورد يحتوي"}
                <input name="resource" defaultValue={query.resource} maxLength={80} className="min-h-11 rounded-md border px-3" />
              </label>
              <button type="submit" className="admin-primary-cta self-end">{fr ? "Filtrer" : "تصفية"}</button>
            </form>
            {result.rows.length === 0 ? (
              <p className="client-card p-4">{fr ? "Aucune action ne correspond à ces filtres." : "لا يوجد إجراء يطابق هذه المرشحات."}</p>
            ) : (
              <div className="client-card overflow-x-auto" role="region" aria-label={fr ? "Actions auditées" : "الإجراءات المدققة"} tabIndex={0}>
                <table className="admin-table w-full text-sm">
                  <thead>
                    <tr>
                      <th scope="col">{fr ? "Date" : "التاريخ"}</th>
                      <th scope="col">{fr ? "Action" : "الإجراء"}</th>
                      <th scope="col">{fr ? "Ressource" : "المورد"}</th>
                      <th scope="col">{fr ? "Auteur" : "المنفّذ"}</th>
                      <th scope="col">{fr ? "Organisation" : "المؤسسة"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((row) => (
                      <tr key={row.id}>
                        <td>{formatDateTimeCasablanca(row.occurred_at, locale)}</td>
                        <td>{auditActionLabel(row.action, locale)}<small dir="ltr">{row.action}</small></td>
                        <td>{auditResourceLabel(row.resource_type, locale)}<small dir="ltr">{row.resource_type}</small></td>
                        <td>{auditActorLabel(row.actor_type, locale)}</td>
                        <td>
                          {row.organization_id ? (
                            <Link href={`/${locale}/administration/entreprises/${row.organization_id}`}>{fr ? "Voir la fiche" : "عرض البطاقة"}</Link>
                          ) : (fr ? "Plateforme" : "المنصة")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <nav className="mt-4 flex gap-4" aria-label={fr ? "Pages du journal" : "صفحات السجل"}>
              {query.page > 1 ? <Link href={auditPageHref(locale, query, query.page - 1)}>{fr ? "Page précédente" : "الصفحة السابقة"}</Link> : null}
              <span>{fr ? `Page ${query.page}` : `الصفحة ${query.page}`}</span>
              {result.hasMore ? <Link href={auditPageHref(locale, query, query.page + 1)}>{fr ? "Page suivante" : "الصفحة التالية"}</Link> : null}
            </nav>
          </>
        ) : null}
      </div>
    </AdminAppShell>
  );
}
