"use client";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { readableDate } from "@/modules/shared/lib/format/readable";

import { useActionState,useState } from "react";
import { Hourglass,History,Layers,PencilLine,Users } from "lucide-react";
import type { PlanSubscribers,SubscriptionPlanGovernance } from "@/modules/admin/data/subscription-plans/repository";
import { PercentInput } from "@/modules/shared/ui/percent-input";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatDateTimeCasablanca,formatMinorAmount } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMoneyInput } from "@/modules/shared/lib/money-input";
import { decideSubscriptionPlanAction,proposeSubscriptionPlanAction,type SubscriptionPlanActionState } from "./subscription-plans-actions";
import { basisPointsLabel,planLabel,subscriptionPlanCodes,subscriptionPlanCopy,subscriptionPlanSamples,type SubscriptionPlanCode } from "./subscription-plans-model";

const idle: SubscriptionPlanActionState = { status: "idle" };
const control = "mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900";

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
  return <form action={action} className="grid gap-4" aria-label={c.proposeTitle}>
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
        <PercentInput key={code} id={field("core")} name="coreAllocationBasisPoints" basisPoints={Number(values.core)} locale={locale} className={control} describedBy={field("core-hint")} onBasisPointsChange={points => setValues(v => ({ ...v, core: String(points) }))}/>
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
  return <form action={action} className="grid gap-3 border-t border-slate-200 pt-4">
    <input type="hidden" name="locale" value={locale}/>
    <input type="hidden" name="proposalId" value={proposal.id}/>
    <input type="hidden" name="contentHash" value={proposal.content_hash}/>
    <div className="min-w-0"><label htmlFor={`${id}-reason`} className="text-sm font-semibold">{c.decisionReason}</label>
      <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={2000} rows={2} className={`${control} py-2`}/></div>
    <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="confirmed" className="size-5"/>{c.confirm}</label>
    <Notice state={state} locale={locale}/>
    <div className="flex flex-wrap gap-2">
      <button type="submit" name="decision" value="approve" disabled={pending} onClick={event => { const form = event.currentTarget.form; if (form) (form.elements.namedItem("idempotencyKey") as HTMLInputElement).value = keys.approve; }} className="admin-primary-cta">{c.approve}</button>
      <button type="submit" name="decision" value="reject" disabled={pending} onClick={event => { const form = event.currentTarget.form; if (form) (form.elements.namedItem("idempotencyKey") as HTMLInputElement).value = keys.reject; }} className="admin-soft-cta">{c.reject}</button>
    </div>
    <input type="hidden" name="idempotencyKey" defaultValue={keys.approve}/>
  </form>;
}

const tones = { PREMIUM: "violet", GOLD: "peach", PLATINUM: "mint" } as const;
type Proposal = SubscriptionPlanGovernance["proposals"][number];

