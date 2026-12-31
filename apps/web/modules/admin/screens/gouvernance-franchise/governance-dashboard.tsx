import { formatDateTimeCasablanca,shortReference } from "@/modules/shared/lib/format/display";
import type { ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { Building2,Coins,Scale,Stamp } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { AdminGovernanceDashboard } from "@/modules/admin/data/governance-disputes/model";
import { franchiseListTitle,franchiseOperatorLabel,franchiseTerritoryLabel } from "@/modules/admin/data/spaces/franchise-presentation";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatMinor,formatBps } from "@/modules/franchise/data/governance/model";
import type { AdminGovernanceMessages } from "./messages";

function amount(value: string | null, currency: string, locale: "fr" | "ar") {
  return value === null ? "—" : formatMinor(value, currency, locale);
}
function franchiseTypeLabel(type: string, locale: "fr" | "ar") {
  if (type === "IT") return locale === "ar" ? "تقنية المعلومات" : "IT";
  if (type === "STANDARD") return locale === "ar" ? "قياسي" : "Standard";
  return localizeStatus(type, locale);
}
function obligationLabel(key: string, locale: "fr" | "ar") {
  const localized = localizeStatus(key, locale);
  if (localized !== key) return localized;
  return key.replaceAll("_", " ").toLocaleLowerCase(locale === "ar" ? "ar" : "fr-FR");
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
function Chip({ tone, children }: { tone: "mint" | "coral" | "peach" | "violet"; children: ReactNode }) {
  return (
    <span className="client-status-chip" data-tone={tone}>
      {children}
    </span>
  );
}

export function GovernanceDashboard({ dashboard, locale, messages: m }: { dashboard: AdminGovernanceDashboard; locale: "fr" | "ar"; messages: AdminGovernanceMessages }) {
  const separations = new Map(dashboard.approvalSeparation.map((value) => [value.approvalRequestId, value]));
  const { franchise, disputes, capabilities } = dashboard;
  const money = (value: string | null, currency: string) => <bdi>{amount(value, currency, locale)}</bdi>;
  return (
    <div className="client-stack">
      <p className="client-access-note">{capabilities.fourEyesRequired ? m.roleNotice : m.separationFailed}</p>
      {capabilities.governance && franchise ? (
        <>
          <section className="client-card client-stack" aria-labelledby="admin-governance">
            <WorkspaceHeading id="admin-governance" Icon={Building2} title={m.governance} detail={franchise.franchises.length ? undefined : m.noData} />
            {franchise.franchises.length ? (
              <div className="ws-cards" data-wide="true">
                {franchise.franchises.map((item) => {
                  const mandate = item.mandate;
                  const itValid =
                    item.type !== "IT" ||
                    Boolean(mandate && mandate.entryFeeMinor === "0" && mandate.franchiseeShareBps === 5000 && mandate.neoxaShareBps === 5000 && mandate.asmaShareBps === 0);
                  return (
                    <article key={item.id}>
                      <div className="ws-cards__head">
                        <h3>{franchiseListTitle(item, locale)}</h3>
                        <Chip tone={item.status === "ACTIVE" ? "mint" : "peach"}>{localizeStatus(item.status, locale)}</Chip>
                      </div>
                      <dl className="ws-lines">
                        <Line label={m.kind}>
                          {franchiseTypeLabel(item.type, locale)} · {franchiseOperatorLabel(item.operatorCode, locale)}
                        </Line>
                        <Line label={m.territory}>{franchiseTerritoryLabel(item, locale)}</Line>
                        {mandate ? (
                          <>
                            <Line label={m.mandate}>
                              {localizeStatus(mandate.status, locale)} · {m.version} {mandate.version}
                            </Line>
                            <Line label={m.effective}>{formatDateTimeCasablanca(mandate.effectiveFrom, locale)}</Line>
                            <Line label={m.entryFee}>{money(mandate.entryFeeMinor, "MAD")}</Line>
                            <Line label={m.franchiseeShare}>
                              <bdi>{formatBps(mandate.franchiseeShareBps)}</bdi>
                            </Line>
                            <Line label={m.neoxaShare}>
                              <bdi>{formatBps(mandate.neoxaShareBps)}</bdi>
                            </Line>
                            <Line label={m.asmaShare}>
                              <bdi>{formatBps(mandate.asmaShareBps)}</bdi>
                            </Line>
                          </>
                        ) : (
                          <Line label={m.mandate}>{m.humanPending}</Line>
                        )}
                      </dl>
                      {itValid ? (
                        <p className="client-access-note">{item.type === "IT" ? m.itRule : m.standardRule}</p>
                      ) : (
                        <p role="alert">
                          <strong>{m.itMismatch}</strong>
                        </p>
                      )}
                      {capabilities.finance ? (
                        <Link className="admin-soft-cta" href={`/${locale}/administration/gouvernance-franchise/livres?${new URLSearchParams({ franchiseId: item.id })}`}>
                          {m.openBook}
                        </Link>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            ) : null}
          </section>
          <section className="client-card client-stack" aria-labelledby="admin-approvals">
            <WorkspaceHeading id="admin-approvals" Icon={Stamp} tone="mint" title={m.approvals} detail={franchise.approvals.length ? undefined : m.noData} />
            {franchise.approvals.length ? (
              <ul className="ws-lines ws-lines--list">
                {franchise.approvals.map((item) => {
                  const separation = separations.get(item.id);
                  return (
                    <li key={item.id}>
                      <div>
                        <strong>{localizeStatus(item.requestType, locale)}</strong>
                        <small>{item.reason}</small>
                        <small>
                          {localizeStatus(item.status, locale)} · {formatDateTimeCasablanca(item.requestedAt, locale)}
                        </small>
                      </div>
                      <Chip tone={!separation?.hasDecision ? "peach" : separation.independentReviewer ? "mint" : "coral"}>
                        {!separation?.hasDecision ? m.humanPending : separation.independentReviewer ? m.independent : m.separationFailed}
                      </Chip>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
          {capabilities.finance ? (
            <section className="client-card client-stack" aria-labelledby="admin-finance">
              <WorkspaceHeading id="admin-finance" Icon={Coins} tone="peach" title={m.finance} detail={franchise.books.length ? undefined : m.noData} />
              {franchise.books.length ? (
                <div className="ws-cards" data-wide="true">
                  {franchise.books.map((book) => (
                    <article key={book.id}>
                      <div className="ws-cards__head">
                        <h3>
                          {franchiseTypeLabel(book.type, locale)} · {franchiseOperatorLabel(book.operatorCode, locale)}
                        </h3>
                        <Chip tone={book.status === "ACTIVE" ? "mint" : "peach"}>{localizeStatus(book.status, locale)}</Chip>
                      </div>
                      <dl className="ws-lines">
                        {book.latestClosure ? (
                          <>
                            <Line label={m.period}>
                              {formatDateTimeCasablanca(book.latestClosure.periodStart, locale)} — {formatDateTimeCasablanca(book.latestClosure.periodEnd, locale)}
                            </Line>
                            <Line label={m.profit}>
                              <strong>{money(book.latestClosure.profitMinor, book.currency)}</strong>
                            </Line>
                          </>
                        ) : (
                          <Line label={m.period}>{m.noClosure}</Line>
                        )}
                        {book.allocations.map((value) => (
                          <Line key={`a-${value.beneficiaryCode}`} label={`${m.allocation} · ${franchiseOperatorLabel(value.beneficiaryCode, locale)}`}>
                            <bdi>{formatBps(value.shareBps)}</bdi> · {money(value.amountMinor, book.currency)}
                          </Line>
                        ))}
                        {book.balances.map((value) => (
                          <Line key={`b-${value.beneficiaryCode}`} label={`${m.balance} · ${franchiseOperatorLabel(value.beneficiaryCode, locale)}`}>
                            {money(value.amountMinor, book.currency)}
                          </Line>
                        ))}
                      </dl>
                    </article>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}
      {capabilities.disputes ? (
        <section className="client-card client-stack" aria-labelledby="admin-disputes">
          <WorkspaceHeading id="admin-disputes" Icon={Scale} tone="coral" title={m.disputes} detail={disputes.length ? undefined : m.noDispute} />
          {disputes.length ? (
            <div className="ws-cards" data-wide="true">
              {disputes.map((item) => (
                <article key={item.id}>
                  <div className="ws-cards__head">
                    <h3>{obligationLabel(item.obligationKey, locale)}</h3>
                    <Chip tone={item.urgency === "URGENT" ? "coral" : "peach"}>{localizeStatus(item.status, locale)}</Chip>
                  </div>
                  <dl className="ws-lines">
                    <Line label={m.mission}>
                      <bdi>{shortReference(item.missionId)}</bdi>
                    </Line>
                    <Line label={m.responseDue}>{formatDateTimeCasablanca(item.responseDueAt, locale)}</Line>
                    {item.latestDecision ? (
                      <>
                        <Line label={m.decision}>{localizeStatus(item.latestDecision.outcome, locale)}</Line>
                        <Line label={m.reason}>{item.latestDecision.reason}</Line>
                        <Line label={m.evidence}>{item.latestDecision.evidenceCount}</Line>
                      </>
                    ) : (
                      <Line label={m.decision}>{m.humanPending}</Line>
                    )}
                    {item.reassignment ? (
                      <>
                        <Line label={m.reassignment}>{localizeStatus(item.reassignment.status, locale)}</Line>
                        <Line label={m.originalCost}>{money(item.reassignment.originalCostMinor, item.reassignment.currency)}</Line>
                        <Line label={m.proposedCost}>{money(item.reassignment.proposedCostMinor, item.reassignment.currency)}</Line>
                        <Line label={m.costDelta}>{money(item.reassignment.costDeltaMinor, item.reassignment.currency)}</Line>
                        <Line label={m.clientApproval}>{item.reassignment.clientCostApproved ? m.yes : m.no}</Line>
                        {item.reassignment.replacementContractId ? (
                          <Line label={m.replacementContract}>
                            <bdi>{shortReference(item.reassignment.replacementContractId)}</bdi>
                          </Line>
                        ) : null}
                        {item.reassignment.replacementMissionId ? (
                          <Line label={m.replacementMission}>
                            <bdi>{shortReference(item.reassignment.replacementMissionId)}</bdi>
                          </Line>
                        ) : null}
                      </>
                    ) : null}
                    {item.consequences.map((value, index) => (
                      <Line key={`${value.type}-${index}`} label={localizeStatus(value.type, locale)}>
                        {localizeStatus(value.direction, locale)} · {money(value.amountMinor, value.currency)}
                      </Line>
                    ))}
                  </dl>
                  {item.latestDecision && !item.latestDecision.independentReviewer ? (
                    <p role="alert">
                      <strong>{m.separationFailed}</strong>
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
