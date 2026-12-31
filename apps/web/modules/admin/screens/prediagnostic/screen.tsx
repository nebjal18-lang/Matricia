import { ChartColumn,FileUp,FlaskConical,Globe,History,Hourglass,MessageCircleQuestion,SlidersHorizontal } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { casablancaDateFormat,humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { domainIds,type PrediagnosticRules,type StartDomainId } from "@matricia/prediagnostic-engine";
import { thresholdKeys,type PrediagnosticRulesDashboard,type RuleVersionRow } from "@/modules/admin/data/prediagnostic-rules/model";
import type { PrediagnosticMeasure } from "@/modules/admin/data/prediagnostic-rules/repository";
import { formatSimulationAnswers,type SimulationInput,type SimulationResult,type SimulationStep } from "@/modules/admin/data/prediagnostic-rules/simulate";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { prediagnosticServiceLabel } from "@/modules/public/data/prediagnostic/service-names";
import { decidePrediagnosticRulesAction,importPrediagnosticRulesAction,proposePrediagnosticThresholdsAction } from "./actions";
import { prediagnosticRulesCopy } from "./copy";

type Locale = "fr" | "ar";
export type SimulatorView =
  { version: number; rules: PrediagnosticRules; input: SimulationInput; result: SimulationResult } | { version: number; rules: PrediagnosticRules; input: null; result: null };

const date = (value: string, locale: Locale) => casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

function serviceName(code: string, locale: Locale) {
  return prediagnosticServiceLabel(code, locale)?.name ?? code;
}

function domainName(domain: string, locale: Locale) {
  const copy = getDiagnosticDomainCopy(locale);
  return (domainIds as readonly string[]).includes(domain) ? copy.domains[domain as (typeof domainIds)[number]][0] : prediagnosticRulesCopy[locale].general;
}

function Hidden({ locale }: { locale: Locale }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="requestToken" value={randomUUID()} />
    </>
  );
}

function EffectiveDate({ id, name, locale }: { id: string; name: string; locale: Locale }) {
  const c = prediagnosticRulesCopy[locale];
  return (
    <WorkspaceField id={id} label={c.effectiveAt} hint={c.effectiveHelp}>
      <input id={id} name={name} type="date" dir="ltr" aria-describedby={`${id}-hint`} />
    </WorkspaceField>
  );
}

function Reason({ id, label }: { id: string; label: string }) {
  return (
    <WorkspaceField id={id} wide label={label}>
      <textarea id={id} name="reason" rows={2} required minLength={10} maxLength={1000} />
    </WorkspaceField>
  );
}

