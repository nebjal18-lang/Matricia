"use client";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { readableDate } from "@/modules/shared/lib/format/readable";

import { useActionState, useState } from "react";
import type { SubscriptionPlanGovernance } from "@/modules/admin/data/subscription-plans/repository";
import { formatDateTimeCasablanca, formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMoneyInput } from "@/modules/shared/lib/money-input";
import { decideSubscriptionPlanAction, proposeSubscriptionPlanAction, type SubscriptionPlanActionState } from "./subscription-plans-actions";
import { basisPointsLabel, planLabel, subscriptionPlanCodes, subscriptionPlanCopy, subscriptionPlanSamples, type SubscriptionPlanCode } from "./subscription-plans-model";

const idle: SubscriptionPlanActionState = { status: "idle" };
const control = "mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold";

function Notice({ state, locale }: { state: SubscriptionPlanActionState; locale: Locale }) {
  const c = subscriptionPlanCopy(locale);
  if (state.status === "success") return <p role="status" className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">{c.saved}</p>;
  if (state.status === "error") return <p role="alert" className="text-sm font-semibold text-red-800 dark:text-red-200">{c.errors[state.reason]}</p>;
  return null;
}

function ProposeForm({ locale, data, idempotencyKey, today }: { locale: Locale; data: SubscriptionPlanGovernance; idempotencyKey: string; today: string }) {
  const c = subscriptionPlanCopy(locale);
  const [state, action, pending] = useActionState(proposeSubscriptionPlanAction, idle);
  const valuesFor = (code: SubscriptionPlanCode) => {
    const published = data.current.find(item => item.plan_code === code);
    const source = published ? { monthlyPriceMinor: published.monthly_price_minor, annualPriceMinor: published.annual_price_minor, monthlyCreditGrant: published.monthly_credit_grant, coreAllocationBasisPoints: published.core_allocation_basis_points } : subscriptionPlanSamples[code];
    return { monthly: formatMoneyInput(source.monthlyPriceMinor, "MAD"), annual: formatMoneyInput(source.annualPriceMinor, "MAD"), credits: source.monthlyCreditGrant, core: String(source.coreAllocationBasisPoints), sample: !published };
  };
  const firstMissing = subscriptionPlanCodes.find(code => !data.current.some(item => item.plan_code === code)) ?? "PREMIUM";
  const [code, setCode] = useState<SubscriptionPlanCode>(firstMissing);
  const [values, setValues] = useState(() => valuesFor(firstMissing));
  const field = (id: string) => `subscription-plan-${id}`;
  return <form action={action} className="client-card grid gap-4" aria-labelledby="subscription-plan-propose-title">
    <h2 id="subscription-plan-propose-title" className="text-lg font-semibold">{c.proposeTitle}</h2>
    {values.sample ? <p role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-6 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">{c.sampleNotice}</p> : null}
    <input type="hidden" name="locale" value={locale}/>
    <input type="hidden" name="currency" value="MAD"/>
    <input type="hidden" name="idempotencyKey" value={idempotencyKey}/>
    <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))]">
      <div className="min-w-0"><label htmlFor={field("code")} className="text-sm font-semibold">{c.plan}</label>
        <select id={field("code")} name="planCode" className={control} value={code} onChange={event => { const next = event.currentTarget.value as SubscriptionPlanCode; setCode(next); setValues(valuesFor(next)); }}>
          {subscriptionPlanCodes.map(item => <option key={item} value={item}>{planLabel(item, locale)}</option>)}
        </select></div>
      <div className="min-w-0"><label htmlFor={field("monthly")} className="text-sm font-semibold">{c.monthly} (MAD)</label>
        <input id={field("monthly")} name="monthlyPrice" inputMode="decimal" required dir="ltr" className={control} value={values.monthly} aria-describedby={field("amount-hint")} onChange={event => { const value = event.currentTarget.value; setValues(v => ({ ...v, monthly: value })); }}/></div>
      <div className="min-w-0"><label htmlFor={field("annual")} className="text-sm font-semibold">{c.annual} (MAD)</label>
        <input id={field("annual")} name="annualPrice" inputMode="decimal" required dir="ltr" className={control} value={values.annual} aria-describedby={field("amount-hint")} onChange={event => { const value = event.currentTarget.value; setValues(v => ({ ...v, annual: value })); }}/></div>
      <div className="min-w-0"><label htmlFor={field("credits")} className="text-sm font-semibold">{c.credits}</label>
        <input id={field("credits")} name="monthlyCreditGrant" inputMode="numeric" pattern="[0-9]{1,8}" required dir="ltr" className={control} value={values.credits} onChange={event => { const value = event.currentTarget.value; setValues(v => ({ ...v, credits: value })); }}/></div>
      <div className="min-w-0"><label htmlFor={field("core")} className="text-sm font-semibold">{c.core}</label>
        <input id={field("core")} name="coreAllocationBasisPoints" type="number" min={0} max={10000} step={1} required dir="ltr" className={control} value={values.core} aria-describedby={field("core-hint")} onChange={event => { const value = event.currentTarget.value; setValues(v => ({ ...v, core: value })); }}/>
        <p id={field("core-hint")} className="mt-1 text-xs text-slate-600 dark:text-slate-300">{c.coreHint}</p></div>
      <div className="min-w-0"><label htmlFor={field("from")} className="text-sm font-semibold">{c.validFrom?readableDate(c.validFrom,locale):"—"}</label>
        <input id={field("from")} name="validFrom" type="date" min={today} required className={control} defaultValue={today} aria-describedby={field("from-hint")}/>
        <p id={field("from-hint")} className="mt-1 text-xs text-slate-600 dark:text-slate-300">{c.validFromHint}</p></div>
    </div>
    <p id={field("amount-hint")} className="text-xs text-slate-600 dark:text-slate-300">{c.amountHint}</p>
    <div className="min-w-0"><label htmlFor={field("reason")} className="text-sm font-semibold">{c.reason}</label>
      <textarea id={field("reason")} name="reason" required minLength={10} maxLength={2000} rows={2} className={`${control} py-2`} aria-describedby={field("reason-hint")}/>
      <p id={field("reason-hint")} className="mt-1 text-xs text-slate-600 dark:text-slate-300">{c.reasonHint}</p></div>
    <Notice state={state} locale={locale}/>
    <div><button type="submit" disabled={pending} className="admin-primary-cta">{c.propose}</button></div>
  </form>;
}

