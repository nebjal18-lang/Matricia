import Link from "next/link";
import { conditionsMessages } from "@/modules/shared/lib/contract-conditions/messages";
import { availableEvents, latestDeliveryHash, obligationStatus, type Side } from "@/modules/shared/lib/contract-conditions/model";
import type { ConditionsProposal, ContractConditions, ContractConditionsResult } from "@/modules/shared/lib/contract-conditions/repository";
import { shortReference } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatDay, ObligationTerms, obligationTitle, ProposalContent } from "./content";
import { FileCheck } from "./fingerprint";
import { DecisionForm, ProposalForm, StepForm, type FormTarget } from "./forms";

const spacePath = (side: Side) => (side === "CLIENT" ? "client" : "sous-traitant");

export function ContractConditionsScreen({ result, side, organizationId, contractId, locale, done }: { result: ContractConditionsResult; side: Side; organizationId: string; contractId: string; locale: Locale; done: string | undefined }) {
  const m = conditionsMessages(locale);
  const query = `?organizationId=${encodeURIComponent(organizationId)}`;
  const back = <Link href={`/${locale}/${spacePath(side)}/contrats${query}`} className="client-ghost-link justify-self-start">{m.back}</Link>;
  if (result.status === "error") {
    const forbidden = result.reason === "FORBIDDEN";
    return (
      <div className="grid gap-4">
        {back}
        <section role="alert" className="rounded-xl border border-destructive p-5">
          <h2 className="font-semibold">{forbidden ? m.forbiddenTitle : m.unavailableTitle}</h2>
          <p className="my-3">{forbidden ? m.forbidden : m.unavailable}</p>
          {forbidden ? null : <Link href={`/${locale}/${spacePath(side)}/contrats/${contractId}/conditions${query}`} className="underline">{m.retry}</Link>}
        </section>
      </div>
    );
  }
  const data = result.value;
  const names: Record<Side, string> = { CLIENT: data.names.CLIENT ?? m.client, PROVIDER: data.names.PROVIDER ?? m.provider };
  const target: FormTarget = { side, organizationId, contractId };
  const closed = data.status === "COMPLETED" || data.status === "TERMINATED";
  const current = data.proposals.filter((proposal) => proposal.versionId === data.version.id);
  const agreed = current.find((proposal) => proposal.decision?.kind === "ACCEPTED");
  const pending = current.find((proposal) => !proposal.decision);
  const history = data.proposals.filter((proposal) => proposal !== agreed && proposal !== pending);
  const content = (proposal: ConditionsProposal) => <ProposalContent terms={proposal.terms} annexes={proposal.annexes} obligations={proposal.obligations} names={names} clientOrganizationId={data.clientOrganizationId} locale={locale} m={m} />;
  const attribution = (proposal: ConditionsProposal) => <p className="text-sm">{m.proposedBy} <bdi>{names[proposal.proposer]}</bdi> {m.proposedOn} {formatDay(proposal.proposedAt, locale)}</p>;
  const success = done === "propose" ? m.successPropose : done === "decide" ? m.successDecide : done === "step" ? m.successStep : null;

  return (
    <div className="grid gap-5">
      {back}
      {/* L'espace sous-traitant titre ses pages par rubrique : l'écran se nomme lui-même. */}
      {side === "PROVIDER" ? <div><h2 className="text-xl font-semibold">{m.pageTitle}</h2><p className="mt-1 text-sm text-muted-foreground">{m.pageLead}</p></div> : null}
      <p className="text-sm"><bdi>{names.CLIENT}</bdi> · <bdi>{names.PROVIDER}</bdi> · {m.contractVersion} {data.version.number}</p>
      {success ? <p role="status" className="rounded-lg border p-3 font-medium">{success}</p> : null}
      {closed ? <p className="rounded-lg border bg-muted/50 p-3">{m.closed}</p> : null}
      {data.viewer.bothSides ? <p className="rounded-lg border bg-muted/50 p-3">{m.bothSides}</p> : !data.viewer.canCommit && !agreed ? <p className="rounded-lg border bg-muted/50 p-3">{m.waitingCounterparty}</p> : null}

      {agreed ? (
        <section className="client-card grid gap-4 p-4 sm:p-5" aria-labelledby="agreed-title">
          <div>
            <h2 id="agreed-title" className="text-lg font-semibold">{m.agreedTitle}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{m.agreedLead}</p>
            {attribution(agreed)}
            <p className="text-sm">{m.decisionReason} : <bdi>{agreed.decision?.reason}</bdi></p>
          </div>
          {content(agreed)}
        </section>
      ) : pending ? (
        <section className="client-card grid gap-4 p-4 sm:p-5" aria-labelledby="pending-title">
          <div>
            <h2 id="pending-title" className="text-lg font-semibold">{m.pendingTitle}</h2>
            {attribution(pending)}
            <p className="mt-1 font-medium">{pending.proposer === side ? <>{m.awaiting} <bdi>{names[side === "CLIENT" ? "PROVIDER" : "CLIENT"]}</bdi></> : m.awaitingYou}</p>
          </div>
          {content(pending)}
          {data.viewer.canCommit ? <DecisionForm key={pending.id} target={target} proposalId={pending.id} contentHash={pending.contentHash} mode={pending.proposer === side ? "withdraw" : "answer"} canAccept={!closed} messages={m} /> : null}
        </section>
      ) : (
        <>
          <section className="client-card p-4 sm:p-5" aria-labelledby="nothing-title">
            <h2 id="nothing-title" className="text-lg font-semibold">{m.nothingTitle}</h2>
            <p className="mt-1 text-sm">{m.nothing}</p>
          </section>
          {data.viewer.canCommit && !closed ? <section className="client-card p-4 sm:p-5"><ProposalForm key={`${data.version.id}:${data.proposals.length}`} target={target} versionId={data.version.id} messages={m} /></section> : null}
        </>
      )}

      <Tracking data={data} target={target} names={names} locale={locale} />

      {history.length ? (
        <section className="grid gap-3" aria-labelledby="history-title">
          <h2 id="history-title" className="text-lg font-semibold">{m.history}</h2>
          {history.map((proposal) => (
            <article key={proposal.id} className="client-card grid gap-2 p-4">
              {attribution(proposal)}
              <p className="font-medium">{proposal.decision ? (proposal.decision.kind === "ACCEPTED" ? m.accepted : proposal.decision.kind === "REJECTED" ? m.rejected : m.withdrawn) : m.superseded}{proposal.version ? ` · ${m.contractVersion} ${proposal.version}` : ""}</p>
              {proposal.decision ? <p className="text-sm">{m.decisionReason} : <bdi>{proposal.decision.reason}</bdi></p> : null}
              <details>
                <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">{m.showContent}</summary>
                <div className="mt-2">{content(proposal)}</div>
              </details>
            </article>
          ))}
        </section>
      ) : null}
    </div>
  );
}