function PendingVersion({ locale, row, canWrite }: { locale: Locale; row: RuleVersionRow; canWrite: boolean }) {
  const c = prediagnosticRulesCopy[locale];
  return (
    <section className="client-card client-stack" aria-labelledby={`prediag-pending-${row.version}`} data-pending-version={row.version}>
      <WorkspaceHeading id={`prediag-pending-${row.version}`} Icon={Hourglass} tone="peach" title={c.pendingTitle(row.version)} detail={`${c.proposedOn} ${date(row.proposedAt, locale)}`}>
        <Link className="admin-soft-cta" href={`?v=${row.version}#simulateur`}>
          {c.simulatorTitle}
        </Link>
      </WorkspaceHeading>
      <p>{row.reason}</p>
      {!canWrite ? (
        <p className="text-sm">{c.readOnly}</p>
      ) : row.proposedByMe ? (
        <p className="text-sm" data-own-version>
          {c.ownVersion}
        </p>
      ) : (
        <form action={decidePrediagnosticRulesAction} className="ws-form">
          <Hidden locale={locale} />
          <input type="hidden" name="ruleVersionId" value={row.id} />
          <p className="ws-form__wide">{c.secondReview}</p>
          <Reason id={`prediag-decision-${row.version}`} label={c.decisionReason} />
          <EffectiveDate id={`prediag-effective-${row.version}`} name="effectiveAt" locale={locale} />
          <div className="ws-form__foot">
            <button type="submit" name="decision" value="approve" className="admin-primary-cta">
              {c.approve}
            </button>
            <button type="submit" name="decision" value="reject" className="admin-soft-cta">
              {c.reject}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function ProposeForms({ locale, live }: { locale: Locale; live: PrediagnosticRules }) {
  const c = prediagnosticRulesCopy[locale];
  return (
    <>
      <WorkspaceDisclosure Icon={SlidersHorizontal} tone="peach" title={c.thresholdsTitle} detail={`${c.thresholdsLead} ${c.proposeLead}`}>
      <form action={proposePrediagnosticThresholdsAction} className="ws-form">
        <Hidden locale={locale} />
        {thresholdKeys.map((name) => (
          <WorkspaceField key={name} id={`prediag-${name}`} label={c.thresholds[name]}>
            <input id={`prediag-${name}`} name={name} type="number" required min={1} max={30} step={1} dir="ltr" defaultValue={live.thresholds[name]} />
          </WorkspaceField>
        ))}
        <EffectiveDate id="prediag-thresholds-effective" name="effectiveFrom" locale={locale} />
        <Reason id="prediag-thresholds-reason" label={c.reasonLabel} />
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta">
            {c.propose}
          </button>
        </div>
      </form>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure Icon={FileUp} title={c.importTitle} detail={c.importLead}>
      <form action={importPrediagnosticRulesAction} className="ws-form">
        <Hidden locale={locale} />
        <WorkspaceField id="prediag-import-file" wide label={c.importFile}>
          <input id="prediag-import-file" name="rules" type="file" required accept="application/json,.json" />
        </WorkspaceField>
        <EffectiveDate id="prediag-import-effective" name="effectiveFrom" locale={locale} />
        <Reason id="prediag-import-reason" label={c.reasonLabel} />
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta">
            {c.propose}
          </button>
        </div>
      </form>
      </WorkspaceDisclosure>
    </>
  );
}

function Scores({ locale, step }: { locale: Locale; step: SimulationStep }) {
  const c = prediagnosticRulesCopy[locale];
  if (step.domainPoints.length) {
    return (
      <table className="client-space-table">
        <caption className="sr-only">{c.domainPoints}</caption>
        <thead>
          <tr>
            <th scope="col">{c.simulatorDomain}</th>
            <th scope="col">{c.points}</th>
          </tr>
        </thead>
        <tbody>
          {step.domainPoints.map((entry) => (
            <tr key={entry.domain}>
              <td>{domainName(entry.domain, locale)}</td>
              <td dir="ltr">{entry.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  if (!step.scores.length) return <p className="text-sm">{c.noScore}</p>;
  return (
    <div className="overflow-x-auto" role="region" aria-label={c.scoresCaption} tabIndex={0}>
      <table className="client-space-table" data-scores>
        <caption className="sr-only">{c.scoresCaption}</caption>
        <thead>
          <tr>
            <th scope="col">{c.service}</th>
            <th scope="col">{c.score}</th>
            <th scope="col">{c.urgent}</th>
            <th scope="col">{c.excluded}</th>
          </tr>
        </thead>
        <tbody>
          {step.scores.slice(0, 8).map((entry) => (
            <tr key={entry.service} data-service={entry.service}>
              <td>
                {serviceName(entry.service, locale)}
              </td>
              <td dir="ltr">{entry.score}</td>
              <td>{entry.urgent ? c.yes : ""}</td>
              <td>{entry.excluded ? c.yes : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function stepHref(view: SimulatorView & { input: SimulationInput }, answers: SimulationInput["answers"]) {
  const params = new URLSearchParams({ v: String(view.version), d: view.input.domain, s: view.input.sector, t: view.input.size });
  if (answers.length) params.set("r", formatSimulationAnswers(answers));
  return `?${params.toString()}#simulateur`;
}

function Step({ locale, view, step, index, last }: { locale: Locale; view: SimulatorView & { input: SimulationInput }; step: SimulationStep; index: number; last: boolean }) {
  const c = prediagnosticRulesCopy[locale];
  const { evaluation } = step;
  const answered = view.input.answers.slice(0, step.answered);
  return (
    <li className="ws-panel" data-sim-step={index}>
      <h3 className="font-semibold">{c.stepTitle(index)}</h3>
      {step.answer ? (
        <p className="text-sm">
          {c.stepAnswer} : <strong>{answerText(view.rules, step.answer.question, step.answer.option, locale)}</strong>
        </p>
      ) : null}
      <Scores locale={locale} step={step} />
      {evaluation.kind === "question" ? (
        <div className="space-y-2">
          <p>
            <strong>
              {c.stepQuestion} :
            </strong>{" "}
            {evaluation.question[locale]}
          </p>
          {last ? (
            <nav aria-label={c.chooseNext}>
              <ul className="flex flex-wrap gap-3">
                {evaluation.question.options.map((option) => (
                  <li key={option.id}>
                    <Link
                      className="admin-soft-cta"
                      data-sim-option={option.id}
                      href={stepHref(view, [...answered, { question: evaluation.question.id, option: option.id }])}
                    >
                      {option[locale]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </div>
      ) : evaluation.kind === "domain_found" ? (
        <p data-sim-domain-found>{c.stepDomainFound(domainName(evaluation.domain, locale), evaluation.points)}</p>
      ) : (
        <div className="space-y-1" data-sim-result>
          <p className="font-semibold">{c.stepResult}</p>
          {evaluation.needs.length ? (
            <ul className="list-disc ps-5">
              {evaluation.needs.map((need) => (
                <li key={need.service} data-sim-need={need.service}>
                  {serviceName(need.service, locale)} — {need.level === "NET" ? c.net : c.probable}
                  {need.urgent ? ` · ${c.urgent}` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p>{c.stepNoNeed}</p>
          )}
          {evaluation.toVerify.length ? (
            <p className="text-sm">
              {c.stepToVerify} : {evaluation.toVerify.map((item) => questionText(view.rules, item.question, locale) || item.question).join(" ; ")}
            </p>
          ) : null}
        </div>
      )}
    </li>
  );
}

function Simulator({ locale, versions, view }: { locale: Locale; versions: RuleVersionRow[]; view: SimulatorView | null }) {
  const c = prediagnosticRulesCopy[locale];
  if (!view) return null;
  const domains: StartDomainId[] = [...domainIds, "general"];
  const selectable = versions.filter((row) => row.status === "APPROVED" || row.status === "PENDING" || row.status === "SCHEDULED");
  return (
    <section id="simulateur" className="client-card client-stack scroll-mt-24" aria-labelledby="prediag-simulator-title">
      <WorkspaceHeading id="prediag-simulator-title" Icon={FlaskConical} tone="mint" title={c.simulatorTitle} detail={c.simulatorLead} />
      <form method="get" action="#simulateur" className="ws-form">
        <WorkspaceField id="sim-version" label={c.simulatorVersion}>
          <select id="sim-version" name="v" defaultValue={String(view.version)}>
            {selectable.map((row) => (
              <option key={row.id} value={row.version}>
                {c.liveVersion(row.version)} · {c.statuses[row.status]}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <WorkspaceField id="sim-domain" label={c.simulatorDomain}>
          <select id="sim-domain" name="d" defaultValue={view.input?.domain ?? "finance"}>
            {domains.map((domain) => (
              <option key={domain} value={domain}>
                {domainName(domain, locale)}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <WorkspaceField id="sim-sector" label={c.simulatorSector}>
          <select id="sim-sector" name="s" defaultValue={view.input?.sector ?? view.rules.sectors[0]?.code}>
            {view.rules.sectors.map((sector) => (
              <option key={sector.code} value={sector.code}>
                {sector[locale]}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <WorkspaceField id="sim-size" label={c.simulatorSize}>
          <select id="sim-size" name="t" defaultValue={view.input?.size ?? view.rules.sizes[0]?.code}>
            {view.rules.sizes.map((size) => (
              <option key={size.code} value={size.code}>
                {size[locale]}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <div className="ws-form__foot">
          <button type="submit" className="admin-primary-cta">
            {c.simulatorStart}
          </button>
          {view.input ? (
            <Link href={`?v=${view.version}#simulateur`} className="admin-soft-cta">
              {c.simulatorRestart}
            </Link>
          ) : null}
        </div>
      </form>
      {view.input && view.result ? (
        <>
          {view.result.status === "invalid" ? (
            <p role="alert" className="rounded-lg border p-3">
              {c.simulatorInvalid}
            </p>
          ) : null}
          <ol className="grid gap-3" data-simulation>
            {view.result.steps.map((step, index) => (
              <Step key={step.answered} locale={locale} view={view as SimulatorView & { input: SimulationInput }} step={step} index={index} last={index === view.result!.steps.length - 1} />
            ))}
          </ol>
        </>
      ) : null}
    </section>
  );
}

export const measurePeriods = [30, 90, 365] as const;
export type MeasureView = { periodDays: number; data: PrediagnosticMeasure | null };

/** The words the visitor chose, not the code of the choice. */
function answerText(rules: PrediagnosticRules, questionId: string, optionId: string, locale: Locale) {
  const question = [...rules.domains.flatMap((domain) => domain.questions), ...rules.general.questions].find((entry) => entry.id === questionId);
  return question?.options.find((option) => option.id === optionId)?.[locale] ?? optionId;
}

function questionText(rules: PrediagnosticRules | undefined, id: string, locale: Locale) {
  const question = rules ? [...rules.domains.flatMap((domain) => domain.questions), ...rules.general.questions].find((entry) => entry.id === id) : undefined;
  return question ? question[locale] : "";
}

function Measure({ locale, measure, rules }: { locale: Locale; measure: MeasureView; rules: PrediagnosticRules | undefined }) {
  const c = prediagnosticRulesCopy[locale];
  const data = measure.data;
  return (
    <section id="mesure" className="client-card client-stack scroll-mt-24" aria-labelledby="prediag-measure-title" data-measure>
      <WorkspaceHeading id="prediag-measure-title" Icon={ChartColumn} tone="coral" title={c.measureTitle} detail={c.measureLead(data?.follow_days ?? 60)} />
      <form method="get" action="#mesure" className="ws-form">
        <WorkspaceField id="measure-period" label={c.measurePeriod}>
          <select id="measure-period" name="periode" defaultValue={String(measure.periodDays)}>
            {measurePeriods.map((days) => (
              <option key={days} value={days}>
                {c.measureDays(days)}
              </option>
            ))}
          </select>
        </WorkspaceField>
        <div className="ws-form__foot">
          <button type="submit" className="admin-soft-cta">
            {c.measureShow}
          </button>
        </div>
      </form>
      {!data ? (
        <p role="alert">{c.measureUnavailable}</p>
      ) : data.saved === 0 ? (
        <p data-measure-empty>{c.measureEmpty}</p>
      ) : (
        <>
          <p data-measure-saved={data.saved}>{c.measureSaved(data.saved)}</p>
          <div className="overflow-x-auto" role="region" aria-label={c.measureNeeds} tabIndex={0}>
            <table className="client-space-table">
              <caption className="text-start font-medium">{c.measureNeeds}</caption>
              <thead>
                <tr>
                  <th scope="col">{c.service}</th>
                  <th scope="col">{c.detected}</th>
                  <th scope="col">{c.sameService}</th>
                  <th scope="col">{c.otherService}</th>
                  <th scope="col">{c.noRequest}</th>
                </tr>
              </thead>
              <tbody>
                {data.needs.slice(0, 30).map((need) => (
                  <tr key={`${need.service}-${need.level}`} data-measure-need={need.service}>
                    <td>
                      {serviceName(need.service, locale)} · {need.level === "NET" ? c.net : c.probable}
                    </td>
                    <td dir="ltr">{need.detected}</td>
                    <td dir="ltr">{need.same_service}</td>
                    <td dir="ltr">{need.other_service}</td>
                    <td dir="ltr">{need.no_request}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.questions.length ? (
            <div className="overflow-x-auto" role="region" aria-label={c.measureQuestions} tabIndex={0}>
              <table className="client-space-table">
                <caption className="text-start font-medium">{c.measureQuestions}</caption>
                <thead>
                  <tr>
                    <th scope="col">{c.question}</th>
                    <th scope="col">{c.answered}</th>
                    <th scope="col">{c.unknownAnswers}</th>
                    <th scope="col">{c.noneAnswers}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.questions.map((entry) => (
                    <tr key={entry.question} data-measure-question={entry.question}>
                      <td>
                        <span dir="ltr">{entry.question}</span> {questionText(rules, entry.question, locale)}
                      </td>
                      <td dir="ltr">{entry.answered}</td>
                      <td dir="ltr">{entry.unknown}</td>
                      <td dir="ltr">{entry.none}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </>
      )}
      <p className="text-sm">{c.measureRule}</p>
    </section>
  );
}

/** Administration › Catalogue › Prédiagnostic: live rules, four-eyes decisions, new versions, simulator and measure. */
export function PrediagnosticRulesScreen({
  locale,
  dashboard,
  result,
  issues,
  simulator,
  measure,
}: {
  locale: Locale;
  dashboard: PrediagnosticRulesDashboard;
  result: string | null;
  issues: string | null;
  simulator: SimulatorView | null;
  measure: MeasureView | null;
}) {
  const c = prediagnosticRulesCopy[locale];
  const live = dashboard.live;
  const pending = dashboard.versions.filter((row) => row.status === "PENDING");
  const sizes = live ? [...live.rules.domains.map((domain) => ({ id: domain.id as string, name: domainName(domain.id, locale), count: domain.questions.length })), { id: "general", name: c.general, count: live.rules.general.questions.length }] : [];
  const largest = Math.max(1, ...sizes.map((item) => item.count));
  const resultText = result && result in c.results ? c.results[result as keyof typeof c.results] : null;
  return (
    <div className="client-stack">
      {resultText ? (
        <div id="resultat" role="status" className="client-access-note" data-result={result}>
          <p>{resultText}</p>
          {issues ? (
            <p>
              {c.controls} : <span dir="ltr">{issues}</span>
            </p>
          ) : null}
        </div>
      ) : null}
      <WorkspaceFigures
        title={c.liveTitle}
        items={[
          { id: "version", label: c.liveTitle, value: live ? live.version : "—", tone: live ? "mint" : "coral", Icon: Globe },
          { id: "questions", label: c.questions, value: sizes.reduce((sum, item) => sum + item.count, 0), tone: "violet", Icon: MessageCircleQuestion },
          { id: "pending", label: locale === "ar" ? "إصدار بانتظار القرار" : "Version à valider", value: pending.length, tone: "peach", Icon: Hourglass },
        ]}
      />
      <section className="client-card client-stack" aria-labelledby="prediag-live-title" data-live-version={live?.version ?? ""}>
        <WorkspaceHeading id="prediag-live-title" Icon={Globe} tone="mint" title={live ? `${c.liveTitle} — ${c.liveVersion(live.version)}` : c.liveTitle} detail={locale === "ar" ? "ما يراه زوار الموقع اليوم." : "Ce que voient les visiteurs du site aujourd’hui."} />
        {live ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="grid content-start gap-3">
              <h3>{locale === "ar" ? "عدد الأسئلة حسب الموضوع" : "Questions par sujet"}</h3>
              <ul className="ws-bars">
                {sizes.map((item) => (
                  <li key={item.id}>
                    <span>{item.name}</span>
                    <strong>{item.count}</strong>
                    <i aria-hidden style={{ inlineSize: `${Math.round((item.count / largest) * 100)}%` }} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid content-start gap-3">
              <h3>{locale === "ar" ? "الإعدادات" : "Réglages"}</h3>
              <dl className="ws-lines">
                {thresholdKeys.map((name) => (
                  <div key={name}>
                    <dt>{c.thresholds[name]}</dt>
                    <dd>{live.rules.thresholds[name]}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        ) : (
          <p role="alert">{c.noLive}</p>
        )}
      </section>

      {pending.map((row) => (
        <PendingVersion key={row.id} locale={locale} row={row} canWrite={dashboard.canWrite} />
      ))}

      <Simulator locale={locale} versions={dashboard.versions} view={simulator} />

      {!dashboard.canWrite ? (
        <p className="client-access-note">{c.readOnly}</p>
      ) : pending.length ? (
        <p className="client-access-note">{c.pendingBlocks}</p>
      ) : live ? (
        <ProposeForms locale={locale} live={live.rules} />
      ) : null}

      {measure ? <Measure locale={locale} measure={measure} rules={live?.rules} /> : null}

      <WorkspaceDisclosure Icon={History} title={c.historyTitle} detail={locale === "ar" ? `عدد الإصدارات: ${dashboard.versions.length}.` : `${dashboard.versions.length} version(s).`}>
        <div className="overflow-x-auto" role="region" aria-label={c.historyTitle} tabIndex={0}>
          <table className="client-space-table">
            <caption className="sr-only">{c.historyTitle}</caption>
            <thead>
              <tr>
                <th scope="col">{c.version}</th>
                <th scope="col">{c.status}</th>
                <th scope="col">{c.effective}</th>
                <th scope="col">{c.reasonLabel}</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.versions.map((row) => (
                <tr key={row.id} data-version={row.version} data-status={row.status}>
                  <td dir="ltr">{row.version}</td>
                  <td>{c.statuses[row.status]}</td>
                  <td>{row.decision?.effectiveAt ? date(row.decision.effectiveAt, locale) : "—"}</td>
                  <td>{humanizeIsoDatesInText(row.decision ? `${c.decision} : ${row.decision.reason}` : (row.reason ?? ""), locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </WorkspaceDisclosure>
    </div>
  );
}