function DecisionForm({ locale, proposal, keys }: { locale: Locale; proposal: SubscriptionPlanGovernance["proposals"][number]; keys: { approve: string; reject: string } }) {
  const c = subscriptionPlanCopy(locale);
  const [state, action, pending] = useActionState(decideSubscriptionPlanAction, idle);
  const id = `subscription-plan-decision-${proposal.id}`;
  return <form action={action} className="mt-3 grid gap-3 border-t border-slate-200 pt-3 dark:border-slate-700">
    <input type="hidden" name="locale" value={locale}/>
    <input type="hidden" name="proposalId" value={proposal.id}/>
    <input type="hidden" name="contentHash" value={proposal.content_hash}/>
    <div className="min-w-0"><label htmlFor={`${id}-reason`} className="text-sm font-semibold">{c.decisionReason}</label>
      <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={2000} rows={2} className={`${control} py-2`}/></div>
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="confirmed" className="size-5"/>{c.confirm}</label>
    <Notice state={state} locale={locale}/>
    <div className="flex flex-wrap gap-2">
      <button type="submit" name="decision" value="approve" disabled={pending} onClick={event => { const form = event.currentTarget.form; if (form) (form.elements.namedItem("idempotencyKey") as HTMLInputElement).value = keys.approve; }} className={`${button} bg-emerald-700 text-white disabled:opacity-60`}>{c.approve}</button>
      <button type="submit" name="decision" value="reject" disabled={pending} onClick={event => { const form = event.currentTarget.form; if (form) (form.elements.namedItem("idempotencyKey") as HTMLInputElement).value = keys.reject; }} className={`${button} border border-slate-300 dark:border-slate-600 disabled:opacity-60`}>{c.reject}</button>
    </div>
    <input type="hidden" name="idempotencyKey" defaultValue={keys.approve}/>
  </form>;
}

