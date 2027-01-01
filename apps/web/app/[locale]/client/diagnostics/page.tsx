import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import {readAllPages}from"@/modules/shared/lib/data/read-pages";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { createServerDiagnosticsRepository } from "@/modules/shared/lib/diagnostics-opportunities/server-repository";
import { createServerQuestionnaireSessionsRepository } from "@/modules/shared/lib/questionnaire-sessions/server-repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { CompleteForm } from "@/modules/client/screens/diagnostics/complete-form";
import { IndicativeIntakes } from "@/modules/client/screens/diagnostics/indicative-intakes";
import type { PublicPromotion } from "@/modules/client/screens/diagnostics/public-diagnostic-panel";
import { DiagnosticsBoard } from "@/modules/client/screens/spaces/diagnostics-board";
import { openFindings, scoreLabel, toDiagnosticPriorities } from "@/modules/client/data/spaces/diagnostics-view";
import { messages } from "@/modules/client/screens/diagnostics/messages";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Bilan & priorités", ar: "التحليل والأولويات" });
}

export default async function Diagnostics({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; page?: string; kind?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/diagnostics` }));
  const repository = await createServerDiagnosticsRepository(space.selectedOrganizationId);
  const result = await repository.list();
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/diagnostics` }));
  const m = messages(locale);
  const c = spaceCopy(locale);
  if (result.status === "error") {
    return (
      <ClientAppShell languagePath={`/${locale}/client/diagnostics?${new URLSearchParams({organizationId:space.selectedOrganizationId,page:query.page??"1",kind:query.kind??"all"})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="needs" title={c.diagTitle} lead={c.diagLead} kicker={c.kicker}>
        <WorkspaceFailure locale={locale} reason={result.reason === "FORBIDDEN" ? "FORBIDDEN" : "UNAVAILABLE"} returnPath={`/${locale}/client/diagnostics${space.selectedQuery}`} supportReference="CLIENT-DIAGNOSTICS" />
      </ClientAppShell>
    );
  }
  const page = Math.min(100000, Math.max(1, Number.parseInt(query.page ?? "1", 10) || 1));
  const historyFilter = query.kind === "complete" || query.kind === "indicative" ? query.kind : "all";
  const historyHref = (kind: string, pageNumber = 1) => `/${locale}/client/diagnostics?${new URLSearchParams({ organizationId: space.selectedOrganizationId, kind, page: String(pageNumber) })}`;
  const client = await getSupabaseServerClient();
  const intakeResult = await client.from("public_diagnostic_intakes").select("id,organization_id,priorities,result,created_at,projection_version,domain:answers->>domain").eq("organization_id", space.selectedOrganizationId).order("created_at", { ascending: false }).order("id").range((page - 1) * 20, page * 20);
  const intakeIds = (intakeResult.data ?? []).map((intake) => intake.id);
  const promotionResult = intakeIds.length ? await client.from("public_diagnostic_promotions").select("id,intake_id,overall_score,rating").in("intake_id", intakeIds) : { data: [], error: null };
  const promotionIds = (promotionResult.data ?? []).map((promotion) => promotion.id);
  const findingResult = promotionIds.length ? await client.from("public_diagnostic_findings").select("id,promotion_id,finding_kind,title_fr,title_ar,client_text_fr,client_text_ar").in("promotion_id", promotionIds) : { data: [], error: null };
  const opportunityResult = promotionIds.length ? await client.from("public_diagnostic_opportunities").select("id,promotion_id,finding_id,priority,status,row_version,need_intake_id,service_code").in("promotion_id", promotionIds) : { data: [], error: null };
  const promotions = new Map<string, PublicPromotion>();
  for (const promotion of promotionResult.data ?? []) {
    const findings = (findingResult.data ?? []).filter((finding) => finding.promotion_id === promotion.id).map((finding) => ({ id: finding.id, kind: finding.finding_kind as PublicPromotion["findings"][number]["kind"], title: locale === "fr" ? finding.title_fr : finding.title_ar, text: locale === "fr" ? finding.client_text_fr : finding.client_text_ar }));
    const opportunities = (opportunityResult.data ?? []).filter((opportunity) => opportunity.promotion_id === promotion.id).map((opportunity) => ({ id: opportunity.id, findingId: opportunity.finding_id, priority: opportunity.priority, status: opportunity.status, rowVersion: opportunity.row_version, needIntakeId: opportunity.need_intake_id, serviceCode: opportunity.service_code }));
    promotions.set(promotion.intake_id, { id: promotion.id, score: String(promotion.overall_score), rating: promotion.rating, findings, opportunities });
  }
  const organizationIds = [...new Set([...result.value.sessions.map((session) => session.organizationId), ...(intakeResult.data ?? []).map((intake) => intake.organization_id)])];
  const organizationResult = organizationIds.length ? await client.from("organizations").select("id,display_name").in("id", organizationIds) : { data: [], error: null };
  if (organizationResult.error) {
    return (
      <ClientAppShell languagePath={`/${locale}/client/diagnostics?${new URLSearchParams({organizationId:space.selectedOrganizationId,page:query.page??"1",kind:query.kind??"all"})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="needs" title={c.diagTitle} lead={c.diagLead} kicker={c.kicker}>
        <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={`/${locale}/client/diagnostics${space.selectedQuery}`} supportReference="CLIENT-DIAGNOSTIC-ORGS" />
      </ClientAppShell>
    );
  }
  const latestSubmitted=result.value.sessions.find(session=>session.organizationId===space.selectedOrganizationId);
  const scopeServices=latestSubmitted?await readAllPages((from,to)=>client.from("catalog_services").select("id").eq("library_id",latestSubmitted.libraryId).eq("status","PUBLISHED").not("current_published_version_id","is",null).order("code").order("id").range(from,to)):{data:[],error:null};
  const serviceChoices=(scopeServices.data??[]).flatMap(row=>{const service=result.value.services.find(item=>item.id===row.id);return service?[{id:service.id,name:locale==="fr"?service.nameFr:service.nameAr}]:[];});
  const names = new Map((organizationResult.data ?? []).map((organization) => [organization.id, organization.display_name]));
  const organizations = organizationIds.flatMap((id) => {
    const latestSession = result.value.sessions.find((session) => session.organizationId === id);
    const name = names.get(id);
    return latestSession && name ? [{ id, name, latestAt: latestSession.submittedAt }] : [];
  });
  const latest = result.value.runs.find((run) => run.status === "COMPLETED") ?? null;
  const detailResult = latest ? await repository.detail(latest.id) : { status: "success" as const, value: null };
  const detail = detailResult.status === "success" ? detailResult.value : null;
  const runHref = (id: string) => `/${locale}/client/diagnostics/${id}${space.selectedQuery}`;
  const questionnaireHref = `/${locale}/client/questionnaires${space.selectedQuery}`;
  const evolutionHref = `/${locale}/client/diagnostics/evolution${space.selectedQuery}`;
  const assistanceHref = `/${locale}/client/diagnostics/assistance${space.selectedQuery}`;
  const solutionsHref = `/${locale}/client/diagnostics/solutions${space.selectedQuery}`;
  const organizationId = space.selectedOrganizationId;
  const questionnaireResult = organizationId
    ? await createServerQuestionnaireSessionsRepository().then((repository) => repository.load(undefined, organizationId))
    : { status: "error" as const, reason: "FORBIDDEN" as const };
  const selectedSession = questionnaireResult.status === "success" ? questionnaireResult.value.selected : null;
  const dateFmt = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" });
  const draft = selectedSession && !["SUBMITTED", "EXPIRED", "ABANDONED"].includes(selectedSession.status)
    ? { answered: selectedSession.answeredCount, total: selectedSession.questionCount, href: `/${locale}/client/questionnaires?${new URLSearchParams({ session: selectedSession.id, organizationId })}` }
    : null;
  // Only the owner and administrators may read the company file: the activity stays empty for the others.
  const profileResult = await client.from("client_profile_versions").select("activity:profile_data->>activity").eq("organization_id", organizationId).order("version", { ascending: false }).limit(1);
  const activity = profileResult.data?.[0]?.activity?.trim() || null;
  const open = detail ? openFindings(detail) : [];
  const historyResult = page === 1 ? result : await (await createServerDiagnosticsRepository(organizationId, page)).list();
  const historyRuns = historyResult.status === "success" ? historyResult.value.runs : [];
  const history = historyRuns.slice(0, 20).map((run) => ({
    id: run.id,
    title: `${locale === "fr" ? "Bilan du" : "تحليل"} ${dateFmt.format(new Date(run.completedAt))}`,
    score: scoreLabel(run.score, locale),
    rating: m.ratings[run.rating],
    current: run.status === "COMPLETED",
    href: runHref(run.id),
  }));
  const hasNextPage = (historyFilter !== "indicative" && historyRuns.length > 20) || (historyFilter !== "complete" && (intakeResult.data?.length ?? 0) > 20);

  return (
    <ClientAppShell
      languagePath={historyHref(historyFilter, page)}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations}
      active="needs"
      kicker={c.kicker}
      title={c.diagTitle}
      lead={c.diagLead}
    >
      <DiagnosticsBoard
        locale={locale}
        latest={latest ? { score: scoreLabel(latest.score, locale), rating: m.ratings[latest.rating], date: dateFmt.format(new Date(latest.completedAt)), href: runHref(latest.id) } : null}
        detailFailed={latest !== null && detail === null}
        priorities={detail ? toDiagnosticPriorities(detail, locale, space.selectedQuery) : []}
        openCount={open.length}
        blockingCount={open.filter((item) => item.blocking).length}
        activity={activity}
        hasSubmittedAssessment={organizations.length > 0}
        draft={draft}
        notice={questionnaireResult.status === "error" ? <p role="alert" className="client-card">{locale === "fr" ? "La reprise du questionnaire est indisponible. Réessayez avant de créer un nouveau brouillon." : "استئناف الاستبيان غير متاح. حاولوا مجدداً قبل إنشاء مسودة جديدة."} <Link href={historyHref(historyFilter, page)}>{locale === "fr" ? "Réessayer" : "إعادة المحاولة"}</Link></p> : null}
        analysis={organizations.length > 0 ? <CompleteForm disclosure={{ summary: latest ? (locale === "fr" ? "Relancer l’analyse de mes réponses" : "إعادة تحليل إجاباتي") : c.computeAnalysis, initialOpen: !latest }} serviceChoices={serviceChoices} locale={locale} organizations={organizations} questionnaireHref={questionnaireHref} m={m} keyValue={randomUUID()}>
          {scopeServices.error ? <p role="alert">{locale === "fr" ? "Les domaines de service sont momentanément indisponibles. Réessayez pour choisir un domaine supplémentaire." : "مجالات الخدمة غير متاحة مؤقتاً. حاولوا مجدداً لاختيار مجال إضافي."}</p> : null}
        </CompleteForm> : null}
        history={history}
        filter={historyFilter}
        filterHrefs={{ all: historyHref("all"), complete: historyHref("complete"), indicative: historyHref("indicative") }}
        historyFailed={historyResult.status === "error"}
        indicativeCount={intakeResult.error ? 1 : (intakeResult.data?.length ?? 0)}
        indicativeHistory={<IndicativeIntakes locale={locale} failed={Boolean(intakeResult.error || promotionResult.error || findingResult.error || opportunityResult.error)} rows={(intakeResult.data ?? []).slice(0, 20).map((intake) => ({ id: intake.id, organizationId: intake.organization_id, organizationName: names.get(intake.organization_id) ?? space.organizationName ?? (locale === "fr" ? "Organisation" : "المؤسسة"), priorities: intake.priorities, projectionVersion: intake.projection_version, domain: intake.domain ?? null, result: intake.result, createdAt: intake.created_at, promotion: promotions.get(intake.id) ?? null, idempotencyKey: randomUUID(), organizationQuery: space.selectedQuery }))} />}
        pagination={<>
          {historyResult.status === "error" ? <p role="alert" className="client-dc-empty">{locale === "fr" ? "Historique indisponible. Réessayez." : "السجل غير متاح. حاولوا مجدداً."}</p> : null}
          {page > 1 || hasNextPage ? <nav className="workspace-pager" aria-label={locale === "fr" ? "Pages de l’historique des bilans" : "صفحات سجل التحليلات"}>
            {page > 1 ? <Link className="client-rq-open" href={historyHref(historyFilter, page - 1)}>{locale === "fr" ? "Précédent" : "السابق"}</Link> : null}
            {hasNextPage ? <Link className="client-rq-open" href={historyHref(historyFilter, page + 1)}>{locale === "fr" ? "Suivant" : "التالي"}</Link> : null}
          </nav> : null}
        </>}
        hrefs={{ questionnaire: questionnaireHref, evolution: evolutionHref, solutions: solutionsHref, assistance: assistanceHref, profile: `/${locale}/client/onboarding${space.selectedQuery}` }}
      />
    </ClientAppShell>
  );
}
