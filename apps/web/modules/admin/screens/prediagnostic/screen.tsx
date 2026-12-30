import { casablancaDateFormat, humanizeIsoDatesInText } from "@/modules/shared/lib/format/display";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { domainIds, type PrediagnosticRules, type StartDomainId } from "@matricia/prediagnostic-engine";
import { thresholdKeys, type PrediagnosticRulesDashboard, type RuleVersionRow } from "@/modules/admin/data/prediagnostic-rules/model";
import type { PrediagnosticMeasure } from "@/modules/admin/data/prediagnostic-rules/repository";
import { formatSimulationAnswers, type SimulationInput, type SimulationResult, type SimulationStep } from "@/modules/admin/data/prediagnostic-rules/simulate";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { prediagnosticServiceLabel } from "@/modules/public/data/prediagnostic/service-names";
import { decidePrediagnosticRulesAction, importPrediagnosticRulesAction, proposePrediagnosticThresholdsAction } from "./actions";
import { prediagnosticRulesCopy } from "./copy";

type Locale = "fr" | "ar";
export type SimulatorView = { version: number; rules: PrediagnosticRules; input: SimulationInput; result: SimulationResult } | { version: number; rules: PrediagnosticRules; input: null; result: null };

const field = "min-h-11 rounded-lg border px-2";
const date = (value: string, locale: Locale) => casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

function serviceName(code: string, locale: Locale) {
  return prediagnosticServiceLabel(code, locale)?.name ?? code;
}

function domainName(domain: string, locale: Locale) {
  const copy = getDiagnosticDomainCopy(locale);
  return (domainIds as readonly string[]).includes(domain) ? copy.domains[domain as typeof domainIds[number]][0] : prediagnosticRulesCopy[locale].general;
}

function Hidden({ locale }: { locale: Locale }) {
  return <><input type="hidden" name="locale" value={locale} /><input type="hidden" name="requestToken" value={randomUUID()} /></>;
}

function EffectiveDate({ id, name, locale }: { id: string; name: string; locale: Locale }) {
  const c = prediagnosticRulesCopy[locale];
  return (
    <label htmlFor={id} className="grid gap-2">{c.effectiveAt}
      <input id={id} name={name} type="date" dir="ltr" className={field} aria-describedby={`${id}-help`} />
      <span id={`${id}-help`} className="text-sm">{c.effectiveHelp}</span>
    </label>
  );
}

function Reason({ id, label }: { id: string; label: string }) {
  return (
    <label htmlFor={id} className="grid gap-2">{label}
      <textarea id={id} name="reason" required minLength={10} maxLength={1000} className="min-h-24 rounded-lg border p-2" />
    </label>
  );
}

function PendingVersion({ locale, row, canWrite }: { locale: Locale; row: RuleVersionRow; canWrite: boolean }) {
  const c = prediagnosticRulesCopy[locale];
  return (
    <section className="client-card space-y-3 p-4" aria-labelledby={`prediag-pending-${row.version}`} data-pending-version={row.version}>
      <h2 id={`prediag-pending-${row.version}`} className="text-lg font-semibold">{c.pendingTitle(row.version)}</h2>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div><dt className="font-medium">{c.proposedOn}</dt><dd>{date(row.proposedAt, locale)}</dd></div>
        <div className="sm:col-span-2"><dt className="font-medium">{c.reasonLabel}</dt><dd>{row.reason}</dd></div>
      </dl>
      <p><Link className="underline underline-offset-4" href={`?v=${row.version}#simulateur`}>{c.simulatorTitle} — {c.liveVersion(row.version)}</Link></p>
      {!canWrite ? <p className="text-sm">{c.readOnly}</p> : row.proposedByMe ? <p className="text-sm" data-own-version>{c.ownVersion}</p> : (
        <form action={decidePrediagnosticRulesAction} className="grid gap-3">
          <Hidden locale={locale} />
          <input type="hidden" name="ruleVersionId" value={row.id} />
          <p className="text-sm">{c.secondReview}</p>
          <Reason id={`prediag-decision-${row.version}`} label={c.decisionReason} />
          <EffectiveDate id={`prediag-effective-${row.version}`} name="effectiveAt" locale={locale} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" name="decision" value="approve" className="admin-soft-cta inline-flex min-h-11 items-center">{c.approve}</button>
            <button type="submit" name="decision" value="reject" className="admin-btn-outline inline-flex min-h-11 items-center">{c.reject}</button>
          </div>
        </form>
      )}
    </section>
  );
}