export function SubscriptionPlansPanel({ locale, data, subscribers, proposeKey, decisionKeys, today }: { locale: Locale; data: SubscriptionPlanGovernance; subscribers?: PlanSubscribers | null; proposeKey: string; decisionKeys: Record<string, { approve: string; reject: string }>; today: string }) {
  const c = subscriptionPlanCopy(locale);
  const status = (value: "DRAFT" | "PUBLISHED" | "REJECTED") => value === "DRAFT" ? c.draft : value === "PUBLISHED" ? c.published : c.rejected;
  const offers = subscriptionPlanCodes.flatMap(code => data.current.filter(item => item.plan_code === code));
  const waiting = data.proposals.filter(item => item.status === "DRAFT"), decided = data.proposals.filter(item => item.status !== "DRAFT");
  const line = (proposal: Proposal) => <li key={proposal.id}>
    <div className="ws-cards__head">
      <p><strong>{planLabel(proposal.plan_code, locale)} · {formatMinorAmount(proposal.monthly_price_minor, proposal.currency, locale)} / {formatMinorAmount(proposal.annual_price_minor, proposal.currency, locale)}</strong></p>
      <span className="client-status-chip" data-tone={proposal.status === "PUBLISHED" ? "mint" : proposal.status === "DRAFT" ? "sky" : "peach"}>{status(proposal.status)}</span>
    </div>
    <p>{c.credits} : {proposal.monthly_credit_grant} · {c.core} : {basisPointsLabel(proposal.core_allocation_basis_points)} · {c.validFrom} : {formatCivilDay(proposal.valid_from.slice(0, 10), locale)}</p>
    <p>{proposal.reason} · {formatDateTimeCasablanca(proposal.created_at, locale)}</p>
    {proposal.decision_reason ? <p>{c.decisionReason} : {proposal.decision_reason}</p> : null}
  </li>;
  return <div className="grid gap-6">
    <WorkspaceFigures title={c.figures} items={[
      { id: "offers", label: c.offersOnSale, value: offers.length, tone: "violet", Icon: Layers },
      ...(subscribers ? [{ id: "subscribers", label: c.subscribers, value: subscribers.total, note: c.subscribersNote, tone: "mint" as const, Icon: Users }] : []),
      { id: "waiting", label: c.waitingCount, value: waiting.length, note: waiting.length ? c.waitingNote : c.nothingWaiting, tone: "peach", Icon: Hourglass },
    ]}/>
    {waiting.length ? <section aria-labelledby="subscription-plans-waiting" className="client-card">
      <WorkspaceHeading id="subscription-plans-waiting" Icon={Hourglass} tone="peach" title={c.waitingTitle} detail={c.waitingLead}/>
      <ul className="ws-cards">{waiting.map(proposal => {
        const sold = data.current.find(item => item.plan_code === proposal.plan_code);
        return <li key={proposal.id}>
          <div className="ws-cards__head"><h3>{planLabel(proposal.plan_code, locale)}</h3><span className="client-status-chip" data-tone="peach">{status(proposal.status)}</span></div>
          <p className="ws-cards__price">{formatMinorAmount(proposal.monthly_price_minor, proposal.currency, locale)} <small>{c.perMonth}</small></p>
          <p>{proposal.reason}</p>
          <dl className="ws-lines">
            <div><dt>{c.soldToday}</dt><dd>{!sold ? c.notSold : sold.monthly_price_minor === proposal.monthly_price_minor ? c.samePrice : formatMinorAmount(sold.monthly_price_minor, sold.currency, locale)}</dd></div>
            <div><dt>{c.annual}</dt><dd>{formatMinorAmount(proposal.annual_price_minor, proposal.currency, locale)}</dd></div>
            <div><dt>{c.credits}</dt><dd>{proposal.monthly_credit_grant}</dd></div>
            <div><dt>{c.core}</dt><dd>{basisPointsLabel(proposal.core_allocation_basis_points)}</dd></div>
            <div><dt>{c.validFrom}</dt><dd>{formatCivilDay(proposal.valid_from.slice(0, 10), locale)}</dd></div>
            <div><dt>{c.proposedOn}</dt><dd>{formatDateTimeCasablanca(proposal.created_at, locale)}</dd></div>
          </dl>
          {proposal.created_by === data.actor_id ? <p className="client-access-note">{c.yours}</p> : <DecisionForm locale={locale} proposal={proposal} keys={decisionKeys[proposal.id] ?? { approve: proposal.id, reject: proposal.id }}/>}
        </li>;
      })}</ul>
    </section> : null}
    <section aria-labelledby="subscription-plans-current" className="client-card">
      <WorkspaceHeading id="subscription-plans-current" Icon={Layers} title={c.current} detail={c.currentLead}/>
      {offers.length ? <ul className="ws-cards">
        {offers.map(item => <li key={item.plan_version_id}>
          <div className="ws-cards__head"><h3>{planLabel(item.plan_code, locale)}</h3>{subscribers ? <span className="client-status-chip" data-tone={tones[item.plan_code]}>{c.subscriberCount(subscribers.byPlan[item.plan_code] ?? 0)}</span> : null}</div>
          <p className="ws-cards__price">{formatMinorAmount(item.monthly_price_minor, item.currency, locale)} <small>{c.perMonth}</small></p>
          <dl className="ws-lines">
            <div><dt>{c.annual}</dt><dd>{formatMinorAmount(item.annual_price_minor, item.currency, locale)}</dd></div>
            <div><dt>{c.credits}</dt><dd>{item.monthly_credit_grant}</dd></div>
            <div><dt>{c.core}</dt><dd>{basisPointsLabel(item.core_allocation_basis_points)}</dd></div>
            <div><dt>{c.since}</dt><dd>{formatCivilDay(item.valid_from.slice(0, 10), locale)}</dd></div>
          </dl>
        </li>)}
      </ul> : <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">{c.none}</p>}
    </section>
    <WorkspaceDisclosure id="proposer" Icon={PencilLine} title={c.proposeTitle} detail={c.proposeLead} open={offers.length === 0}>
      <ProposeForm locale={locale} data={data} idempotencyKey={proposeKey} today={today}/>
    </WorkspaceDisclosure>
    <WorkspaceDisclosure id="historique" Icon={History} tone="mint" title={c.proposals} detail={decided.length ? c.historyLead : c.noProposal}>
      {decided.length ? <PagedList className="ws-cards" pageSize={6} locale={locale} label={c.proposals} items={decided.map(line)}/> : <p className="text-sm text-slate-700 dark:text-slate-200">{c.noProposal}</p>}
    </WorkspaceDisclosure>
  </div>;
}
