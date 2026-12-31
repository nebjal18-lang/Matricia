import { humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { Building2,CalendarClock,FileText,History,IdCard,ListChecks,MessageSquare,Send,ShieldCheck } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { buttonVariants } from "@/modules/shared/ui/button";
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from "@/modules/shared/ui/card";
import { isLocale,type Locale } from "@/modules/shared/lib/i18n/locale";
import { cn } from "@/modules/shared/lib/utils";
import { listClientOnboarding,type ClientOnboardingOrganization,type ComplianceStatus } from "@/modules/client/screens/onboarding/actions";
import { formatVersionMessage,getClientOnboardingMessages,type ClientOnboardingMessages } from "@/modules/client/screens/onboarding/messages";
import { ClientProfileForm } from "@/modules/client/screens/onboarding/profile-form";
import { ClientDocumentUploadForm } from "@/modules/client/screens/onboarding/document-upload-form";
import { SubmitComplianceForm } from "@/modules/client/screens/onboarding/submit-form";
import { ClientQuestionResponseForm } from "@/modules/client/screens/onboarding/question-response-form";
import { onboardingProgressIndex } from "@/modules/client/screens/onboarding/progress";
import { complianceSteps } from "@/modules/client/screens/onboarding/checklist";
import { ComplianceChecklist } from "@/modules/client/screens/onboarding/checklist-view";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { OrganizationIdentityBlock } from "@/modules/shared/ui/organization-identity";

const editableStatuses = new Set<ComplianceStatus>(["PROFILE_IN_PROGRESS", "DOCUMENTS_REQUIRED", "QUESTION_REQUIRED", "REJECTED"]);
const submittableStatuses = new Set<ComplianceStatus>(["PROFILE_IN_PROGRESS", "DOCUMENTS_REQUIRED"]);

function dateLabel(value: string | null, locale: Locale): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return casablancaDateFormat(locale === "fr" ? "fr-MA" : "ar-MA", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function Progress({
  organizationId,
  status,
  trialStatus,
  locale,
  messages,
}: {
  organizationId: string;
  status: ComplianceStatus | null;
  trialStatus?: "TRIAL_ACTIVE" | "TRIAL_EXPIRED" | null;
  locale: Locale;
  messages: ClientOnboardingMessages;
}) {
  const current = onboardingProgressIndex(status, trialStatus);
  return (
    <section aria-labelledby={`progress-${organizationId}`} className="space-y-3">
      <h3 id={`progress-${organizationId}`} className="font-semibold">
        {messages.progressTitle}
      </h3>
      <ol className="grid gap-2 text-sm sm:grid-cols-5">
        {messages.progress.map((label, index) => (
          <li
            key={label}
            aria-current={index === current ? "step" : undefined}
            className={cn("rounded-lg border p-3", index <= current ? "border-primary/40 bg-primary/5 text-foreground" : "bg-muted/30 text-muted-foreground")}
          >
            <span className="font-semibold" aria-hidden="true">
              {new Intl.NumberFormat(locale === "fr" ? "fr-MA" : "ar-MA").format(index + 1)}.{" "}
            </span>
            {label}
          </li>
        ))}
      </ol>
    </section>
  );
}

function OrganizationOnboarding({ organization, locale, messages }: { organization: ClientOnboardingOrganization; locale: Locale; messages: ClientOnboardingMessages }) {
  const ar = locale === "ar";
  const complianceCase = organization.complianceCase;
  const editable = !complianceCase || editableStatuses.has(complianceCase.status);
  const canSubmit = Boolean(complianceCase?.currentProfileVersion && submittableStatuses.has(complianceCase.status));
  const documentsReady = organization.requiredDocuments.filter((item) => item.state === "IN_REVIEW" || item.state === "VERIFIED").length;
  const steps = complianceSteps({ status: complianceCase?.status ?? null, profileVersion: complianceCase?.currentProfileVersion ?? null, evidence: organization.evidence, documentsReady: organization.requiredDocuments.length > 0 && documentsReady === organization.requiredDocuments.length });
  const active = (id: string) => steps.some((step) => step.id === id && (step.state === "current" || step.state === "attention"));
  const done = steps.filter((step) => step.state === "done").length;
  return (
    <article className="client-stack" aria-labelledby={`organization-${organization.id}`}>
      <h2 id={`organization-${organization.id}`} className="sr-only">
        {organization.displayName}
      </h2>
      <WorkspaceFigures
        title={organization.displayName}
        items={[
          {
            id: "case",
            label: messages.caseStatus,
            value: complianceCase ? messages.statuses[complianceCase.status] : ar ? "لم يبدأ" : "À commencer",
            tone: complianceCase?.status === "VERIFIED" ? "mint" : "violet",
            Icon: ShieldCheck,
          },
          {
            id: "steps",
            label: ar ? "الخطوات المنجزة" : "Étapes terminées",
            value: (
              <bdi dir="ltr">
                {done} / {steps.length}
              </bdi>
            ),
            tone: "peach",
            Icon: ListChecks,
          },
          {
            id: "documents",
            label: messages.checklistSteps.documents.title,
            value: organization.requiredDocuments.length ? (
              <bdi dir="ltr">
                {documentsReady} / {organization.requiredDocuments.length}
              </bdi>
            ) : (
              <bdi>{organization.evidence.length}</bdi>
            ),
            tone: "coral",
            Icon: FileText,
            href: `#evidence-${organization.id}`,
          },
          {
            id: "trial",
            label: messages.trialTitle,
            value: organization.trial ? messages.trialStatuses[organization.trial.status] : ar ? "لم تبدأ" : "Pas commencé",
            ...(organization.trial ? { note: `${messages.trialEnds} : ${dateLabel(organization.trial.endsAt, locale) ?? messages.unavailable}` } : {}),
            tone: "mint",
            Icon: CalendarClock,
          },
        ]}
      />
      {complianceCase?.decisionReasonPublic ? (
        <p role="status" className="client-access-note">
          <strong>{messages.reason} : </strong>
          {complianceCase.decisionReasonPublic}
        </p>
      ) : null}
      {complianceCase?.status === "REJECTED" ? (
        <p role="alert" className="client-access-note">
          {messages.validationResultRejected}
        </p>
      ) : null}
      <ComplianceChecklist
        organizationId={organization.id}
        steps={steps}
        messages={messages}
        locale={locale}
        hrefs={{
          profile: `#profile-${organization.id}`,
          documents: `#evidence-${organization.id}`,
          submit: canSubmit ? `#submit-${organization.id}` : `#profile-${organization.id}`,
          ...(organization.questions.length > 0 || organization.anomalies.length > 0 ? { decision: `#questions-${organization.id}` } : {}),
        }}
      />

      {organization.anomalies.length > 0 || organization.questions.length > 0 ? (
        <section aria-labelledby={`questions-${organization.id}`} className="client-card">
          <WorkspaceHeading id={`questions-${organization.id}`} Icon={MessageSquare} tone="coral" title={messages.questionsTitle} detail={messages.questionsDescription} />
          {organization.anomalies.length > 0 ? (
            <ul className="grid gap-3">
              {organization.anomalies.map((anomaly, index) => (
                <li key={`${anomaly.createdAt}-${index}`} className="flex flex-col gap-2 rounded-lg border p-4 text-sm sm:flex-row sm:items-start sm:justify-between">
                  <p className="break-words">{anomaly.message}</p>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <span className="client-status-chip" data-tone="sky">
                      {messages.anomalySeverities[anomaly.severity]}
                    </span>
                    <span className="client-status-chip" data-tone="sky">
                      {messages.anomalyStatuses[anomaly.status]}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
          {organization.questions.map((question) => (
            <article key={question.id} className="space-y-4 rounded-xl border bg-muted/20 p-4" aria-labelledby={`question-${question.id}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 id={`question-${question.id}`} className="max-w-3xl break-words font-semibold">
                  {question.text}
                </h3>
                <span className="client-status-chip" data-tone="sky">
                  {messages.questionStatuses[question.status]}
                </span>
              </div>
              <dl className="ws-lines">
                <div>
                  <dt>{messages.questionDue}</dt>
                  <dd>
                    <time dateTime={question.dueAt}>{dateLabel(question.dueAt, locale) ?? messages.unavailable}</time>
                  </dd>
                </div>
                {question.expectedDocumentType ? (
                  <div>
                    <dt>{messages.questionExpectedDocument}</dt>
                    <dd className="break-words">{messages.evidenceTypes[question.expectedDocumentType as keyof typeof messages.evidenceTypes] ?? question.expectedDocumentType}</dd>
                  </div>
                ) : null}
                {question.latestResponseVersion ? (
                  <div>
                    <dt>{messages.questionLatestResponse}</dt>
                    <dd>{formatVersionMessage(messages.questionResponseVersion, question.latestResponseVersion)}</dd>
                  </div>
                ) : null}
              </dl>
              {question.status === "OPEN" || question.status === "ANSWERED" ? (
                <ClientQuestionResponseForm questionId={question.id} locale={locale} idempotencyKey={randomUUID()} messages={messages} />
              ) : null}
            </article>
          ))}
        </section>
      ) : null}

      <WorkspaceDisclosure
        id={`profile-${organization.id}`}
        Icon={Building2}
        title={messages.profileTitle}
        detail={editable ? messages.profileDescription : messages.lockedProfile}
        open={editable && active("profile")}
      >
        {editable ? (
          <ClientProfileForm
            organizationId={organization.id}
            locale={locale}
            idempotencyKey={randomUUID()}
            profile={organization.latestProfile?.data ?? null}
            messages={messages}
            iceMissing={!organization.ice}
          />
        ) : (
          <p className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">{messages.lockedProfile}</p>
        )}
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        id={`evidence-${organization.id}`}
        Icon={FileText}
        tone="coral"
        title={messages.evidenceTitle}
        detail={
          organization.requiredDocuments.length > 0 && documentsReady === organization.requiredDocuments.length
            ? messages.requiredDocumentsAllReady
            : ar
              ? "الوثائق المطلوبة وحالتها."
              : "Les pièces demandées et leur état."
        }
        open={active("documents")}
      >
        <div className="client-stack">
          {complianceCase && organization.requiredDocuments.length > 0 ? (
            <section aria-label={messages.requiredDocumentsTitle}>
              <h3>{messages.requiredDocumentsTitle}</h3>
              <ul className="client-feed">
                {organization.requiredDocuments.map((item) => {
                  const ready = item.state === "IN_REVIEW" || item.state === "VERIFIED";
                  return (
                    <li key={item.type}>
                      <span>
                        <strong>{messages.evidenceTypes[item.type]}</strong>
                        {item.state === "EXPIRED" && item.expiresOn ? <small>{messages.requiredDocumentsExpiredOn} {humanizeIsoDatesInText(item.expiresOn, locale)}</small> : null}
                      </span>
                      <span className="client-status-chip" data-tone={ready ? "mint" : "coral"}>{messages.requiredDocumentStates[item.state]}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : organization.evidence.length > 0 ? (
            <ul className="client-feed">
              {organization.evidence.map((item) => (
                <li key={item.type}>
                  <span><strong>{messages.evidenceTypes[item.type]}</strong></span>
                  <span className="client-status-chip" data-tone={item.status === "REJECTED" ? "coral" : "mint"}>{messages.evidenceStatuses[item.status]}</span>
                </li>
              ))}
            </ul>
          ) : organization.documents.length === 0 ? <p>{messages.evidenceEmpty}</p> : null}
          {organization.documents.length > 0 ? (
            <section aria-label={ar ? "الوثائق المرسلة" : "Documents envoyés"}>
              <h3>{ar ? "الوثائق المرسلة" : "Documents envoyés"}</h3>
              <ul className="client-feed">
                {organization.documents.map((document) => (
                  <li key={`${document.type}-${document.version}`}>
                    <span>
                      <strong>{messages.evidenceTypes[document.type]}</strong>
                      <small>
                        <bdi>{document.originalFileName}</bdi>
                        {document.issuer ? ` · ${document.issuer}` : ""}
                        {document.issuedOn ? ` · ${readableDate(document.issuedOn, locale)}` : ""}
                        {document.expiresOn ? ` · ${messages.documentExpiresOn} : ${readableDate(document.expiresOn, locale)}` : ""}
                      </small>
                      {document.rejectionReasonPublic ? <small role="status">{messages.reason} : {document.rejectionReasonPublic}</small> : null}
                    </span>
                    <span className="client-status-chip" data-tone={document.rejectionReasonPublic ? "coral" : document.status === "VERIFIED" ? "mint" : "sky"}>{messages.documentStatuses[document.status]}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {complianceCase && editable ? (
            <div className="ws-panel client-stack">
              <h3>{messages.documentUploadTitle}</h3>
              <ClientDocumentUploadForm complianceCaseId={complianceCase.id} locale={locale} idempotencyKey={randomUUID()} messages={messages} />
            </div>
          ) : null}
        </div>
      </WorkspaceDisclosure>

      {canSubmit && complianceCase ? (
        <section aria-labelledby={`submit-${organization.id}`} className="client-card">
          <WorkspaceHeading id={`submit-${organization.id}`} Icon={Send} tone="mint" title={messages.submitTitle} detail={messages.submitDescription} />
          <SubmitComplianceForm complianceCaseId={complianceCase.id} locale={locale} idempotencyKey={randomUUID()} messages={messages} />
        </section>
      ) : null}

      <WorkspaceDisclosure
        id={`passport-${organization.id}`}
        Icon={IdCard}
        tone="peach"
        title={messages.passportTitle}
        detail={organization.iceVerificationStatus ? `${messages.ice} : ${messages.identifierStatuses[organization.iceVerificationStatus]}` : organization.legalName}
      >
        {organization.latestProfile?.data ? (
          <OrganizationIdentityBlock
            locale={locale}
            idPrefix={`client-onboarding-${organization.id}`}
            identity={{
              legalName: organization.legalName,
              displayName: organization.displayName,
              countryCode: organization.latestProfile.data.registered_address?.country_code ?? "MA",
              legalForm: organization.latestProfile.data.legal_form,
              incorporationDate: organization.latestProfile.data.incorporation_date,
              activity: organization.latestProfile.data.activity,
              sector: organization.latestProfile.data.sector,
              registeredCity: organization.latestProfile.data.registered_city,
              registeredAddress: organization.latestProfile.data.registered_address
                ? { ...organization.latestProfile.data.registered_address, postal_code: organization.latestProfile.data.registered_address.postal_code ?? null }
                : null,
              identifiers: {
                ICE: organization.ice,
                IF: organization.latestProfile.data.if_number,
                RC: organization.latestProfile.data.rc_number,
              },
              representative: organization.latestProfile.data.representative,
            }}
          />
        ) : (
          <dl className="ws-lines">
            <div>
              <dt>{messages.legalName}</dt>
              <dd>{organization.legalName}</dd>
            </div>
            <div>
              <dt>{messages.tradeName}</dt>
              <dd>{organization.displayName}</dd>
            </div>
            <div>
              <dt>{messages.organizationStatus}</dt>
              <dd>{messages.organizationStatuses[organization.organizationStatus]}</dd>
            </div>
            <div>
              <dt>{messages.ice}</dt>
              <dd dir="ltr">
                <span className="break-all">{organization.ice ?? messages.iceUnknown}</span>
              </dd>
            </div>
          </dl>
        )}
      </WorkspaceDisclosure>

      <WorkspaceDisclosure
        id={`case-${organization.id}`}
        Icon={History}
        title={messages.caseHistory}
        detail={complianceCase ? `${messages.updated} : ${dateLabel(complianceCase.updatedAt, locale) ?? messages.unavailable}` : messages.noCase}
      >
        <div className="client-stack">
          <Progress organizationId={organization.id} status={complianceCase?.status ?? null} trialStatus={organization.trial?.status ?? null} locale={locale} messages={messages} />
          {complianceCase ? (
            <dl className="ws-lines">
              <div>
                <dt>{messages.caseStatus}</dt>
                <dd>{messages.statuses[complianceCase.status]}</dd>
              </div>
              <div>
                <dt>{messages.version}</dt>
                <dd>{complianceCase.currentProfileVersion ?? messages.unavailable}</dd>
              </div>
              <div>
                <dt>{messages.updated}</dt>
                <dd>
                  <time dateTime={complianceCase.updatedAt}>{dateLabel(complianceCase.updatedAt, locale) ?? messages.unavailable}</time>
                </dd>
              </div>
              {complianceCase.submittedAt ? (
                <div>
                  <dt>{messages.submitted}</dt>
                  <dd>
                    <time dateTime={complianceCase.submittedAt}>{dateLabel(complianceCase.submittedAt, locale) ?? messages.unavailable}</time>
                  </dd>
                </div>
              ) : null}
            </dl>
          ) : (
            <p className="text-sm text-muted-foreground">{messages.noCase}</p>
          )}
        </div>
      </WorkspaceDisclosure>

      <section aria-labelledby={`trial-${organization.id}`} className="client-card">
        <WorkspaceHeading
          id={`trial-${organization.id}`}
          Icon={CalendarClock}
          tone="mint"
          title={messages.trialTitle}
          detail={organization.trial ? messages.noCard : `${messages.trialNotStarted} ${messages.noCard}`}
        >
          {organization.trial?.status === "TRIAL_EXPIRED" ? (
            <Link href={`/${locale}/client/abonnement?organizationId=${encodeURIComponent(organization.id)}`} className="client-cta">
              {messages.reactivateGold}
            </Link>
          ) : null}
        </WorkspaceHeading>
        {organization.trial ? (
          <dl className="ws-lines">
            <div>
              <dt>{messages.trialStarted}</dt>
              <dd>
                <time dateTime={organization.trial.startedAt}>{dateLabel(organization.trial.startedAt, locale) ?? messages.unavailable}</time>
              </dd>
            </div>
            <div>
              <dt>{messages.trialEnds}</dt>
              <dd>
                <time dateTime={organization.trial.endsAt}>{dateLabel(organization.trial.endsAt, locale) ?? messages.unavailable}</time>
              </dd>
            </div>
          </dl>
        ) : null}
      </section>
    </article>
  );
}

export default async function ClientOnboardingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/onboarding` }));
  const result = await listClientOnboarding(locale);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/onboarding` }));
  const messages = getClientOnboardingMessages(locale);
  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="company"
      title={messages.title}
      lead={messages.description}
      kicker={messages.eyebrow}
    >
      <main className="client-page client-stack">
        {result.status === "error" ? (
          <Alert variant="destructive">
            <AlertTitle>{messages.loadErrorTitle}</AlertTitle>
            <AlertDescription>
              <p>{messages.loadError}</p>
              <Link href={`/${locale}/client/onboarding${space.selectedQuery}`} className={cn(buttonVariants({ variant: "outline" }), "mt-3 min-h-11")}>
                {messages.retry}
              </Link>
            </AlertDescription>
          </Alert>
        ) : (
          (() => {
            const scoped = result.organizations.filter((organization) => organization.id === space.selectedOrganizationId);
            if (scoped.length === 0) {
              return (
                <Card>
                  <CardHeader>
                    <CardTitle>{messages.emptyTitle}</CardTitle>
                    <CardDescription>{messages.emptyDescription}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Link href={`/${locale}/organisation${space.selectedQuery}`} className={cn(buttonVariants(), "min-h-11 w-full sm:w-auto")}>
                      {messages.organizationAction}
                    </Link>
                  </CardContent>
                </Card>
              );
            }
            return (
              <div className="space-y-10">
                {scoped.map((organization) => (
                  <OrganizationOnboarding key={organization.id} organization={organization} locale={locale} messages={messages} />
                ))}
              </div>
            );
          })()
        )}
        <p className="client-access-note">{messages.privacyNotice}</p>
      </main>
    </ClientAppShell>
  );
}
