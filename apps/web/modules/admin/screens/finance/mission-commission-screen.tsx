import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { randomUUID } from "node:crypto";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { MissionCommissionDashboard, MissionCommissionRule } from "@/modules/admin/data/mission-commission/model";
import { missionCommissionCaseCodes } from "@/modules/admin/data/mission-commission/model";
import { decideMissionCommissionRuleAction, proposeMissionCommissionRuleAction } from "./mission-commission-actions";
import { feeCategoryLabel, missionCommissionCopy } from "./mission-commission-copy";

/** Minor units (exact decimal string) to "1 700,00 MAD" without floating-point arithmetic. */
export function formatMinorMad(value: string, locale: Locale): string {
  const negative = value.startsWith("-");
  const digits = (negative ? value.slice(1) : value).padStart(3, "0");
  const whole = BigInt(digits.slice(0, -2));
  const format = new Intl.NumberFormat(locale === "ar" ? "ar-MA" : "fr-MA", { numberingSystem: "latn" });
  const decimal = locale === "ar" ? "." : ",";
  return `${negative ? "-" : ""}${format.format(whole)}${decimal}${digits.slice(-2)} MAD`;
}

/** Shares the database forces to zero (IT excludes Asma; only the bonus pays the inviter; F and PRIME have no franchisee). */
function fixedZero(code: string, field: string): boolean {
  if (field === "asma_matricia") return code === "E";
  if (field === "inviting_provider") return code !== "PRIME" && code !== "PRIME_FRANCHISE";
  if (field === "franchisee") return code === "F" || code === "PRIME";
  return false;
}

/** Basis points to a percentage label, integer arithmetic only. */
function bpsLabel(bps: number, locale: Locale): string {
  const decimals = bps % 100;
  const text = decimals === 0 ? String(Math.trunc(bps / 100)) : `${Math.trunc(bps / 100)}${locale === "ar" ? "." : ","}${String(decimals).padStart(2, "0")}`;
  return `${text} %`;
}

function dateLabel(value: string | null, locale: Locale): string {
  if (!value) return "—";
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short", numberingSystem: "latn" }).format(new Date(value));
}