export function SubscriptionPlansPanel({ locale, data, proposeKey, decisionKeys, today }: { locale: Locale; data: SubscriptionPlanGovernance; proposeKey: string; decisionKeys: Record<string, { approve: string; reject: string }>; today: string }) {
  const c = subscriptionPlanCopy(locale);
  const status = (value: "DRAFT" | "PUBLISHED" | "REJECTED") => value === "DRAFT" ? c.draft : value === "PUBLISHED" ? c.published : c.rejected;
  return <div className="grid gap-6">
    <section aria-labelledby="subscription-plans-current" className="client-card grid gap-4">
      <h2 id="subscription-plans-current" className="text-lg font-semibold">{c.current}</h2>
      {data.current.length ? <ul className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
        {data.current.map(item => <li key={item.plan_version_id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <p className="text-base font-semibold">{planLabel(item.plan_code, locale)}</p>
          <dl className="mt-2 grid gap-1 text-sm">
            <div className="flex justify-between gap-3"><dt>{c.monthly}</dt><dd className="font-semibold">{formatMinorAmount(item.monthly_price_minor, item.currency, locale)}</dd></div>
            <div className="flex justify-between gap-3"><dt>{c.annual}</dt><dd>{formatMinorAmount(item.annual_price_minor, item.currency, locale)}</dd></div>
            <div className="flex justify-between gap-3"><dt>{c.credits}</dt><dd>{item.monthly_credit_grant}</dd></div>
            <div className="flex justify-between gap-3"><dt>{c.core}</dt><dd>{basisPointsLabel(item.core_allocation_basis_points, locale)}</dd></div>
            <div className="flex justify-between gap-3"><dt>{c.version}</dt><dd>{item.version} · {c.since} {formatCivilDay(item.valid_from.slice(0, 10), locale)}</dd></div>
          </dl>
        </li>)}
      </ul> : <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">{c.none}</p>}
    </section>
    <ProposeForm locale={locale} data={data} idempotencyKey={proposeKey} today={today}/>
    <section aria-labelledby="subscription-plans-proposals" className="client-card grid gap-4">
      <h2 id="subscription-plans-proposals" className="text-lg font-semibold">{c.proposals}</h2>
      {data.proposals.length ? <PagedList className="grid gap-3" pageSize={8} locale={locale} label={c.proposals} items={
        data.proposals.map(proposal => <li key={proposal.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">{planLabel(proposal.plan_code, locale)} · {formatMinorAmount(proposal.monthly_price_minor, proposal.currency, locale)} / {formatMinorAmount(proposal.annual_price_minor, proposal.currency, locale)}</p>
            <span className="client-status-chip" data-tone={proposal.status === "PUBLISHED" ? "mint" : proposal.status === "DRAFT" ? "sky" : "peach"}>{status(proposal.status)}</span>
          </div>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">{c.credits} : {proposal.monthly_credit_grant} · {c.core} : {basisPointsLabel(proposal.core_allocation_basis_points, locale)} · {c.validFrom} : {formatCivilDay(proposal.valid_from.slice(0, 10), locale)}</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{proposal.reason} · {formatDateTimeCasablanca(proposal.created_at, locale)}</p>
          {proposal.decision_reason ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{c.decisionReason} : {proposal.decision_reason}</p> : null}
          {proposal.status === "DRAFT" ? proposal.created_by === data.actor_id ? <p className="mt-2 text-sm text-slate-700 dark:text-slate-200">{c.yours}</p> : <DecisionForm locale={locale} proposal={proposal} keys={decisionKeys[proposal.id] ?? { approve: proposal.id, reject: proposal.id }}/> : null}
        </li>)} /> : <p className="text-sm text-slate-700 dark:text-slate-200">{c.noProposal}</p>}
    </section>
  </div>;
}
