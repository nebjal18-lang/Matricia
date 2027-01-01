import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { UserSearch } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { MatchingRunSummary } from "@/modules/client/data/rfq/model";
import { getRequestDetailMessages } from "./detail-messages";

export function MatchingHistory({ locale, runs }: { locale: Locale; runs: MatchingRunSummary[] }) {
  const m = getRequestDetailMessages(locale),
    date = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" });
  return (
    <section aria-labelledby="matching-history-title" data-testid="matching-history" className="client-card">
      <WorkspaceHeading id="matching-history-title" Icon={UserSearch} title={m.title} {...(runs.length === 0 ? { detail: m.empty } : {})} />
      {runs.length === 0 ? null : (
        <ol className="ws-cards" data-wide="true">
          {runs.map((run) => (
            <li key={run.id} data-testid="matching-run">
              <div className="ws-cards__head">
                <h3>{m.statuses[run.status]}</h3>
                <small>{date.format(new Date(run.startedAt))}</small>
              </div>
              <p>{run.eligibleCount} {m.eligible} · {run.evaluatedCount} {m.evaluated}</p>
              {run.criteria.length > 0 || run.exclusionReasons.length > 0 ? (
                <details className="ws-more">
                  <summary>{locale === "ar" ? "كيف تم الاختيار" : "Comment la sélection a été faite"}</summary>
                  {run.criteria.length > 0 ? (
                    <>
                      <h4>{m.criteria}</h4>
                      <ul>{run.criteria.map((criterion) => <li key={criterion}>{m.criteriaLabels[criterion as keyof typeof m.criteriaLabels] ?? (locale === "ar" ? "معيار آخر" : "Autre critère")}</li>)}</ul>
                    </>
                  ) : null}
                  {run.exclusionReasons.length > 0 ? (
                    <>
                      <h4>{m.excluded}</h4>
                      <ul>{run.exclusionReasons.map((reason) => <li key={reason.code}>{m.reasonLabels[reason.code as keyof typeof m.reasonLabels] ?? (locale === "ar" ? "سبب آخر" : "Autre motif")} · {reason.count}</li>)}</ul>
                    </>
                  ) : null}
                </details>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
