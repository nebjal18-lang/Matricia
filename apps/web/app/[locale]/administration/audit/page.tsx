import type { Metadata } from "next";
import { notFound,redirect } from "next/navigation";
import { auditPageHref,parseAuditQuery } from "@/modules/admin/data/audit/model";
import { loadAdminAuditEvents } from "@/modules/admin/data/audit/repository";
import { adminAccessIssueFromReason } from "@/modules/admin/data/spaces/access-issue";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { AuditLog } from "@/modules/admin/screens/audit/audit-log";
import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { AdminAppShell } from "@/modules/admin/ui/admin-app-shell";
import { hasPlatformRole,loadMyPlatformAccess } from "@/modules/shared/lib/account-security/platform-access";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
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
          <AuditLog locale={locale} query={query} rows={result.rows} hasMore={result.hasMore} names={result.names} />
        ) : null}
      </div>
    </AdminAppShell>
  );
}
