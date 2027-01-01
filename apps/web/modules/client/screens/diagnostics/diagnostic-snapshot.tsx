import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { Calculator } from "lucide-react";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { formatExactScore,type DiagnosticDetail,type Opportunity } from "@/modules/shared/lib/diagnostics-opportunities/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatDimensionKey,labelSolutionLevel } from "./journey";
import type { Messages } from "./messages";

export function DiagnosticSnapshot({ detail, locale, m }: { detail: DiagnosticDetail; locale: Locale; m: Messages }) {
  const policyVersion = textValue(detail.scoringPolicySnapshot.version);
  const policyHash = textValue(detail.scoringPolicySnapshot.content_hash);
  const formula =
    detail.scoringPolicySnapshot.score_source === "FINAL_PUBLISHED_RULE_EVALUATION"
      ? locale === "fr"
        ? "Vos réponses sont comparées aux règles publiées, puis converties en une note sur 100."
        : "يحول التقييم النهائي للقواعد المنشورة إلى نتيجة من 100."
      : locale === "fr"
        ? "Ce bilan garde la méthode en vigueur le jour où il a été fait."
        : "يحتفظ هذا التشخيص بالمنهجية المعمول بها يوم إنجازه.";
  const questionnaireVersion = textValue(detail.explanation.questionnaire_version_id);
  return (
    <WorkspaceDisclosure id="diagnostic-snapshot" Icon={Calculator} title={m.snapshot} detail={formula}>
      <dl className="ws-lines">
        <Datum label={m.completedAt} value={casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(detail.completedAt))} />
        <Datum label={m.findingStatus} value={detail.status === "SUPERSEDED" ? m.superseded : m.current} />
      </dl>
      <details className="ws-more">
        <summary>{m.technicalDetails}</summary>
        <p>{m.snapshotIntro}</p>
        <dl className="ws-lines">
          <Datum label={m.policyVersion} value={policyVersion} />
          <Datum label={m.session} value={detail.sessionId} mono />
          <Datum label={m.library} value={detail.libraryId} mono />
          <Datum label={m.inputManifest} value={detail.inputManifestHash} mono />
          <Datum label={m.policyHash} value={policyHash} mono />
          <Datum label={m.questionnaireVersion} value={questionnaireVersion} mono />
          <Datum label={m.formula} value={textValue(detail.explanation.formula)} mono />
        </dl>
      </details>
    </WorkspaceDisclosure>
  );
}

export function SubscoreExplanation({ subscore, m }: { subscore: DiagnosticDetail["subscores"][number]; m: Messages }) {
  return (
    <div>
      <strong dir="ltr">{formatExactScore(subscore.score)}/100</strong>
      <p className="text-sm text-muted-foreground">{formatDimensionKey(subscore.key)}</p>
      <dl className="mt-2 grid gap-2 text-sm">
        <Datum label={m.weightedPoints} value={subscore.weightedPoints} />
        <Datum label={m.maximumPoints} value={subscore.maximumPoints} />
        <Datum label={m.explanation} value={summarize(subscore.explanation)} />
      </dl>
    </div>
  );
}

export function FindingExplanation({ anomaly, m }: { anomaly: DiagnosticDetail["anomalies"][number]; m: Messages }) {
  return (
    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
      <Datum label={m.anomalyCode} value={anomaly.code} />
      <Datum label={m.findingStatus} value={anomaly.status} />
      <Datum label={m.explanation} value={summarize(anomaly.explanation)} />
      <Datum label={m.ruleSnapshot} value={summarize(anomaly.ruleSnapshot)} />
    </dl>
  );
}

export function OpportunityContext({ opportunity, detail, locale, m }: { opportunity: Opportunity; detail: DiagnosticDetail; locale: Locale; m: Messages }) {
  const anomaly = detail.anomalies.find((value) => value.id === opportunity.anomalyId),
    recommendation = detail.recommendations.find((value) => value.id === opportunity.recommendationId),
    serviceName = locale === "ar" ? opportunity.serviceNameAr : opportunity.serviceNameFr;
  return (
    <div className="client-stack">
      <p>
        {m.whyOpportunity}: {anomaly ? (locale === "ar" ? anomaly.titleAr : anomaly.titleFr) : locale === "fr" ? "Règle de questionnaire publiée" : "قاعدة استبيان منشورة"}
      </p>
      {recommendation ? <p>{locale === "ar" ? recommendation.textAr : recommendation.textFr}</p> : null}
      <dl className="ws-lines">
        <Datum label={m.solutionLevel} value={labelSolutionLevel(locale, opportunity.solutionLevel)} />
        <Datum label={m.service} value={serviceName ?? m.serviceUnavailable} />
        {opportunity.missingFields.length ? <Datum label={m.missingFields} value={opportunity.missingFields
                  .map((field) =>
                    field === "published_solution_level"
                      ? locale === "fr"
                        ? "Niveau de solution publié à préciser"
                        : "تحديد مستوى الحل المنشور"
                      : field === "published_service"
                        ? locale === "fr"
                          ? "Service publié à préciser"
                          : "تحديد الخدمة المنشورة"
                        : typeof field === "string"
                          ? field
                          : m.completeRequired,
                  )
                  .join(", ")} /> : null}
        </dl>
      {opportunity.serviceRequestId ? (
          <Link
            className="client-ghost-link justify-self-start"
            href={`/${locale}/client/demandes/${opportunity.serviceRequestId}?${new URLSearchParams({ organizationId: detail.organizationId })}`}
          >
            {locale === "fr" ? "Consulter la demande créée" : "عرض الطلب الذي تم إنشاؤه"}
          </Link>
        ) : null}
      <p className="client-access-note">{m.humanDecision}</p>
    </div>
  );
}

function Datum({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd className={mono ? "break-all font-mono text-xs" : undefined} dir={mono ? "ltr" : "auto"}>
        {value || "—"}
      </dd>
    </div>
  );
}
function summarize(value: Record<string, unknown>) {
  const entries = Object.entries(value);
  return entries.length ? entries.map(([key, item]) => `${key}: ${textValue(item)}`).join(" · ") : "—";
}
function textValue(value: unknown) {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null || value === undefined) return "—";
  return JSON.stringify(value);
}
