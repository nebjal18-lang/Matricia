import Link from "@/modules/shared/ui/intent-link";
import { CheckCircle2,CircleAlert,Gauge,Lightbulb,ListChecks,Scale,Sparkles,Target } from "lucide-react";
import { formatExactScore,type DiagnosticDetail } from "@/modules/shared/lib/diagnostics-opportunities/model";
import { publishedOpportunityTitle } from "@/modules/shared/lib/diagnostics-opportunities/opportunity-title";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { DiagnosticSnapshot,OpportunityContext } from "./diagnostic-snapshot";
import { formatDimensionKey,labelDiagnosticPriority,labelDiagnosticSeverity,labelSolutionLevel,publishedFindingText } from "./journey";
import type { Messages } from "./messages";
import { OpportunityActions } from "./opportunity-actions";

type Props = {
  detail: DiagnosticDetail;
  locale: Locale;
  m: Messages;
  solutionsHref: string;
  assistanceHref: string;
  evolutionHref: string;
  listHref: string;
  anomalyId?: string;
  decisionKeys: string[];
  scopeName?: string | null;
};

type Finding = DiagnosticDetail["anomalies"][number];

/** The exact score keeps its two decimals in the data; the screen drops them when they are zero. */
function displayScore(score: Parameters<typeof formatExactScore>[0], locale: Locale) {
  const exact = formatExactScore(score).replace(/\.?0+$/u, (tail) => (tail.startsWith(".") ? "" : tail));
  return locale === "fr" ? exact.replace(".", ",") : exact;
}

/** Severity decides the colour of the chip, the words come from the published labels. */
function severityTone(severity: Finding["severity"]) {
  return severity === "CRITICAL" || severity === "HIGH" ? "coral" : severity === "INFO" ? "mint" : "peach";
}