function CasesTable({ rule, locale, caption }: { rule: MissionCommissionRule; locale: Locale; caption: string }) {
  const c = missionCommissionCopy[locale];
  return (
    <div className="overflow-x-auto" role="region" aria-label={caption} tabIndex={0}>
      <table className="client-table w-full">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">{c.caseCol}</th><th scope="col">{c.franchisee}</th><th scope="col">{c.neoxa}</th><th scope="col">{c.asma}</th><th scope="col">{c.inviter}</th></tr></thead>
        <tbody>
          {rule.cases.map((item) => (
            <tr key={item.case_code}>
              <th scope="row">{c.cases[item.case_code]}</th>
              <td dir="ltr">{item.franchisee}/{item.denominator}</td>
              <td dir="ltr">{item.neoxa_jalil}/{item.denominator}</td>
              <td dir="ltr">{item.asma_matricia}/{item.denominator}</td>
              <td dir="ltr">{item.inviting_provider}/{item.denominator}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MissionCommissionScreen({ locale, dashboard, result }: { locale: Locale; dashboard: MissionCommissionDashboard; result: string | null }) {
  const c = missionCommissionCopy[locale];
  const active = dashboard.active;
  const resultText = result && result in c.results ? c.results[result as keyof typeof c.results] : null;
  const pending = dashboard.versions.filter((rule) => rule.status === "PENDING");
  const defaults = active ?? dashboard.versions[0] ?? null;
  return (
    <div className="space-y-5">
      {resultText ? <p id="resultat" role="status" className="rounded-xl border p-4">{resultText}</p> : null}

      <section className="client-card space-y-3 p-4" aria-labelledby="commission-active-title">
        <h2 id="commission-active-title">{c.activeTitle}</h2>
        {active ? <>
          <dl className="grid gap-2 sm:grid-cols-2">
            <div><dt>{c.version}</dt><dd>V{active.version}</dd></div>
            <div><dt>{c.effective}</dt><dd>{dateLabel(active.effective_at, locale)}</dd></div>
            <div><dt>{c.rate}</dt><dd>{bpsLabel(active.commission_rate_bps, locale)}</dd></div>
            <div><dt>{c.subcontractor}</dt><dd>{bpsLabel(10_000 - active.commission_rate_bps, locale)}</dd></div>
            <div><dt>{c.providerClientRate}</dt><dd>{bpsLabel(active.provider_client_commission_rate_bps, locale)}</dd></div>
            <div className="sm:col-span-2"><dt>{c.fees}</dt><dd>{active.fee_categories.map((code) => feeCategoryLabel(code, locale)).join(locale === "ar" ? "، " : ", ")}</dd></div>
          </dl>
          <h3>{c.casesTitle}</h3>
          <CasesTable rule={active} locale={locale} caption={c.casesTitle} />
          <p className="text-sm">{c.rounding}</p>
        </> : <p>{c.noActive}</p>}
      </section>

      {active ? <section className="client-card space-y-3 p-4" aria-labelledby="commission-example-title">
        <h2 id="commission-example-title">{c.exampleTitle}</h2>
        <p>{c.exampleLead(formatMinorMad(dashboard.example.price_ex_tax_minor, locale), formatMinorMad(dashboard.example.fees_minor, locale))}</p>
        <div className="overflow-x-auto" role="region" aria-label={c.exampleTitle} tabIndex={0}>
          <table className="client-table w-full">
            <caption className="sr-only">{c.exampleTitle}</caption>
            <thead><tr><th scope="col">{c.caseCol}</th><th scope="col">{c.net}</th><th scope="col">{c.franchisee}</th><th scope="col">{c.neoxa}</th><th scope="col">{c.asma}</th><th scope="col">{c.inviter}</th></tr></thead>
            <tbody>
              {dashboard.example.cases.map((item) => (
                <tr key={item.case_code}>
                  <th scope="row">{c.cases[item.case_code]}</th>
                  <td dir="ltr">{formatMinorMad(item.net_commission_minor, locale)}</td>
                  {(["FRANCHISEE", "NEOXA_JALIL", "ASMA_MATRICIA", "INVITING_PROVIDER"] as const).map((code) => (
                    <td key={code} dir="ltr">{formatMinorMad(item.shares.find((share) => share.beneficiary_code === code)?.amount_minor ?? "0", locale)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {dashboard.example.cases[0] ? <p className="text-sm">{c.commission} : {formatMinorMad(dashboard.example.cases[0].commission_minor, locale)} · {c.subcontractor} : {formatMinorMad(dashboard.example.cases[0].subcontractor_minor, locale)}</p> : null}
      </section> : null}

      {pending.length && dashboard.can_write ? pending.map((rule) => (
        <section key={rule.id} className="client-card space-y-3 p-4" aria-labelledby={`commission-decide-${rule.version}`}>
          <h2 id={`commission-decide-${rule.version}`}>{c.decideTitle} — V{rule.version}</h2>
          <p>{c.rate} : {bpsLabel(rule.commission_rate_bps, locale)} · {c.effective} : {dateLabel(rule.effective_from, locale)}</p>
          <CasesTable rule={rule} locale={locale} caption={`${c.casesTitle} V${rule.version}`} />
          <p className="text-sm">{c.secondReview}</p>
          <form action={decideMissionCommissionRuleAction} className="grid gap-3">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="ruleVersionId" value={rule.id} />
            <input type="hidden" name="contentHash" value={rule.content_hash} />
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <label htmlFor={`decision-reason-${rule.version}`} className="grid gap-2">{c.decisionReason}
              <textarea id={`decision-reason-${rule.version}`} name="reason" required minLength={10} maxLength={1000} className="min-h-24 rounded-lg border p-2" />
            </label>
            <div className="flex flex-wrap gap-3">
              <button type="submit" name="decision" value="approve" className="admin-soft-cta inline-flex min-h-11 items-center">{c.approve}</button>
              <button type="submit" name="decision" value="reject" className="admin-btn-outline inline-flex min-h-11 items-center">{c.reject}</button>
            </div>
          </form>
        </section>
      )) : null}

      {dashboard.can_write ? <section className="client-card space-y-3 p-4" aria-labelledby="commission-form-title">
        <h2 id="commission-form-title">{c.formTitle}</h2>
        <p>{c.formLead}</p>
        <form action={proposeMissionCommissionRuleAction} className="grid gap-4">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="idempotencyKey" value={randomUUID()} />
          <label htmlFor="commission-rate" className="grid gap-2">{c.rateLabel}
            <input id="commission-rate" name="rate" required inputMode="decimal" pattern="\d{1,3}([.,]\d{1,2})?" dir="ltr" defaultValue={defaults ? bpsLabel(defaults.commission_rate_bps, "fr").replace(" %", "") : ""} className="min-h-11 rounded-lg border px-2" />
          </label>
          <label htmlFor="commission-provider-client-rate" className="grid gap-2">{c.providerClientRateLabel}
            <input id="commission-provider-client-rate" name="providerClientRate" required inputMode="decimal" pattern="\d{1,3}([.,]\d{1,2})?" dir="ltr" defaultValue={defaults ? bpsLabel(defaults.provider_client_commission_rate_bps, "fr").replace(" %", "") : ""} className="min-h-11 rounded-lg border px-2" />
          </label>
          {missionCommissionCaseCodes.map((code) => {
            const current = defaults?.cases.find((item) => item.case_code === code);
            return (
              <fieldset key={code} className="grid gap-2 rounded-lg border p-3">
                <legend>{c.cases[code]}</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {([["franchisee", c.franchisee, current?.franchisee], ["neoxa_jalil", c.neoxa, current?.neoxa_jalil], ["asma_matricia", c.asma, current?.asma_matricia], ["inviting_provider", c.inviter, current?.inviting_provider], ["denominator", c.denominator, current?.denominator]] as const).map(([field, label, value]) => (
                    <label key={field} htmlFor={`case-${code}-${field}`} className="grid gap-1 text-sm">{label}
                      <input id={`case-${code}-${field}`} name={`${code}.${field}`} type="number" required min={field === "denominator" ? 1 : 0} max={fixedZero(code, field) ? 0 : 1000000} step={1} dir="ltr" defaultValue={value ?? ""} className="min-h-11 rounded-lg border px-2" />
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
          <label htmlFor="commission-fees" className="grid gap-2">{c.feesLabel}
            <input id="commission-fees" name="feeCategories" required dir="ltr" defaultValue={defaults?.fee_categories.join(", ") ?? ""} className="min-h-11 rounded-lg border px-2" />
          </label>
          <label htmlFor="commission-effective" className="grid gap-2">{c.effectiveLabel}
            <input id="commission-effective" name="effectiveFrom" type="date" dir="ltr" className="min-h-11 rounded-lg border px-2" />
          </label>
          <label htmlFor="commission-reason" className="grid gap-2">{c.reasonInput}
            <textarea id="commission-reason" name="reason" required minLength={10} maxLength={1000} className="min-h-24 rounded-lg border p-2" />
          </label>
          <button type="submit" className="admin-soft-cta inline-flex min-h-11 items-center justify-self-start">{c.submit}</button>
        </form>
      </section> : <p role="note" className="rounded-xl border p-4">{c.readOnly}</p>}

      <section className="client-card space-y-3 p-4" aria-labelledby="commission-history-title">
        <h2 id="commission-history-title">{c.historyTitle}</h2>
        <PagedList as="ol" className="space-y-3" pageSize={10} locale={locale} label={c.historyTitle} items={
          dashboard.versions.map((rule) => (
            <li key={rule.id} className="rounded-lg border p-3">
              <p><strong>V{rule.version}</strong> · {c.status[rule.status]} · {c.rate} {bpsLabel(rule.commission_rate_bps, locale)}</p>
              <p className="text-sm">{c.proposedAt} {dateLabel(rule.proposed_at, locale)} · {c.effective} {dateLabel(rule.effective_at ?? rule.effective_from, locale)}</p>
              <p className="text-sm">{c.reasonLabel} : {rule.reason}</p>
              {rule.decision_reason ? <p className="text-sm">{c.reasonLabel} ({c.status[rule.status]}) : {rule.decision_reason}</p> : null}
              {rule.self_approved_in_bootstrap ? <p className="text-sm">{c.bootstrap}</p> : null}
            </li>
          ))} />
      </section>
    </div>
  );
}
