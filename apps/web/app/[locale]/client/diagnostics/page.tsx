import {readAllPages}from"@/modules/shared/lib/data/read-pages";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { formatExactScore } from "@/modules/shared/lib/diagnostics-opportunities/model";
import { createServerDiagnosticsRepository } from "@/modules/shared/lib/diagnostics-opportunities/server-repository";
import { createServerQuestionnaireSessionsRepository } from "@/modules/shared/lib/questionnaire-sessions/server-repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { CompleteForm } from "@/modules/client/screens/diagnostics/complete-form";
import { DiagnosticTools } from "@/modules/client/screens/diagnostics/diagnostic-tools";
import { IndicativeIntakes } from "@/modules/client/screens/diagnostics/indicative-intakes";
import type { PublicPromotion } from "@/modules/client/screens/diagnostics/public-diagnostic-panel";
import { MesDiagnosticsHub } from "@/modules/client/screens/diagnostics/mes-diagnostics-hub";
import { messages } from "@/modules/client/screens/diagnostics/messages";
import { diagnosticToolMessages } from "@/modules/client/screens/diagnostics/tool-messages";
import { formatDimensionKey } from "@/modules/client/screens/diagnostics/journey";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";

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
      <ClientAppShell languagePath={`/${locale}/client/diagnostics?${new URLSearchParams({organizationId:space.selectedOrganizationId,page:query.page??"1",kind:query.kind??"all"})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="needs" title={m.title} lead={m.intro} kicker={c.kicker}>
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
      <ClientAppShell languagePath={`/${locale}/client/diagnostics?${new URLSearchParams({organizationId:space.selectedOrganizationId,page:query.page??"1",kind:query.kind??"all"})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="needs" title={m.title} lead={m.intro} kicker={c.kicker}>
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
  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeZone: "Africa/Casablanca" });
  const hubCards = [
    ...(latest
      ? [{
          id: latest.id,
          title: locale === "fr" ? `Diagnostic ${dateFmt.format(new Date(latest.completedAt))}` : `تشخيص ${dateFmt.format(new Date(latest.completedAt))}`,
          href: runHref(latest.id),
          status: "completed" as const,
          meta: `${locale === "fr" ? "Score" : "النتيجة"} ${formatExactScore(latest.score)}/100 · ${m.ratings[latest.rating]}`,
          description: locale === "fr" ? "Analyse basée sur vos réponses confirmées." : "تحليل مبني على إجاباتكم المؤكدة.",
          scores: (detail?.subscores ?? []).slice(0, 3).map((item, index) => ({
            label: formatDimensionKey(item.key),
            value: `${formatExactScore(item.score)}/100`,
            tone: (index === 0 ? "mint" : index === 1 ? "violet" : "coral") as "mint" | "violet" | "coral",
          })),
        }]
      : []),
    ...(selectedSession && !["SUBMITTED", "EXPIRED", "ABANDONED"].includes(selectedSession.status)
      ? [{
          id: selectedSession.id,
          title: locale === "fr" ? "Reprendre votre diagnostic" : "استئناف تشخيصكم",
          href: `/${locale}/client/questionnaires?session=${selectedSession.id}${space.selectedOrganizationId ? `&organizationId=${space.selectedOrganizationId}` : ""}`,
          status: "in_progress" as const,
          meta: locale === "fr" ? `Brouillon du ${dateFmt.format(new Date(selectedSession.updatedAt))}` : `مسودة بتاريخ ${dateFmt.format(new Date(selectedSession.updatedAt))}`,
          progressLabel: locale === "fr" ? `${selectedSession.answeredCount} réponse(s) sur ${selectedSession.questionCount}` : `${selectedSession.answeredCount} إجابة من ${selectedSession.questionCount}`,
          progressPct: selectedSession.questionCount ? Math.trunc(selectedSession.answeredCount * 100 / selectedSession.questionCount) : 0,
        }]
      : []),
  ];
  const historyResult = page === 1 ? result : await (await createServerDiagnosticsRepository(space.selectedOrganizationId,page)).list();
  const historyRuns = historyResult.status === "success" ? historyResult.value.runs : [];
  const history = historyRuns.slice(0, 20).map((run) => ({
    id: run.id,
    title: `${dateFmt.format(new Date(run.completedAt))} · ${formatExactScore(run.score)}/100`,
    meta: m.ratings[run.rating],
    status: "completed" as const,
    href: runHref(run.id),
  }));
  const todos = [
    ...(selectedSession && selectedSession.answeredCount < selectedSession.questionCount ? [{
      id: "resume",
      title: locale === "fr" ? "Compléter une réponse manquante" : "إكمال إجابة ناقصة",
      description: locale === "fr" ? "Finalisez les points encore ouverts." : "أكملوا النقاط المفتوحة.",
      href: questionnaireHref,
      tone: "coral" as const,
    }] : []),
    ...(detail?.recommendations.length ? [{
      id: "reco",
      title: locale === "fr" ? "Consulter une recommandation" : "مراجعة توصية",
      description: locale === "fr" ? "Passez des constats aux actions." : "انتقلوا من الملاحظات إلى الإجراءات.",
      href: latest ? runHref(latest.id) : questionnaireHref,
      tone: "violet" as const,
    }] : []),
    ...(detail?.opportunities.some((item) => !item.serviceRequestId) ? [{
      id: "need",
      title: locale === "fr" ? "Transformer une priorité en besoin" : "تحويل أولوية إلى احتياج",
      description: locale === "fr" ? "Préparez une demande structurée." : "أعدوا طلباً منظماً.",
      href: `/${locale}/client/diagnostics/besoin${space.selectedQuery}`,
      tone: "lavender" as const,
    }] : []),
  ];
  const resources = [
    { id: "evolution", title: locale === "fr" ? "Évolution de vos scores" : "تطور نتائجكم", description: locale === "fr" ? "Comparez vos bilans dans le temps." : "قارنوا تقييماتكم عبر الزمن.", href: evolutionHref },
    { id: "solutions", title: locale === "fr" ? "Solutions recommandées" : "حلول موصى بها", description: locale === "fr" ? "Services adaptés à vos priorités." : "خدمات ملائمة لأولوياتكم.", href: solutionsHref },
    { id: "assist", title: locale === "fr" ? "Parler à un expert" : "التحدث إلى خبير", description: locale === "fr" ? "Un conseiller relit votre bilan avec vous." : "مستشار يراجع تقييمكم معكم.", href: assistanceHref },
  ];

  return (
    <ClientAppShell
      languagePath={historyHref(historyFilter, page)}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations}
      active="needs"
      kicker={c.kicker}
      actions={<Link href={hubCards.find((card) => card.status === "in_progress")?.href ?? questionnaireHref} className="client-cta">{hubCards.some((card) => card.status === "in_progress") ? (locale === "fr" ? "Reprendre le questionnaire" : "استئناف الاستبيان") : c.startQuestionnaire}</Link>}
    >
      {organizations.length > 0 ? <CompleteForm disclosure={{summary:c.computeAnalysis,initialOpen:!latest}} serviceChoices={serviceChoices} locale={locale} organizations={organizations} questionnaireHref={questionnaireHref} m={m} keyValue={randomUUID()}>
        {scopeServices.error?<p role="alert">{locale==="fr"?"Les domaines de service sont momentanément indisponibles. Réessayez pour choisir un domaine supplémentaire.":"مجالات الخدمة غير متاحة مؤقتاً. حاولوا مجدداً لاختيار مجال إضافي."}</p>:null}
      </CompleteForm> : null}
      {questionnaireResult.status === "error" ? <p role="alert" className="client-card">{locale === "fr" ? "La reprise du questionnaire est indisponible. Réessayez avant de créer un nouveau brouillon." : "استئناف الاستبيان غير متاح. حاولوا مجدداً قبل إنشاء مسودة جديدة."} <Link href={historyHref(historyFilter, page)}>{locale === "fr" ? "Réessayer" : "إعادة المحاولة"}</Link></p> : null}
      <MesDiagnosticsHub
        locale={locale}
        historyFilter={historyFilter}
        filterHrefs={{ all: historyHref("all"), complete: historyHref("complete"), indicative: historyHref("indicative") }}
        historyFailed={historyResult.status === "error"}
        questionnaireHref={questionnaireHref}
        indicativeCount={intakeResult.error ? 0 : (intakeResult.data?.length ?? 0)}
        indicativeHistory={<IndicativeIntakes locale={locale} failed={Boolean(intakeResult.error || promotionResult.error || findingResult.error || opportunityResult.error)} rows={(intakeResult.data ?? []).slice(0, 20).map((intake) => ({ id: intake.id, organizationId: intake.organization_id, organizationName: names.get(intake.organization_id) ?? space.organizationName ?? (locale === "fr" ? "Organisation" : "المؤسسة"), priorities: intake.priorities, projectionVersion: intake.projection_version, domain: intake.domain ?? null, result: intake.result, createdAt: intake.created_at, promotion: promotions.get(intake.id) ?? null, idempotencyKey: randomUUID(), organizationQuery: space.selectedQuery }))} />}
        cards={hubCards.length ? hubCards : [{
          id: "start",
          title: locale === "fr" ? "Commencer un diagnostic" : "بدء تشخيص",
          href: questionnaireHref,
          status: "draft",
          meta: locale === "fr" ? "Aucun diagnostic encore" : "لا تشخيص بعد",
          description: locale === "fr" ? "Répondez au questionnaire pour obtenir vos priorités et recommandations." : "أجيبوا عن الاستبيان للحصول على أولوياتكم وتوصياتكم.",
        }]}
        history={history}
        todos={todos}
        resources={resources}
        assistanceHref={assistanceHref}
      />
      {historyResult.status === "error" ? <p role="alert">{locale === "fr" ? "Historique indisponible. Réessayez." : "السجل غير متاح. حاولوا مجدداً."}</p> : null}
      <nav className="flex gap-4" aria-label={locale === "fr" ? "Pages de l’historique des diagnostics" : "صفحات سجل التشخيص"}>{page > 1 ? <Link href={historyHref(historyFilter, page - 1)}>{locale === "fr" ? "Précédent" : "السابق"}</Link> : null}{((historyFilter !== "indicative" && historyRuns.length > 20) || (historyFilter !== "complete" && (intakeResult.data?.length ?? 0) > 20)) ? <Link href={historyHref(historyFilter, page + 1)}>{locale === "fr" ? "Suivant" : "التالي"}</Link> : null}</nav>
      <DiagnosticTools locale={locale} query={space.selectedQuery} m={diagnosticToolMessages[locale]} />

    </ClientAppShell>
  );
}
