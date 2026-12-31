import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { errorReasonLabel } from "@/modules/shared/lib/format/readable";
import Link from "@/modules/shared/ui/intent-link";
import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { z } from "zod";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { actorCopy } from "@/modules/admin/data/spaces/actors-copy";
import { listClientComplianceReviews } from "@/modules/admin/screens/conformite-clients/actions";
import { ComplianceDecisionForm } from "@/modules/admin/screens/conformite-clients/decision-form";
import {
CreateComplianceQuestionForm,
EvaluateComplianceForm,
ReviewComplianceResponseForm,
} from "@/modules/admin/screens/conformite-clients/workflow-forms";
import { getComplianceMessages } from "@/modules/admin/screens/conformite-clients/messages";
import { ComplianceDecisionBoard } from "@/modules/admin/screens/spaces/compliance-boards";
import { AdminAppShell,AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { isDemoOnlyRecordId } from "@/modules/admin/data/spaces/demo-records";
import { DemoRecordNotice } from "@/modules/admin/screens/spaces/demo-record-notice";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export default async function ClientComplianceDecisionPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; caseId: string }>;
  searchParams: Promise<{ organizationId?: string }>;
}) {
  const [{ locale, caseId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale) || !z.string().uuid().safeParse(caseId).success) notFound();
  // Example compliance files have no record in the database.
  if (isDemoOnlyRecordId(caseId)) return <DemoRecordNotice locale={locale} active="actors" path={`conformite-clients/${caseId}`} backPath="conformite-clients" />;
  const space = await resolveAdminSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/administration/conformite-clients/${caseId}` }));
  const result = await listClientComplianceReviews({caseId});
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/administration/conformite-clients/${caseId}` }));
  const a = actorCopy(locale);
  const messages = getComplianceMessages(locale);
  const alternate = locale === "ar" ? "fr" : "ar";
  const item = result.status === "success" ? result.cases.find((entry) => entry.id === caseId) : null;
  const listHref = `/${locale}/administration/conformite-clients${space.selectedQuery}`;

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="actors"
      actorCurrent="compliance"
      searchAction={`/${locale}/administration/conformite-clients`}
      searchPlaceholder={locale === "ar" ? "البحث عن عميل" : "Rechercher un client"}
      alternateHref={`/${alternate}/administration/conformite-clients/${caseId}${space.selectedQuery}`}
      crumb={<AdminCrumb locale={locale} query={space.selectedQuery} items={[{ href: listHref, label: a.complianceTitle }, { label: a.decisionTitle }]} />}
      title={a.decisionTitle}
      lead={a.decisionPageLead}
      kicker={item ? messages.statuses[item.status] : a.inInstruction}
      kickerTone={statusTone(item?.status ?? "PENDING")}
    >
      {result.status === "error" ? (
        <div className="client-page">
          <Alert variant="destructive">
            <AlertTitle>{result.reason === "FORBIDDEN" ? messages.forbiddenTitle : result.reason === "MFA_REQUIRED" ? messages.mfaTitle : messages.unavailableTitle}</AlertTitle>
            <AlertDescription>{errorReasonLabel(result.reason,locale)}</AlertDescription>
          </Alert>
          <Link className="admin-soft-cta" href={listHref}>{messages.backToList}</Link>
        </div>
      ) : item ? (
        <ComplianceDecisionBoard
          locale={locale}
          query={space.selectedQuery}
          item={item}
          form={<ComplianceDecisionForm complianceCaseId={item.id} locale={locale} idempotencyKey={randomUUID()} messages={messages} />}
          evaluation={<EvaluateComplianceForm complianceCaseId={item.id} idempotencyKey={randomUUID()} locale={locale} messages={messages} />}
          questionForms={Object.fromEntries(
            item.anomalies
              .filter((anomaly) => anomaly.status === "OPEN")
              .map((anomaly) => [
                anomaly.id,
                <CreateComplianceQuestionForm key={anomaly.id} anomalyId={anomaly.id} idempotencyKey={randomUUID()} requestAnchor={new Date().toISOString()} locale={locale} messages={messages} />,
              ]),
          )}
          responseForms={Object.fromEntries(
            item.questions
              .filter((question) => question.status === "ANSWERED")
              .map((question) => [question.id, <ReviewComplianceResponseForm key={question.id} questionId={question.id} idempotencyKey={randomUUID()} locale={locale} messages={messages} />]),
          )}
        />
      ) : (
        <div className="client-page">
          <Alert>
            <AlertTitle>{messages.missingCaseTitle}</AlertTitle>
            <AlertDescription>{messages.missingCaseDescription}</AlertDescription>
          </Alert>
          <Link className="admin-soft-cta" href={listHref}>{messages.backToList}</Link>
        </div>
      )}
    </AdminAppShell>
  );
}
