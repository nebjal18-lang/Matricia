import { casablancaDateFormat, formatMinorAmount } from "@/modules/shared/lib/format/display";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { randomUUID } from "node:crypto";
import { Calculator,Handshake,History,Hourglass,PencilLine,Percent,Split,UserPlus } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { MissionCommissionDashboard,MissionCommissionRule } from "@/modules/admin/data/mission-commission/model";
import { missionCommissionCaseCodes } from "@/modules/admin/data/mission-commission/model";
import { decideMissionCommissionRuleAction,proposeMissionCommissionRuleAction } from "./mission-commission-actions";
import { feeCategoryLabel,knownFeeCategories,missionCommissionCopy } from "./mission-commission-copy";

/** Minor units (exact decimal string) to "1 700,00 MAD" without floating-point arithmetic. */
export function formatMinorMad(value: string, locale: Locale): string {
  return formatMinorAmount(value, "MAD", locale);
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
    <div className="client-table-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table className="client-space-table">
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
  const c = missionCommissionCopy[locale], f = formCopy[locale];
  const active = dashboard.active;
  const resultText = result && result in c.results ? c.results[result as keyof typeof c.results] : null;
  const pending = dashboard.versions.filter((rule) => rule.status === "PENDING");
  const defaults = active ?? dashboard.versions[0] ?? null;
  const fees = [...new Set([...knownFeeCategories, ...(defaults?.fee_categories ?? [])])];
  return (
    <>
      {resultText ? <p id="resultat" role="status" className="client-card">{resultText}</p> : null}
      {active ? (
        <WorkspaceFigures title={f.figures} items={[
          { id: "rate", label: c.rate, value: <bdi>{bpsLabel(active.commission_rate_bps, locale)}</bdi>, note: f.version(active.version), tone: "violet", Icon: Percent },
          { id: "provider", label: c.subcontractor, value: <bdi>{bpsLabel(10_000 - active.commission_rate_bps, locale)}</bdi>, note: f.ofPrice, tone: "mint", Icon: Handshake },
          { id: "invited", label: f.invited, value: <bdi>{bpsLabel(active.provider_client_commission_rate_bps, locale)}</bdi>, note: f.invitedNote, tone: "peach", Icon: UserPlus },
          { id: "pending", label: f.pending, value: pending.length, note: pending.length ? undefined : f.nothing, tone: "coral", Icon: Hourglass },
        ]} />
      ) : null}

      {pending.length && dashboard.can_write ? pending.map((rule) => (
        <section key={rule.id} className="client-card" aria-labelledby={`commission-decide-${rule.version}`}>
          <WorkspaceHeading id={`commission-decide-${rule.version}`} Icon={Hourglass} tone="coral" title={`${c.decideTitle} — V${rule.version}`} detail={c.secondReview} />
          <p>{c.rate} : <bdi>{bpsLabel(rule.commission_rate_bps, locale)}</bdi> · {c.effective} : {dateLabel(rule.effective_from, locale)}</p>
          <CasesTable rule={rule} locale={locale} caption={`${c.casesTitle} V${rule.version}`} />
          <form action={decideMissionCommissionRuleAction} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="ruleVersionId" value={rule.id} />
            <input type="hidden" name="contentHash" value={rule.content_hash} />
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <WorkspaceField id={`decision-reason-${rule.version}`} label={c.decisionReason} wide>
              <textarea id={`decision-reason-${rule.version}`} name="reason" required minLength={10} maxLength={1000} />
            </WorkspaceField>
            <div className="ws-form__foot">
              <button type="submit" name="decision" value="approve" className="admin-primary-cta">{c.approve}</button>
              <button type="submit" name="decision" value="reject" className="admin-soft-cta">{c.reject}</button>
            </div>
          </form>
        </section>
      )) : null}

      {active ? (
        <section className="client-card" aria-labelledby="commission-active-title">
          <WorkspaceHeading id="commission-active-title" Icon={Split} title={c.casesTitle} detail={`${f.version(active.version)} · ${c.effective} ${dateLabel(active.effective_at, locale)}`} />
          <CasesTable rule={active} locale={locale} caption={c.casesTitle} />
          <dl className="ws-lines"><div><dt>{c.fees}</dt><dd>{active.fee_categories.map((code) => feeCategoryLabel(code, locale)).join(locale === "ar" ? "، " : ", ")}</dd></div></dl>
          <p className="text-sm">{c.rounding}</p>
        </section>
      ) : <WorkspaceEmpty Icon={Percent} title={c.noActive} detail={dashboard.can_write ? f.noActiveLead : c.readOnly} />}

      {active ? (
        <section className="client-card" aria-labelledby="commission-example-title">
          <WorkspaceHeading id="commission-example-title" Icon={Calculator} tone="mint" title={c.exampleTitle} detail={c.exampleLead(formatMinorMad(dashboard.example.price_ex_tax_minor, locale), formatMinorMad(dashboard.example.fees_minor, locale))} />
          <div className="client-table-wrap" role="region" aria-label={c.exampleTitle} tabIndex={0}>
            <table className="client-space-table">
              <caption className="sr-only">{c.exampleTitle}</caption>
              <thead><tr><th scope="col">{c.caseCol}</th><th scope="col">{c.net}</th><th scope="col">{c.franchisee}</th><th scope="col">{c.neoxa}</th><th scope="col">{c.asma}</th><th scope="col">{c.inviter}</th></tr></thead>
              <tbody>
                {dashboard.example.cases.map((item) => (
                  <tr key={item.case_code}>
                    <th scope="row">{c.cases[item.case_code]}</th>
                    <td><bdi dir="ltr">{formatMinorMad(item.net_commission_minor, locale)}</bdi></td>
                    {(["FRANCHISEE", "NEOXA_JALIL", "ASMA_MATRICIA", "INVITING_PROVIDER"] as const).map((code) => {
                      const amount = item.shares.find((share) => share.beneficiary_code === code)?.amount_minor ?? "0";
                      return <td key={code}>{BigInt(amount) === BigInt(0) ? "—" : <bdi dir="ltr">{formatMinorMad(amount, locale)}</bdi>}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {dashboard.example.cases[0] ? <p className="text-sm">{c.commission} : <bdi>{formatMinorMad(dashboard.example.cases[0].commission_minor, locale)}</bdi> · {c.subcontractor} : <bdi>{formatMinorMad(dashboard.example.cases[0].subcontractor_minor, locale)}</bdi></p> : null}
        </section>
      ) : null}

      {dashboard.can_write ? (
        <WorkspaceDisclosure Icon={PencilLine} title={c.formTitle} detail={f.formHint}>
          <p className="mb-4">{c.formLead}</p>
          <form action={proposeMissionCommissionRuleAction} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="idempotencyKey" value={randomUUID()} />
            <RateField id="commission-rate" name="rate" label={c.rateLabel} bps={defaults?.commission_rate_bps} />
            <RateField id="commission-provider-client-rate" name="providerClientRate" label={c.providerClientRateLabel} bps={defaults?.provider_client_commission_rate_bps} />
            {missionCommissionCaseCodes.map((code) => {
              const current = defaults?.cases.find((item) => item.case_code === code);
              const fields = [["franchisee", c.franchisee, current?.franchisee], ["neoxa_jalil", c.neoxa, current?.neoxa_jalil], ["asma_matricia", c.asma, current?.asma_matricia], ["inviting_provider", c.inviter, current?.inviting_provider], ["denominator", c.denominator, current?.denominator]] as const;
              return (
                <fieldset key={code} className="ws-form__wide">
                  <legend>{c.cases[code]}</legend>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {fields.map(([field, label, value]) => (
                      <WorkspaceField key={field} id={`case-${code}-${field}`} label={label}>
                        <input id={`case-${code}-${field}`} name={`${code}.${field}`} type="number" required min={field === "denominator" ? 1 : 0} max={fixedZero(code, field) ? 0 : 1000000} step={1} dir="ltr" defaultValue={value ?? ""} />
                      </WorkspaceField>
                    ))}
                  </div>
                </fieldset>
              );
            })}
            <fieldset className="ws-form__wide">
              <legend>{c.fees}</legend>
              {fees.map((code) => (
                <label key={code} className="ws-check"><input type="checkbox" name="feeCategories" value={code} defaultChecked={defaults ? defaults.fee_categories.includes(code) : true} />{feeCategoryLabel(code, locale)}</label>
              ))}
            </fieldset>
            <WorkspaceField id="commission-effective" label={c.effectiveLabel}><input id="commission-effective" name="effectiveFrom" type="date" dir="ltr" /></WorkspaceField>
            <WorkspaceField id="commission-reason" label={c.reasonInput} wide><textarea id="commission-reason" name="reason" required minLength={10} maxLength={1000} /></WorkspaceField>
            <div className="ws-form__foot"><button type="submit" className="admin-primary-cta">{c.submit}</button></div>
          </form>
        </WorkspaceDisclosure>
      ) : active ? <p role="note" className="client-card">{c.readOnly}</p> : null}

      <section className="client-card" aria-labelledby="commission-history-title">
        <WorkspaceHeading id="commission-history-title" Icon={History} tone="peach" title={c.historyTitle} detail={f.historyLead} />
        <PagedList
          as="ol" className="ws-cards" pageSize={6} locale={locale} label={c.historyTitle}
          items={dashboard.versions.map((rule) => (
            <li key={rule.id}>
              <div className="ws-cards__head"><h3>{f.version(rule.version)}</h3><span className="client-status-chip" data-tone={rule.status === "APPROVED" ? "mint" : rule.status === "PENDING" ? "peach" : "coral"}>{c.status[rule.status]}</span></div>
              <dl className="ws-lines">
                <div><dt>{c.rate}</dt><dd><bdi>{bpsLabel(rule.commission_rate_bps, locale)}</bdi></dd></div>
                <div><dt>{c.proposedAt}</dt><dd>{dateLabel(rule.proposed_at, locale)}</dd></div>
                <div><dt>{c.effective}</dt><dd>{dateLabel(rule.effective_at ?? rule.effective_from, locale)}</dd></div>
              </dl>
              <p>{c.reasonLabel} : {rule.reason}</p>
              {rule.decision_reason ? <p>{c.reasonLabel} ({c.status[rule.status]}) : {rule.decision_reason}</p> : null}
              {rule.self_approved_in_bootstrap ? <p>{c.bootstrap}</p> : null}
            </li>
          ))}
        />
      </section>
    </>
  );
}

function RateField({ id, name, label, bps }: { id: string; name: string; label: string; bps: number | undefined }) {
  return (
    <WorkspaceField id={id} label={label}>
      <input id={id} name={name} required inputMode="decimal" pattern="\d{1,3}([.,]\d{1,2})?" dir="ltr" defaultValue={bps === undefined ? "" : bpsLabel(bps, "fr").replace(" %", "")} />
    </WorkspaceField>
  );
}

const formCopy = {
  fr: {
    figures: "Chiffres clés de la règle", version: (value: number) => `Version ${value}`, ofPrice: "du prix hors taxe", invited: "Client invité par le sous-traitant", invitedNote: "commission sur leurs missions communes",
    pending: "Versions à décider", nothing: "Rien à décider", formHint: "Les missions déjà réparties gardent leur version.", historyLead: "Chaque version proposée, avec son motif et sa décision.",
    noActiveLead: "Proposez une version ci-dessous. Une autre personne l’approuve, puis elle s’applique.",
  },
  ar: {
    figures: "الأرقام الأساسية للقاعدة", version: (value: number) => `النسخة ${value}`, ofPrice: "من الثمن دون ضريبة", invited: "عميل دعاه المتعاقد من الباطن", invitedNote: "عمولة مهامهما المشتركة",
    pending: "نسخ تنتظر القرار", nothing: "لا قرار مطلوب", formHint: "المهام الموزعة سابقاً تحتفظ بنسختها.", historyLead: "كل نسخة مقترحة مع سببها وقرارها.",
    noActiveLead: "اقترحوا نسخة أدناه. يعتمدها شخص آخر ثم تُطبق.",
  },
} as const;
