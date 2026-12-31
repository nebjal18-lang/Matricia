import { CalendarClock } from "lucide-react";
import type { DisputeDetail } from "@/modules/shared/lib/disputes/model";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMinorAmount } from "@/modules/shared/lib/disputes/model";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import type { DisputeMessages } from "./messages";

/** Contract deadlines of a dispute, then its decisions, appeal and replacement. Same record for both parties. */
export function DisputeRecord({ d, m, locale }: { d: DisputeDetail; m: DisputeMessages; locale: Locale }) {
  const ar = locale === "ar";
  const date = casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" });
  const deadlines = [
    [m.deadline, d.responseDueAt],
    [m.reviewDeadline, d.reviewDueAt],
    [ar ? "أجل التصحيح" : "Échéance de correction", d.correctionDueAt ?? null],
    [m.appealDeadline, d.appealDueAt],
  ] as const;
  return (
    <WorkspaceDisclosure
      id="deadlines"
      Icon={CalendarClock}
      title={ar ? "الآجال والقرارات" : "Délais et décisions"}
      detail={ar ? "آجال العقد، والقرارات إن وجدت." : "Les délais du contrat, et les décisions s’il y en a."}
      open={d.decisions.length > 0}
    >
      <dl className="ws-lines">
        {deadlines.map(([label, value]) =>
          value ? (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <time dateTime={value}>{date.format(new Date(value))}</time>
              </dd>
            </div>
          ) : null,
        )}
        <div>
          <dt>{m.policy}</dt>
          <dd>
            <bdi>{d.policyVersion}</bdi>
          </dd>
        </div>
        {d.businessCalendarVersion ? (
          <div>
            <dt>{ar ? "التقويم المستخدم" : "Calendrier appliqué"}</dt>
            <dd>
              <bdi>{d.businessCalendarVersion}</bdi>
            </dd>
          </div>
        ) : null}
      </dl>
      <p className="client-access-note">{ar ? "تحتسب أيام العمل حسب تقويم العقد." : "Les jours ouvrables suivent le calendrier du contrat."}</p>
      {d.decisions.map((item) => (
        <article key={item.id} className="ws-panel">
          <h3>
            {m.decisionNumber}
            {item.number} · {m.outcomes[item.outcome]}
          </h3>
          <p>{item.reason}</p>
        </article>
      ))}
      {d.appeal ? (
        <article className="ws-panel">
          <h3>{m.appealTitle}</h3>
          <p>{d.appeal.grounds}</p>
        </article>
      ) : null}
      {d.reassignment ? (
        <article className="ws-panel">
          <h3>{m.reassignment}</h3>
          <dl className="ws-lines">
            <div>
              <dt>{m.originalCost}</dt>
              <dd>
                <bdi dir="ltr">{formatMinorAmount(d.reassignment.originalCostMinor, d.reassignment.currency, locale)}</bdi>
              </dd>
            </div>
            <div>
              <dt>{m.costDelta}</dt>
              <dd>
                <bdi dir="ltr">{formatMinorAmount(d.reassignment.costDeltaMinor ?? "0", d.reassignment.currency, locale)}</bdi>
              </dd>
            </div>
          </dl>
        </article>
      ) : null}
    </WorkspaceDisclosure>
  );
}