function ProposeForms({ locale, live }: { locale: Locale; live: PrediagnosticRules }) {
  const c = prediagnosticRulesCopy[locale];
  return (
    <section className="client-card space-y-4 p-4" aria-labelledby="prediag-propose-title">
      <h2 id="prediag-propose-title" className="text-lg font-semibold">{c.proposeTitle}</h2>
      <p className="text-sm">{c.proposeLead}</p>
      <form action={proposePrediagnosticThresholdsAction} className="grid gap-3 rounded-lg border p-3" aria-labelledby="prediag-thresholds-title">
        <h3 id="prediag-thresholds-title" className="font-semibold">{c.thresholdsTitle}</h3>
        <p className="text-sm">{c.thresholdsLead}</p>
        <Hidden locale={locale} />
        <div className="grid gap-3 sm:grid-cols-2">
          {thresholdKeys.map((name) => (
            <label key={name} htmlFor={`prediag-${name}`} className="grid gap-1">{c.thresholds[name]}
              <input id={`prediag-${name}`} name={name} type="number" required min={1} max={30} step={1} dir="ltr" defaultValue={live.thresholds[name]} className={field} />
            </label>
          ))}
        </div>
        <EffectiveDate id="prediag-thresholds-effective" name="effectiveFrom" locale={locale} />
        <Reason id="prediag-thresholds-reason" label={c.reasonLabel} />
        <button type="submit" className="admin-soft-cta inline-flex min-h-11 w-fit items-center">{c.propose}</button>
      </form>
      <form action={importPrediagnosticRulesAction} className="grid gap-3 rounded-lg border p-3" aria-labelledby="prediag-import-title">
        <h3 id="prediag-import-title" className="font-semibold">{c.importTitle}</h3>
        <p className="text-sm">{c.importLead}</p>
        <Hidden locale={locale} />
        <label htmlFor="prediag-import-file" className="grid gap-2">{c.importFile}
          <input id="prediag-import-file" name="rules" type="file" required accept="application/json,.json" className={field} />
        </label>
        <EffectiveDate id="prediag-import-effective" name="effectiveFrom" locale={locale} />
        <Reason id="prediag-import-reason" label={c.reasonLabel} />
        <button type="submit" className="admin-soft-cta inline-flex min-h-11 w-fit items-center">{c.propose}</button>
      </form>
    </section>
  );
}

