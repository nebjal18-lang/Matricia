import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { adminAccessIssueFromReason } from "@/modules/admin/data/spaces/access-issue";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { applyDemoCatalogQuestionsWorkspace } from "@/modules/admin/data/spaces/demo-catalog-questions";
import { createServerRuleValidationRepository } from "@/modules/shared/lib/rule-validation/server-repository";
import { getRuleValidationMessages } from "@/modules/admin/screens/catalogue/validation/messages";
import { RuleValidationPanel } from "@/modules/admin/screens/catalogue/validation/rule-validation-panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { AdminStep1Gate } from "@/modules/admin/ui/admin-step1-gate";

export const dynamic = "force-dynamic";

function queryValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function RuleValidationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const messages = getRuleValidationMessages(locale);
  const selectedVersionId = queryValue(query.questionnaire);
  const repository = await createServerRuleValidationRepository();
  const result = await repository.loadWorkspace(selectedVersionId);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/catalogue/validation` }));
  const workspace = result.status === "success"
    ? applyDemoCatalogQuestionsWorkspace(result.value)
    : null;

  return (
    <AdminModulePage
      locale={locale}
      active="catalog"
      path="catalogue/validation"
      querySuffix={selectedVersionId ? `questionnaire=${encodeURIComponent(selectedVersionId)}` : undefined}
      title={messages.title}
      lead={messages.description}
    >
      <AdminStep1Gate locale={locale} current="validation" />
      {result.status === "error" ? (
        <AdminAccessIssue locale={locale} kind={adminAccessIssueFromReason(result.reason)} retryHref={`/${locale}/administration/catalogue/validation`} requiredRole={locale === "fr" ? "Gestionnaire du catalogue" : "مدير الدليل"} />
      ) : workspace ? (
        <RuleValidationPanel workspace={workspace} locale={locale} messages={messages} />
      ) : null}
    </AdminModulePage>
  );
}
