import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { loadAdminOperationsDashboard } from "@/modules/admin/data/operations/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getAdminOperationsMessages } from "@/modules/admin/screens/operations/messages";
import { OperationsDashboard } from "@/modules/admin/screens/operations/operations-dashboard";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";

export default async function AdminOperationsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ type?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const messages = getAdminOperationsMessages(locale);
  const result = await loadAdminOperationsDashboard();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/operations` }));

  return (
    <AdminModulePage locale={locale} active="home" path="operations" title={messages.title} lead={messages.description}>
      <div className="client-page">
        {result.status === "error" ? (
          <WorkspaceFailure locale={locale} reason={result.reason === "MFA_REQUIRED" || result.reason === "FORBIDDEN" ? result.reason : "QUERY_FAILED"} returnPath={`/${locale}/administration/operations`} />
        ) : (
          <OperationsDashboard dashboard={result.value} locale={locale} messages={messages} signal={query.type === "DEAD_LETTER" || query.type === "OUTBOX" || query.type === "NOTIFICATION" ? query.type : undefined} />
        )}
      </div>
    </AdminModulePage>
  );
}
