import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { adminAccessIssueFromReason } from "@/modules/admin/data/spaces/access-issue";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { loadPublicationDashboard } from "@/modules/shared/lib/catalogue-publications/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getPublicationMessages } from "@/modules/admin/screens/catalogue/publications/messages";
import { PublicationPanel } from "@/modules/admin/screens/catalogue/publications/publication-panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { AdminStep1Gate } from "@/modules/admin/ui/admin-step1-gate";

export const dynamic = "force-dynamic";

export default async function CataloguePublicationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const result = await loadPublicationDashboard();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/catalogue/publications` }));
  const messages = getPublicationMessages(locale);
  const commandIds = result.status === "success"
    ? Object.fromEntries(result.value.libraries.map((library) => [library.id, { idempotencyKey: randomUUID(), correlationId: randomUUID() }]))
    : {};
  return (
    <AdminModulePage locale={locale} active="catalog" path="catalogue/publications" title={messages.title} lead={messages.description}>
      <AdminStep1Gate locale={locale} current="publications" />
      {result.status === "error" ? (
        <AdminAccessIssue locale={locale} kind={adminAccessIssueFromReason(result.reason)} retryHref={`/${locale}/administration/catalogue/publications`} requiredRole={locale === "fr" ? "Gestionnaire du catalogue" : "مدير الدليل"} />
      ) : (
        <PublicationPanel locale={locale} dashboard={result.value} messages={messages} commandIds={commandIds} />
      )}
    </AdminModulePage>
  );
}