function Scores({ locale, step }: { locale: Locale; step: SimulationStep }) {
  const c = prediagnosticRulesCopy[locale];
  if (step.domainPoints.length) {
    return (
      <table className="client-table w-full">
        <caption className="sr-only">{c.domainPoints}</caption>
        <thead><tr><th scope="col">{c.simulatorDomain}</th><th scope="col">{c.points}</th></tr></thead>
        <tbody>{step.domainPoints.map((entry) => <tr key={entry.domain}><td>{domainName(entry.domain, locale)}</td><td dir="ltr">{entry.points}</td></tr>)}</tbody>
      </table>
    );
  }
  if (!step.scores.length) return <p className="text-sm">{c.noScore}</p>;
  return (
    <div className="overflow-x-auto" role="region" aria-label={c.scoresCaption} tabIndex={0}>
      <table className="client-table w-full" data-scores>
        <caption className="sr-only">{c.scoresCaption}</caption>
        <thead><tr><th scope="col">{c.service}</th><th scope="col">{c.score}</th><th scope="col">{c.urgent}</th><th scope="col">{c.excluded}</th></tr></thead>
        <tbody>
          {step.scores.slice(0, 8).map((entry) => (
            <tr key={entry.service} data-service={entry.service}>
              <td>{serviceName(entry.service, locale)} <span dir="ltr" className="text-sm">({entry.service})</span></td>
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
    <li className="rounded-xl border p-3 space-y-2" data-sim-step={index}>
      <h3 className="font-semibold">{c.stepTitle(index)}</h3>
      {step.answer ? <p className="text-sm">{c.stepAnswer} : <span dir="ltr">{step.answer.question} · {step.answer.option}</span></p> : null}
      <Scores locale={locale} step={step} />
      {evaluation.kind === "question" ? (
        <div className="space-y-2">
          <p><strong>{c.stepQuestion} ({evaluation.question.id}) :</strong> {evaluation.question[locale]}</p>
          {last ? (
            <nav aria-label={c.chooseNext}>
              <ul className="grid gap-2">
                {evaluation.question.options.map((option) => (
                  <li key={option.id}>
                    <Link className="inline-flex min-h-11 items-center underline underline-offset-4" data-sim-option={option.id}
                      href={stepHref(view, [...answered, { question: evaluation.question.id, option: option.id }])}>
                      {option.id} — {option[locale]}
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
              {evaluation.needs.map((need) => <li key={need.service} data-sim-need={need.service}>{serviceName(need.service, locale)} — {need.level === "NET" ? c.net : c.probable}{need.urgent ? ` · ${c.urgent}` : ""}</li>)}
            </ul>
          ) : <p>{c.stepNoNeed}</p>}
          {evaluation.toVerify.length ? <p className="text-sm">{c.stepToVerify} : <span dir="ltr">{evaluation.toVerify.map((item) => item.question).join(", ")}</span></p> : null}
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
    <section id="simulateur" className="client-card space-y-3 p-4" aria-labelledby="prediag-simulator-title">
      <h2 id="prediag-simulator-title" className="text-lg font-semibold">{c.simulatorTitle}</h2>
      <p className="text-sm">{c.simulatorLead}</p>
      <form method="get" action="#simulateur" className="grid gap-3 sm:grid-cols-2">
        <label htmlFor="sim-version" className="grid gap-1">{c.simulatorVersion}
          <select id="sim-version" name="v" defaultValue={String(view.version)} className={field}>
            {selectable.map((row) => <option key={row.id} value={row.version}>{c.liveVersion(row.version)} · {c.statuses[row.status]}</option>)}
          </select>
        </label>
        <label htmlFor="sim-domain" className="grid gap-1">{c.simulatorDomain}
          <select id="sim-domain" name="d" defaultValue={view.input?.domain ?? "finance"} className={field}>
            {domains.map((domain) => <option key={domain} value={domain}>{domainName(domain, locale)}</option>)}
          </select>
        </label>
        <label htmlFor="sim-sector" className="grid gap-1">{c.simulatorSector}
          <select id="sim-sector" name="s" defaultValue={view.input?.sector ?? view.rules.sectors[0]?.code} className={field}>
            {view.rules.sectors.map((sector) => <option key={sector.code} value={sector.code}>{sector[locale]}</option>)}
          </select>
        </label>
        <label htmlFor="sim-size" className="grid gap-1">{c.simulatorSize}
          <select id="sim-size" name="t" defaultValue={view.input?.size ?? view.rules.sizes[0]?.code} className={field}>
            {view.rules.sizes.map((size) => <option key={size.code} value={size.code}>{size[locale]}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <button type="submit" className="admin-soft-cta inline-flex min-h-11 items-center">{c.simulatorStart}</button>
          {view.input ? <Link href={`?v=${view.version}#simulateur`} className="admin-btn-outline inline-flex min-h-11 items-center">{c.simulatorRestart}</Link> : null}
        </div>
      </form>
      {view.input && view.result ? (
        <>
          {view.result.status === "invalid" ? <p role="alert" className="rounded-lg border p-3">{c.simulatorInvalid}</p> : null}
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

function questionText(rules: PrediagnosticRules | undefined, id: string, locale: Locale) {
  const question = rules ? [...rules.domains.flatMap((domain) => domain.questions), ...rules.general.questions].find((entry) => entry.id === id) : undefined;
  return question ? question[locale] : "";
}

function Measure({ locale, measure, rules }: { locale: Locale; measure: MeasureView; rules: PrediagnosticRules | undefined }) {
  const c = prediagnosticRulesCopy[locale];
  const data = measure.data;
  return (
    <section id="mesure" className="client-card space-y-3 p-4" aria-labelledby="prediag-measure-title" data-measure>
      <h2 id="prediag-measure-title" className="text-lg font-semibold">{c.measureTitle}</h2>
      <p className="text-sm">{c.measureLead(data?.follow_days ?? 60)}</p>
      <form method="get" action="#mesure" className="flex flex-wrap items-end gap-3">
        <label htmlFor="measure-period" className="grid gap-1">{c.measurePeriod}
          <select id="measure-period" name="periode" defaultValue={String(measure.periodDays)} className={field}>
            {measurePeriods.map((days) => <option key={days} value={days}>{c.measureDays(days)}</option>)}
          </select>
        </label>
        <button type="submit" className="admin-btn-outline inline-flex min-h-11 items-center">{c.measureShow}</button>
      </form>
      {!data ? <p role="alert">{c.measureUnavailable}</p> : data.saved === 0 ? <p data-measure-empty>{c.measureEmpty}</p> : (
        <>
          <p data-measure-saved={data.saved}>{c.measureSaved(data.saved)}</p>
          <div className="overflow-x-auto" role="region" aria-label={c.measureNeeds} tabIndex={0}>
            <table className="client-table w-full">
              <caption className="text-start font-medium">{c.measureNeeds}</caption>
              <thead><tr><th scope="col">{c.service}</th><th scope="col">{c.detected}</th><th scope="col">{c.sameService}</th><th scope="col">{c.otherService}</th><th scope="col">{c.noRequest}</th></tr></thead>
              <tbody>
                {data.needs.slice(0, 30).map((need) => (
                  <tr key={`${need.service}-${need.level}`} data-measure-need={need.service}>
                    <td>{serviceName(need.service, locale)} · {need.level === "NET" ? c.net : c.probable}</td>
                    <td dir="ltr">{need.detected}</td><td dir="ltr">{need.same_service}</td><td dir="ltr">{need.other_service}</td><td dir="ltr">{need.no_request}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.questions.length ? (
            <div className="overflow-x-auto" role="region" aria-label={c.measureQuestions} tabIndex={0}>
              <table className="client-table w-full">
                <caption className="text-start font-medium">{c.measureQuestions}</caption>
                <thead><tr><th scope="col">{c.question}</th><th scope="col">{c.answered}</th><th scope="col">{c.unknownAnswers}</th><th scope="col">{c.noneAnswers}</th></tr></thead>
                <tbody>
                  {data.questions.map((entry) => (
                    <tr key={entry.question} data-measure-question={entry.question}>
                      <td><span dir="ltr">{entry.question}</span> {questionText(rules, entry.question, locale)}</td>
                      <td dir="ltr">{entry.answered}</td><td dir="ltr">{entry.unknown}</td><td dir="ltr">{entry.none}</td>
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
export function PrediagnosticRulesScreen({ locale, dashboard, result, issues, simulator, measure }: {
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
  const resultText = result && result in c.results ? c.results[result as keyof typeof c.results] : null;
  return (
    <div className="space-y-5">
      {resultText ? (
        <div id="resultat" role="status" className="rounded-xl border p-4" data-result={result}>
          <p>{resultText}</p>
          {issues ? <p className="mt-2 text-sm">{c.controls} : <span dir="ltr">{issues}</span></p> : null}
        </div>
      ) : null}

      <section className="client-card space-y-3 p-4" aria-labelledby="prediag-live-title" data-live-version={live?.version ?? ""}>
        <h2 id="prediag-live-title" className="text-lg font-semibold">{c.liveTitle}</h2>
        {live ? (
          <>
            <p>{c.liveVersion(live.version)}</p>
            <dl className="grid gap-2 sm:grid-cols-2">
              {thresholdKeys.map((name) => <div key={name}><dt className="font-medium">{c.thresholds[name]}</dt><dd dir="ltr">{live.rules.thresholds[name]}</dd></div>)}
            </dl>
            <ul className="grid gap-1 text-sm sm:grid-cols-2">
              {live.rules.domains.map((domain) => <li key={domain.id}>{domainName(domain.id, locale)} : {domain.questions.length} {c.questions.toLowerCase()}</li>)}
              <li>{c.general} : {live.rules.general.questions.length} {c.questions.toLowerCase()}</li>
            </ul>
          </>
        ) : <p role="alert">{c.noLive}</p>}
      </section>

      {pending.map((row) => <PendingVersion key={row.id} locale={locale} row={row} canWrite={dashboard.canWrite} />)}

      {!dashboard.canWrite ? <p className="rounded-xl border p-4 text-sm">{c.readOnly}</p>
        : pending.length ? <p className="rounded-xl border p-4 text-sm">{c.pendingBlocks}</p>
        : live ? <ProposeForms locale={locale} live={live.rules} /> : null}

      <Simulator locale={locale} versions={dashboard.versions} view={simulator} />

      {measure ? <Measure locale={locale} measure={measure} rules={live?.rules} /> : null}

      <section className="client-card space-y-3 p-4" aria-labelledby="prediag-history-title">
        <h2 id="prediag-history-title" className="text-lg font-semibold">{c.historyTitle}</h2>
        <div className="overflow-x-auto" role="region" aria-label={c.historyTitle} tabIndex={0}>
          <table className="client-table w-full">
            <caption className="sr-only">{c.historyTitle}</caption>
            <thead><tr><th scope="col">{c.version}</th><th scope="col">{c.status}</th><th scope="col">{c.effective}</th><th scope="col">{c.reasonLabel}</th></tr></thead>
            <tbody>
              {dashboard.versions.map((row) => (
                <tr key={row.id} data-version={row.version} data-status={row.status}>
                  <td dir="ltr">{row.version}</td>
                  <td>{c.statuses[row.status]}</td>
                  <td>{row.decision?.effectiveAt ? date(row.decision.effectiveAt, locale) : "—"}</td>
                  <td>{humanizeIsoDatesInText(row.decision ? `${c.decision} : ${row.decision.reason}` : row.reason ?? "", locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
