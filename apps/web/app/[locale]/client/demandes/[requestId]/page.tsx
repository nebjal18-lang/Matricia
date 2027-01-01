import { FileText,PenLine,Send,Users } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { SelectedQuoteContract } from "@/modules/client/screens/missions/selected-quote-contract";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { formatMinorExact } from "@/modules/client/data/rfq/model";
import { createServerClientRfqRepository } from "@/modules/client/data/rfq/server-repository";
import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import { WorkflowActions } from "@/modules/client/screens/demandes/workflow-actions";
import { loadQuoteInformation } from "@/modules/client/screens/demandes/quote-information";
import { QuoteInformationForm } from "@/modules/client/screens/demandes/quote-information-form";
import { MatchingHistory } from "@/modules/client/screens/demandes/request-id/matching-history";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { ProjectTimelineCard } from "@/modules/client/screens/demandes/project-timeline-view";
import type { RequestStatus } from "@/modules/client/screens/demandes/project-timeline";

export default async function RequestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; requestId: string }>;
  searchParams: Promise<{ organizationId?: string; identityQuote?: string; identityPage?: string }>;
}) {
  const [{ locale, requestId }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/demandes/${requestId}` }));
  const result = await (await createServerClientRfqRepository()).detail(requestId);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/demandes/${requestId}` }));
  if (result.status === "error")
    return (
      <ClientAppShell
        languagePath={`/${locale}/client/demandes/${requestId}${space.selectedQuery}`}
        locale={locale}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        organizationName={space.organizationName}
        organizations={space.organizations}
        active="requests"
        title={locale === "fr" ? "Ma demande" : "طلبي"}
      >
        <p role="alert" className="client-card">
          {locale === "fr" ? "La demande est momentanément indisponible ou vos droits ne permettent pas sa consultation. Réessayez." : "الطلب غير متاح مؤقتاً أو لا تسمح صلاحياتكم بعرضه. حاولوا مجدداً."}
        </p>
        <Link className="client-ghost-link" href={`/${locale}/client/demandes/${requestId}${space.selectedQuery}`}>{locale === "fr" ? "Réessayer" : "إعادة المحاولة"}</Link>
      </ClientAppShell>
    );
  if (!result.value) notFound();
  const q = result.value;
  if (q.organizationId !== space.selectedOrganizationId) {
    if (query.organizationId) notFound();
    redirect(`/${locale}/client/demandes/${requestId}?organizationId=${q.organizationId}`);
  }
  const proposalsResult = await (await getSupabaseServerClient()).rpc("list_my_admin_consultation_proposals_v1", { p_request_id: requestId });
  const proposals = z
    .object({
      proposals: z.array(
        z
          .object({
            id: z.string().uuid(),
            note: z.string(),
            context: z.string(),
            due_at: z.string().nullable(),
            provider_ids: z.array(z.string().uuid()),
            status: z.enum(["DRAFT", "PENDING_CLIENT_DECISION", "RFQ_OPENED"]),
          })
          .passthrough(),
      ),
    })
    .passthrough()
    .safeParse(proposalsResult.data);
  const messages = getClientRfqMessages(locale);
  const editable = q.status === "DRAFT" || q.status === "INFORMATION_REQUIRED";
  const information = q.canManage && editable ? await loadQuoteInformation(q.id, locale) : null;
  const c = spaceCopy(locale);
  const compareHref = q.rfqId
    ? `/${locale}/client/demandes/${q.id}/offres?rfq=${q.rfqId}${space.selectedOrganizationId ? `&organizationId=${space.selectedOrganizationId}` : ""}`
    : `/${locale}/client/demandes/${q.id}/offres${space.selectedQuery}`;

  const showConsultationBlocks = !editable;
  // Past these statuses the client has no step left to launch here: an empty card would only add noise.
  const hasWorkflowStep = editable || ["READY", "MATCHING", "NO_PROVIDER_AVAILABLE"].includes(q.status);
  const pendingProposals = proposals.success ? proposals.data.proposals.filter((proposal) => proposal.status !== "DRAFT") : [];

  return (
    <ClientAppShell
      languagePath={`/${locale}/client/demandes/${requestId}${space.selectedQuery}`}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="requests"
      title={messages.detailTitle}
      lead={locale === "ar" ? "تابعوا التقدم وقرروا الخطوة التالية." : "Suivez l’avancement et décidez de la prochaine étape."}
      kicker={c.kicker}
    >
      <main className="client-page client-stack">
        <ProjectTimelineCard
          status={q.status as RequestStatus}
          locale={locale}
          hrefs={{
            complete: "#complete-information",
            compare: q.rfqId ? compareHref : null,
            contracts: `/${locale}/client/contrats${space.selectedQuery}`,
            missions: `/${locale}/client/missions${space.selectedQuery}`,
            help: `/${locale}/client/litiges${space.selectedQuery}`,
          }}
        />
        <article className="client-card" aria-labelledby="request-summary">
          <WorkspaceHeading id="request-summary" Icon={FileText} tone="mint" title={q.description}><span className="client-status-chip" data-tone="violet">{messages.statuses[q.status]}</span></WorkspaceHeading>
          <dl className="ws-lines">
            {q.budgetMinor === null ? null : <div><dt>{messages.budget}</dt><dd><bdi dir="ltr">{formatMinorExact(q.budgetMinor, q.currency, locale)}</bdi></dd></div>}
            <div>
              <dt>{messages.deadline}</dt>
              <dd>{q.rfqDeadline ? casablancaDateFormat(locale === "fr" ? "fr-MA" : "ar-MA", { dateStyle: "long", timeStyle: "short" }).format(new Date(q.rfqDeadline)) : messages.unavailable}</dd>
            </div>
            <div>
              <dt>{messages.quotes}</dt>
              <dd>{q.quoteCount}</dd>
            </div>
          </dl>
        </article>
        {q.canManage && editable ? (
          <section className="client-card" aria-labelledby="complete-information">
            <WorkspaceHeading id="complete-information" Icon={PenLine} tone="coral" title={messages.completeTitle} detail={messages.completeLead} />
            {information ? <QuoteInformationForm locale={locale} information={information} messages={messages} idempotencyKey={randomUUID()} /> : <p role="status">{messages.completeUnavailable}</p>}
          </section>
        ) : null}
        {q.canManage && !hasWorkflowStep ? null : q.canManage ? (
          <section className="client-card" aria-labelledby="workflow">
            <WorkspaceHeading id="workflow" Icon={Send} tone="violet" title={messages.workflow ?? ""} />
            <WorkflowActions
              organizationId={q.organizationId}
              locale={locale}
              requestId={q.id}
              rowVersion={information?.rowVersion ?? q.rowVersion}
              status={q.status}
              canMarkReady={information ? Boolean(information.complete && information.regionCode) : editable}
              matchingRunId={q.status === "MATCHING" ? q.matchingRunId : null}
              messages={messages}
              keys={{ ready: randomUUID(), match: randomUUID(), open: randomUUID() }}
            />
          </section>
        ) : (
          <p role="status" className="client-card">
            {messages.readOnly}
          </p>
        )}
        {showConsultationBlocks && proposals.success && !proposalsResult.error && pendingProposals.length === 0 ? null : showConsultationBlocks ? (
          <section className="client-card" aria-labelledby="consultation-proposals">
            <WorkspaceHeading id="consultation-proposals" Icon={Users} tone="peach" title={locale === "fr" ? "Propositions de consultation transmises par Matricia" : "مقترحات الاستشارة المرسلة من ماتريسيا"} />
            {proposalsResult.error || !proposals.success ? (
              <p role="status">
                {locale === "fr" ? "Pour consulter les propositions, vérifiez vos droits et votre authentification renforcée." : "لعرض المقترحات، تحققوا من صلاحياتكم والمصادقة المعززة."}
              </p>
            ) : pendingProposals.length === 0 ? (
              <p role="status">{locale === "fr" ? "Aucune proposition de consultation pour le moment." : "لا يوجد مقترح استشارة حالياً."}</p>
            ) : (
              pendingProposals.map((proposal) => (
                <article key={proposal.id} className="ws-panel">
                  <p className="whitespace-pre-wrap">{proposal.note}</p>
                  <p className="whitespace-pre-wrap">{proposal.context}</p>
                  <p>
                    {locale === "fr" ? "Candidats proposés" : "المرشحون المقترحون"} : {proposal.provider_ids.length}
                  </p>
                  {proposal.due_at ? (
                    <p>
                      {locale === "fr" ? "Date proposée" : "التاريخ المقترح"} : {casablancaDateFormat(locale === "fr" ? "fr-MA" : "ar-MA", { dateStyle: "medium" }).format(new Date(proposal.due_at))}
                    </p>
                  ) : null}
                  <p>{proposal.status === "RFQ_OPENED" ? (locale === "fr" ? "Consultation ouverte" : "الاستشارة مفتوحة") : locale === "fr" ? "En attente de votre décision" : "بانتظار قراركم"}</p>
                  {q.canManage && proposal.status === "PENDING_CLIENT_DECISION" ? (
                    <a href="#workflow" className="client-text-link">
                      {locale === "fr" ? "Examiner et préparer l’ouverture de ma consultation" : "مراجعة وإعداد فتح الاستشارة"}
                    </a>
                  ) : null}
                </article>
              ))
            )}
          </section>
        ) : (
          <p role="status" className="client-card">
            {locale === "fr" ? "Étapes à venir après complétion : consultation, devis, puis contrat et mission." : "الخطوات القادمة بعد الاستكمال: الاستشارة، ثم العروض، ثم العقد والمهمة."}
          </p>
        )}
        {["PROVIDER_SELECTED", "CONTRACT_PENDING", "CONTRACTED"].includes(q.status) ? (
          <SelectedQuoteContract navigationQuery={query} locale={locale} organizationId={space.selectedOrganizationId} requestId={requestId} />
        ) : null}
        {showConsultationBlocks || q.matchingHistory.length > 0 ? <MatchingHistory locale={locale} runs={q.matchingHistory} /> : null}
      </main>
    </ClientAppShell>
  );
}
