import Link from "@/modules/shared/ui/intent-link";
import { FilePen,FileX2,Handshake,History,Hourglass,ListChecks,UserRound } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { conditionsMessages } from "@/modules/shared/lib/contract-conditions/messages";
import { availableEvents,latestDeliveryHash,obligationStatus,type Side } from "@/modules/shared/lib/contract-conditions/model";
import type { ConditionsProposal,ContractConditions,ContractConditionsResult } from "@/modules/shared/lib/contract-conditions/repository";
import { shortReference } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatDay,ObligationTerms,obligationTitle,ProposalContent } from "./content";
import { FileCheck } from "./fingerprint";
import { DecisionForm,ProposalForm,StepForm,type FormTarget } from "./forms";

const spacePath = (side: Side) => (side === "CLIENT" ? "client" : "sous-traitant");

export function ContractConditionsScreen({ result, side, organizationId, contractId, locale, done }: { result: ContractConditionsResult; side: Side; organizationId: string; contractId: string; locale: Locale; done: string | undefined }) {
  const m = conditionsMessages(locale, side);
  const query = `?organizationId=${encodeURIComponent(organizationId)}`;
  const back = <p className="provider-breadcrumb"><Link href={`/${locale}/${spacePath(side)}/contrats${query}`} className="client-text-link">{m.back}</Link></p>;
  if (result.status === "error") {
    const forbidden = result.reason === "FORBIDDEN";
    return (
      <div className="client-stack">
        {back}
        <div role="alert">
          <WorkspaceEmpty Icon={FileX2} title={forbidden ? m.forbiddenTitle : m.unavailableTitle} detail={forbidden ? m.forbidden : m.unavailable}>
            {forbidden ? null : <Link href={`/${locale}/${spacePath(side)}/contrats/${contractId}/conditions${query}`} className="client-cta">{m.retry}</Link>}
          </WorkspaceEmpty>
        </div>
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
  const settled = data.obligations.filter((obligation) => ["ACCEPTED", "WAIVED"].includes(obligationStatus(obligation.events))).length;
  const other: Side = side === "CLIENT" ? "PROVIDER" : "CLIENT";
  const content = (proposal: ConditionsProposal) => <ProposalContent terms={proposal.terms} annexes={proposal.annexes} obligations={proposal.obligations} names={names} clientOrganizationId={data.clientOrganizationId} locale={locale} m={m} />;
  const attribution = (proposal: ConditionsProposal) => <>{m.proposedBy} <bdi>{names[proposal.proposer]}</bdi> {m.proposedOn} {formatDay(proposal.proposedAt, locale)}</>;
  const success = done === "propose" ? m.successPropose : done === "decide" ? m.successDecide : done === "step" ? m.successStep : null;

  return (
    <div className="client-stack">
      {back}
      {success ? <p role="status" className="client-access-note">{success}</p> : null}
      <WorkspaceFigures title={m.pageTitle} items={[
        { id: "state", label: m.figureState, value: agreed ? m.figureAgreed : pending ? m.figurePending : m.figureNothing, note: `${m.contractVersion} ${data.version.number}`, tone: agreed ? "mint" : pending ? "coral" : "peach", Icon: Handshake },
        { id: "other", label: side === "CLIENT" ? m.provider : m.client, value: <bdi>{data.names[other] ?? m.nameMissing}</bdi>, tone: "violet", Icon: UserRound },
        { id: "obligations", label: m.obligations, value: <bdi>{data.obligations.length}</bdi>, ...(data.obligations.length ? { note: `${settled} ${m.figureSettled}` } : {}), tone: "peach", Icon: ListChecks },
      ]} />
      {closed ? <p className="client-access-note">{m.closed}</p> : null}
      {data.viewer.bothSides ? <p className="client-access-note">{m.bothSides}</p> : !data.viewer.canCommit && !agreed ? <p className="client-access-note">{m.waitingCounterparty}</p> : null}

      {agreed ? (
        <section className="client-card" aria-labelledby="agreed-title">
          <WorkspaceHeading id="agreed-title" Icon={Handshake} tone="mint" title={m.agreedTitle} detail={m.agreedLead} />
          <p>{attribution(agreed)} · {m.decisionReason} : <bdi>{agreed.decision?.reason}</bdi></p>
          {content(agreed)}
        </section>
      ) : pending ? (
        <section className="client-card" aria-labelledby="pending-title">
          <WorkspaceHeading id="pending-title" Icon={Hourglass} tone="coral" title={m.pendingTitle} detail={pending.proposer === side ? `${m.awaiting} ${names[other]}` : m.awaitingYou} />
          <p>{attribution(pending)}</p>
          {content(pending)}
          {data.viewer.canCommit ? <DecisionForm key={pending.id} target={target} proposalId={pending.id} contentHash={pending.contentHash} mode={pending.proposer === side ? "withdraw" : "answer"} canAccept={!closed} messages={m} /> : null}
        </section>
      ) : (
        <>
          <WorkspaceEmpty Icon={Handshake} title={m.nothingTitle} detail={m.nothing} />
          {data.viewer.canCommit && !closed ? (
            <WorkspaceDisclosure id="proposer-conditions" Icon={FilePen} tone="coral" title={m.proposeTitle} detail={m.proposeLead}>
              <ProposalForm key={`${data.version.id}:${data.proposals.length}`} target={target} versionId={data.version.id} messages={m} />
            </WorkspaceDisclosure>
          ) : null}
        </>
      )}

      {data.obligations.length ? <Tracking data={data} target={target} names={names} locale={locale} /> : null}

      {history.length ? (
        <section className="client-card" aria-labelledby="history-title">
          <WorkspaceHeading id="history-title" Icon={History} tone="peach" title={m.history} />
          <div className="ws-cards" data-wide="true">
            {history.map((proposal) => (
              <article key={proposal.id}>
                <div className="ws-cards__head"><h3>{proposal.decision ? (proposal.decision.kind === "ACCEPTED" ? m.accepted : proposal.decision.kind === "REJECTED" ? m.rejected : m.withdrawn) : m.superseded}</h3><small>{attribution(proposal)}{proposal.version ? ` · ${m.contractVersion} ${proposal.version}` : ""}</small></div>
                {proposal.decision ? <p>{m.decisionReason} : <bdi>{proposal.decision.reason}</bdi></p> : null}
                <details className="ws-more"><summary>{m.showContent}</summary>{content(proposal)}</details>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

const statusTone = { ACCEPTED: "mint", WAIVED: "sky", BREACHED: "coral", REJECTED: "coral", DUE: "peach", IN_REVIEW: "violet", UPCOMING: "sky" } as const;

function Tracking({ data, target, names, locale }: { data: ContractConditions; target: FormTarget; names: Record<Side, string>; locale: Locale }) {
  const m = conditionsMessages(locale, target.side);
  return (
    <section className="client-card" aria-labelledby="tracking-title">
      <WorkspaceHeading id="tracking-title" Icon={ListChecks} title={m.tracking} />
      <div className="ws-cards" data-wide="true">
        {data.obligations.map((obligation, index) => {
          const status = obligationStatus(obligation.events);
          const owes = data.viewer.canTrack && obligation.obligor === data.viewer.side;
          const receives = data.viewer.canTrack && obligation.obligor !== data.viewer.side;
          const events = availableEvents(status, { owes, receives, canDecide: data.viewer.canCommit });
          const beneficiary: Side = obligation.obligor === "CLIENT" ? "PROVIDER" : "CLIENT";
          return (
            <article key={obligation.id} aria-labelledby={`obligation-${obligation.id}`}>
              <div className="ws-cards__head">
                <h3 id={`obligation-${obligation.id}`} dir="auto">{obligationTitle(obligation.dueRule, `${m.obligation} ${index + 1}`)}</h3>
                <span className="client-status-chip" data-tone={statusTone[status]}>{m[`status${status}`]}</span>
              </div>
              <p>{m.owedBy} <bdi>{names[obligation.obligor]}</bdi> {m.owedTo} <bdi>{names[beneficiary]}</bdi>{obligation.version && obligation.version !== data.version.number ? ` · ${m.contractVersion} ${obligation.version}` : ""}</p>
              <ObligationTerms dueRule={obligation.dueRule} acceptanceRule={obligation.acceptanceRule} noticeRule={obligation.noticeRule} locale={locale} m={m} />
              {obligation.events.length ? (
                <section>
                  <h4>{m.journal}</h4>
                  <ol className="ws-timeline">
                    {obligation.events.map((event) => (
                      <li key={event.id} data-state="done">
                        <strong>{m[`done${event.type}`]}</strong>
                        <small>{formatDay(event.occurredAt, locale)} · <span dir="auto">{event.reason}</span></small>
                        {event.evidenceHash ? <><small>{m.fingerprint} <bdi>{shortReference(event.evidenceHash)}</bdi></small><FileCheck expected={event.evidenceHash} messages={m} /></> : null}
                      </li>
                    ))}
                  </ol>
                </section>
              ) : null}
              {events.length ? <StepForm target={target} obligationId={obligation.id} events={events} latestEvidence={latestDeliveryHash(obligation.events)} messages={m} /> : status === "ACCEPTED" || status === "WAIVED" ? null : <p>{m.noActionWaiting}</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