function Tracking({ data, target, names, locale }: { data: ContractConditions; target: FormTarget; names: Record<Side, string>; locale: Locale }) {
  const m = conditionsMessages(locale);
  return (
    <section className="grid gap-3" aria-labelledby="tracking-title">
      <h2 id="tracking-title" className="text-lg font-semibold">{m.tracking}</h2>
      {data.obligations.length === 0 ? <p className="text-sm text-muted-foreground">{m.trackingEmpty}</p> : data.obligations.map((obligation, index) => {
        const status = obligationStatus(obligation.events);
        const owes = data.viewer.canTrack && obligation.obligor === data.viewer.side;
        const receives = data.viewer.canTrack && obligation.obligor !== data.viewer.side;
        const events = availableEvents(status, { owes, receives, canDecide: data.viewer.canCommit });
        const beneficiary: Side = obligation.obligor === "CLIENT" ? "PROVIDER" : "CLIENT";
        const title = obligationTitle(obligation.dueRule, `${m.obligation} ${index + 1}`);
        return (
          <article key={obligation.id} className="client-card grid min-w-0 gap-4 p-4" aria-labelledby={`obligation-${obligation.id}`} data-status={status}>
            <header>
              <h3 id={`obligation-${obligation.id}`} className="font-semibold" dir="auto">{title}</h3>
              <p className="text-sm">{m.owedBy} <bdi>{names[obligation.obligor]}</bdi> {m.owedTo} <bdi>{names[beneficiary]}</bdi>{obligation.version && obligation.version !== data.version.number ? ` · ${m.contractVersion} ${obligation.version}` : ""}</p>
              <p className="mt-2 inline-block rounded-full border px-3 py-1 text-sm font-semibold">{m[`status${status}`]}</p>
            </header>
            <ObligationTerms dueRule={obligation.dueRule} acceptanceRule={obligation.acceptanceRule} noticeRule={obligation.noticeRule} locale={locale} m={m} />
            <div>
              <h4 className="font-semibold">{m.journal}</h4>
              {obligation.events.length ? (
                <ol className="mt-2 grid gap-2">
                  {obligation.events.map((event) => (
                    <li key={event.id} className="min-w-0 border-s-2 ps-3 text-sm">
                      <p className="font-medium">{m[`done${event.type}`]} · {formatDay(event.occurredAt, locale)}</p>
                      <p className="break-words" dir="auto">{event.reason}</p>
                      {event.evidenceHash ? <><p className="text-muted-foreground">{m.fingerprint} <bdi className="font-mono">{shortReference(event.evidenceHash)}</bdi></p><FileCheck expected={event.evidenceHash} messages={m} /></> : null}
                    </li>
                  ))}
                </ol>
              ) : <p className="mt-1 text-sm text-muted-foreground">{m.noStep}</p>}
            </div>
            {events.length ? <StepForm target={target} obligationId={obligation.id} events={events} latestEvidence={latestDeliveryHash(obligation.events)} messages={m} /> : status === "ACCEPTED" || status === "WAIVED" ? null : <p className="text-sm text-muted-foreground">{m.noActionWaiting}</p>}
          </article>
        );
      })}
    </section>
  );
}