export function AnalyseDetailleeView({ detail, locale, m, solutionsHref, assistanceHref, evolutionHref, listHref, anomalyId, decisionKeys, scopeName }: Props) {
  const findings = detail.anomalies;
  const strengths = findings.filter((item) => item.severity === "INFO" || item.status === "RESOLVED");
  const anomalies = findings.filter((item) => item.severity !== "INFO" && item.status !== "RESOLVED");
  const opportunities = [...detail.opportunities].sort((a, b) => (b.priority ?? -1) - (a.priority ?? -1) || a.id.localeCompare(b.id));
  const plan = [...detail.recommendations].sort((a, b) => (b.priority ?? -1) - (a.priority ?? -1) || a.id.localeCompare(b.id));
  const focused = anomalyId ? findings.find((item) => item.id === anomalyId) : null;
  const focusedRecs = focused ? detail.recommendations.filter((item) => item.anomalyId === focused.id) : [];
  const focusedOpp = focused ? detail.opportunities.find((item) => item.anomalyId === focused.id) : null;
  const questionnaireHref = `/${locale}/client/questionnaires?${new URLSearchParams({ session: detail.sessionId, organizationId: detail.organizationId })}`;
  const findingHref = (id: string) => `?${new URLSearchParams({ organizationId: detail.organizationId, anomalyId: id })}`;
  const reportHref = `/api/client/diagnostics/${detail.id}/report?${new URLSearchParams({ locale, organizationId: detail.organizationId })}`;
  const opportunityTitle = (item: DiagnosticDetail["opportunities"][number]) => publishedOpportunityTitle(item, locale) ?? `${m.priority} ${labelDiagnosticPriority(locale, item.priority)}`;
  // The solutions of this result are listed lower on this same page.
  const seeSolutions = detail.opportunities.length ? `/${locale}/client/diagnostics/${detail.id}?${new URLSearchParams({ organizationId: detail.organizationId })}#diagnostic-opportunities` : solutionsHref;
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const title = (item: { titleFr: string; titleAr: string }) => (locale === "ar" ? item.titleAr : item.titleFr);
  const completedOn = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "long" }).format(new Date(detail.completedAt));
  const dimensions = detail.subscores.filter((item) => item.key !== "OVERALL");

  if (focused) {
    const why = focused.explanation.impact ?? focused.explanation.why;
    return (
      <>
        <Link href={`?${new URLSearchParams({ organizationId: detail.organizationId })}`} className="client-text-link">
          {t("Revenir au bilan complet", "العودة إلى التشخيص الكامل")}
        </Link>
        <section className="client-card client-stack" aria-labelledby="finding-title">
          <WorkspaceHeading id="finding-title" Icon={CircleAlert} tone="coral" title={title(focused)} detail={t(`Point relevé le ${completedOn}.`, `نقطة سُجلت في ${completedOn}.`)}>
            <span className="client-status-chip" data-tone={severityTone(focused.severity)}>
              {labelDiagnosticSeverity(locale, focused.severity)}
              {focused.blocking ? ` · ${m.blocking}` : ""}
            </span>
          </WorkspaceHeading>
          <p dir="auto">{publishedFindingText(focused, locale) || m.explanation}</p>
          {typeof why === "string" ? (
            <p>
              <strong>{t("Pourquoi c’est important : ", "لماذا هذا مهم: ")}</strong>
              <span dir="auto">{why}</span>
            </p>
          ) : null}
          <div className="ws-form__foot">
            <Link href={seeSolutions} className="admin-primary-cta">
              {t("Voir les solutions", "عرض الحلول")}
            </Link>
            <Link href={questionnaireHref} className="admin-soft-cta">
              {t("Corriger mes réponses", "تصحيح إجاباتي")}
            </Link>
            <Link href={assistanceHref} className="admin-soft-cta">
              {t("Demander l’avis de Matricia", "طلب رأي Matricia")}
            </Link>
          </div>
        </section>

        <section className="client-card client-stack" aria-labelledby="finding-advice">
          <WorkspaceHeading
            id="finding-advice"
            Icon={Lightbulb}
            title={t("Ce que nous vous conseillons", "ما ننصحكم به")}
            detail={focusedRecs.length ? undefined : t("Aucun conseil n’est lié à ce point.", "لا توجد نصيحة مرتبطة بهذه النقطة.")}
          />
          {focusedRecs.length ? (
            <ol className="ws-steps">
              {focusedRecs.map((item) => (
                <li key={item.id}>
                  <span>
                    <strong dir="auto">{title(item)}</strong>
                    <small>
                      {labelSolutionLevel(locale, item.solutionLevel)} · {m.priority} {labelDiagnosticPriority(locale, item.priority)}
                    </small>
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
        </section>

        {focusedOpp ? (
          <section className="client-card client-stack" aria-labelledby="finding-opportunity">
            <WorkspaceHeading id="finding-opportunity" Icon={Sparkles} tone="mint" title={opportunityTitle(focusedOpp)} />
            <OpportunityContext opportunity={focusedOpp} detail={detail} locale={locale} m={m} />
            <OpportunityActions locale={locale} runId={detail.id} organizationId={detail.organizationId} o={focusedOpp} m={m} keys={decisionKeys} />
          </section>
        ) : null}

        <section className="client-card client-stack" aria-labelledby="finding-how">
          <WorkspaceHeading
            id="finding-how"
            Icon={Scale}
            title={t("D’où vient ce point", "من أين تأتي هذه النقطة")}
            detail={t(
              "Vos réponses sont comparées aux règles publiées du bilan. Ce point apparaît quand une réponse s’en écarte.",
              "تقارن إجاباتكم بالقواعد المنشورة للتشخيص. تظهر هذه النقطة عندما تختلف إجابة عنها.",
            )}
          />
          <details className="ws-more">
            <summary>{m.technicalDetails}</summary>
            <dl className="ws-lines">
              <div>
                <dt>{m.policyVersion}</dt>
                <dd>
                  <bdi>{String(detail.scoringPolicySnapshot.version ?? "—")}</bdi>
                </dd>
              </div>
              <div>
                <dt>{m.ruleSnapshot}</dt>
                <dd>
                  <bdi>{String(focused.ruleSnapshot.code ?? focused.code)}</bdi>
                </dd>
              </div>
            </dl>
          </details>
        </section>
      </>
    );
  }

  const findingList = (items: Finding[]) => (
    <ul className="ws-lines ws-lines--list">
      {items.map((item) => (
        <li key={item.id}>
          <span>
            <Link href={findingHref(item.id)} className="client-text-link" dir="auto">
              {title(item)}
            </Link>
            <small dir="auto">{publishedFindingText(item, locale)}</small>
          </span>
          <span className="client-status-chip" data-tone={severityTone(item.severity)}>
            {labelDiagnosticSeverity(locale, item.severity)}
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <section className="client-card client-stack" aria-labelledby="diagnostic-title">
        <WorkspaceHeading
          id="diagnostic-title"
          Icon={Gauge}
          title={scopeName ?? t("Votre bilan", "تشخيصكم")}
          detail={t(`Fait le ${completedOn}, à partir de vos réponses.`, `أُنجز في ${completedOn} انطلاقاً من إجاباتكم.`)}
        >
          <a href={reportHref} className="admin-soft-cta">
            {t("Télécharger le rapport", "تحميل التقرير")}
          </a>
          <Link href={seeSolutions} className="admin-primary-cta">
            {t("Voir les solutions", "عرض الحلول")}
          </Link>
        </WorkspaceHeading>
        <nav className="client-tabs" aria-label={t("Autour de ce bilan", "حول هذا التشخيص")}>
          <Link href={questionnaireHref}>{t("Mes réponses", "إجاباتي")}</Link>
          <Link href={evolutionHref}>{t("Mes bilans précédents", "تشخيصاتي السابقة")}</Link>
          <Link href={assistanceHref}>{t("Demander l’avis de Matricia", "طلب رأي Matricia")}</Link>
          <a href="#diagnostic-snapshot">{t("Comprendre le calcul", "فهم الحساب")}</a>
        </nav>
      </section>

      <WorkspaceFigures
        title={t("Votre bilan en un coup d’œil", "تشخيصكم في لمحة")}
        items={[
          {
            id: "score",
            label: t("Note globale", "النتيجة الإجمالية"),
            value: <bdi dir="ltr">{displayScore(detail.score, locale)} / 100</bdi>,
            note: m.ratings[detail.rating],
            tone: "violet",
            Icon: Gauge,
          },
          {
            id: "findings",
            label: t("Points à traiter", "نقاط للمعالجة"),
            value: String(anomalies.length),
            tone: anomalies.length ? "coral" : "mint",
            Icon: CircleAlert,
            href: "#diagnostic-findings",
          },
          { id: "advice", label: t("Conseils", "نصائح"), value: String(plan.length), tone: "peach", Icon: Lightbulb, href: "#diagnostic-plan" },
          {
            id: "opportunities",
            label: t("Solutions proposées", "حلول مقترحة"),
            value: String(opportunities.length),
            tone: "mint",
            Icon: Sparkles,
            href: "#diagnostic-opportunities",
          },
        ]}
      />

      {dimensions.length ? (
        <section className="client-card client-stack" aria-labelledby="diagnostic-dimensions">
          <WorkspaceHeading id="diagnostic-dimensions" Icon={ListChecks} tone="mint" title={t("Votre note par sujet", "نتيجتكم حسب الموضوع")} />
          <ul className="ws-lines ws-lines--list">
            {dimensions.map((item) => {
              const value = Math.max(0, Math.min(100, Number(formatExactScore(item.score))));
              return (
                <li key={item.key}>
                  <span>{formatDimensionKey(item.key)}</span>
                  <bdi dir="ltr">{displayScore(item.score, locale)} / 100</bdi>
                  <meter className="ws-meter" min={0} max={100} value={value} aria-label={formatDimensionKey(item.key)} />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section id="diagnostic-findings" className="client-card client-stack" aria-labelledby="diagnostic-findings-title">
        <WorkspaceHeading
          id="diagnostic-findings-title"
          Icon={CircleAlert}
          tone="coral"
          title={t("Points à traiter", "نقاط للمعالجة")}
          detail={
            anomalies.length
              ? plural(
                  anomalies.length,
                  locale,
                  { one: "{n} point mérite votre attention.", other: "{n} points méritent votre attention." },
                  { one: "نقطة واحدة تستحق انتباهكم.", two: "نقطتان تستحقان انتباهكم.", few: "{n} نقاط تستحق انتباهكم.", other: "{n} نقطة تستحق انتباهكم." },
                )
              : t("Aucun point à traiter dans ce bilan.", "لا توجد نقطة للمعالجة في هذا التشخيص.")
          }
        />
        {anomalies.length ? findingList(anomalies) : null}
      </section>

      <section id="diagnostic-plan" className="client-card client-stack" aria-labelledby="diagnostic-plan-title">
        <WorkspaceHeading
          id="diagnostic-plan-title"
          Icon={Target}
          title={t("Par où commencer", "من أين تبدؤون")}
          detail={
            plan.length
              ? t("Nos conseils, du plus urgent au moins urgent.", "نصائحنا من الأكثر استعجالاً إلى الأقل.")
              : t("Aucun conseil pour ce bilan.", "لا توجد نصيحة لهذا التشخيص.")
          }
        />
        {plan.length ? (
          <ol className="ws-steps">
            {plan.map((item) => (
              <li key={item.id}>
                <span>
                  <strong dir="auto">{title(item)}</strong>
                  <small>
                    {m.priority} {labelDiagnosticPriority(locale, item.priority)} · {labelSolutionLevel(locale, item.solutionLevel)}
                  </small>
                </span>
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <section className="client-card client-stack" aria-labelledby="diagnostic-opportunities">
        <WorkspaceHeading
          id="diagnostic-opportunities"
          Icon={Sparkles}
          tone="mint"
          title={t("Solutions proposées", "حلول مقترحة")}
          detail={
            opportunities.length
              ? t("Rien n’est commandé sans votre accord.", "لا يُطلب أي شيء دون موافقتكم.")
              : t("Aucune solution proposée pour le moment.", "لا يوجد حل مقترح حالياً.")
          }
        />
        {opportunities.length ? (
          <div className="ws-cards" data-wide="true">
            {opportunities.map((item) => (
              <article key={item.id}>
                <div className="ws-cards__head">
                  <h3 dir="auto">{opportunityTitle(item)}</h3>
                  <span className="client-status-chip" data-tone="mint">
                    {m.statuses[item.status]}
                  </span>
                </div>
                <OpportunityContext opportunity={item} detail={detail} locale={locale} m={m} />
                <OpportunityActions locale={locale} runId={detail.id} organizationId={detail.organizationId} o={item} m={m} keys={decisionKeys} />
              </article>
            ))}
          </div>
        ) : null}
      </section>

      {strengths.length ? (
        <section className="client-card client-stack" aria-labelledby="diagnostic-strengths">
          <WorkspaceHeading id="diagnostic-strengths" Icon={CheckCircle2} tone="mint" title={t("Déjà réglé ou pour information", "تمت معالجته أو للعلم")} />
          {findingList(strengths)}
        </section>
      ) : null}

      <DiagnosticSnapshot detail={detail} locale={locale} m={m} />
      <Link href={listHref} className="client-text-link">
        {t("Tous mes bilans", "كل تشخيصاتي")}
      </Link>
    </>
  );
}
