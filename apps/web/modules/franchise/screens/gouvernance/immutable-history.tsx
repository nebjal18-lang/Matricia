import { History } from "lucide-react";
import { franchiseeAllocation,formatBps,formatMinor,type FranchiseDashboard } from "@/modules/franchise/data/governance/model";
import { formatCivilDay,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { beneficiaryCodeLabel,distributionEntryLabel,entryFeeModeLabel,presentApprovalType } from "./governance-labels";
import type { FranchiseMessages } from "./messages";

type Franchise = FranchiseDashboard["franchises"][number];
type Book = FranchiseDashboard["books"][number];

/** Every version of the territory and of the mandate, the most recent facts in words. */
export function GovernanceHistory({ franchise, locale, m, franchiseeOnly = false }: { franchise: Franchise; locale: Locale; m: FranchiseMessages; franchiseeOnly?: boolean }) {
  return (
    <details className="ws-more">
      <summary>{m.governanceHistory}</summary>
      <div className="ws-pair">
        <section>
          <h4>{m.territoryVersions}</h4>
          <ol className="ws-lines ws-lines--list">
            {franchise.territoryVersions.map((territory) => (
              <li key={territory.id}>
                <span>
                  {territory.name}
                  <small>
                    {m.version} {territory.version} · {formatDateTimeCasablanca(territory.effectiveFrom, locale)} — {territory.effectiveUntil ? formatDateTimeCasablanca(territory.effectiveUntil, locale) : m.current}
                  </small>
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h4>{m.mandateVersions}</h4>
          <ol className="ws-lines ws-lines--list">
            {franchise.mandateVersions.map((mandate) => (
              <li key={mandate.id}>
                <span>
                  {m.version} {mandate.version} · {workflowStatusLabel(mandate.status, locale)}
                  <small>
                    {m.entryFee} : {entryFeeModeLabel(mandate.entryFeeMode, locale)} · {formatMinor(mandate.entryFeeMinor, "MAD", locale)}
                  </small>
                  {franchiseeOnly ? null : (
                    <small>
                      {m.split} : {formatBps(mandate.franchiseeShareBps)} / {formatBps(mandate.neoxaShareBps)} / {formatBps(mandate.asmaShareBps)}
                    </small>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </details>
  );
}

export function ApprovalHistory({ approvals, locale, m }: { approvals: FranchiseDashboard["approvals"]; locale: Locale; m: FranchiseMessages }) {
  const decided = approvals.filter((approval) => approval.decision);
  if (!decided.length) return null;
  return (
    <WorkspaceDisclosure id="approval-history" Icon={History} tone="mint" title={m.approvalHistory} detail={locale === "ar" ? "سبب كل قرار وتاريخه." : "Le motif et la date de chaque décision."}>
      <ol className="ws-lines ws-lines--list">
        {decided.map((approval) => (
          <li key={approval.id}>
            <span>
              {presentApprovalType(approval.requestType, locale)}
              <small>{approval.reason}</small>
              <small>
                {formatDateTimeCasablanca(approval.decision!.decidedAt, locale)} · {approval.decision!.reason}
              </small>
            </span>
            <span className="client-status-chip" data-tone={approval.decision!.decision === "APPROVE" ? "mint" : "coral"}>
              {workflowStatusLabel(approval.decision!.decision, locale)}
            </span>
          </li>
        ))}
      </ol>
    </WorkspaceDisclosure>
  );
}

/** Closed periods and what moved on the share since: one line each, never a code. */
export function FinanceHistory({ book, locale, m, franchiseeOnly = false }: { book: Book; locale: Locale; m: FranchiseMessages; franchiseeOnly?: boolean }) {
  const mine = book.type === "IT" ? "HATIM_AHMITECH" : "FRANCHISEE";
  const entries = book.ledgerEntries.filter((entry) => !franchiseeOnly || entry.beneficiaryCode === mine);
  return (
    <details className="ws-more">
      <summary>{m.immutableFinanceHistory}</summary>
      <div className="ws-pair">
        <section>
          <h4>{m.closureVersions}</h4>
          <ol className="ws-lines ws-lines--list">
            {book.closures.map((closure) => {
              const share = franchiseeAllocation(book.type, closure.allocations);
              return (
                <li key={closure.id}>
                  <span>
                    <bdi>
                      {formatCivilDay(closure.periodStart, locale)} — {formatCivilDay(closure.periodEnd, locale)}
                    </bdi>
                    {closure.version > 1 ? (
                      <small>
                        {m.version} {closure.version}
                      </small>
                    ) : null}
                    {franchiseeOnly
                      ? null
                      : closure.allocations.map((allocation) => (
                          <small key={allocation.id}>
                            {beneficiaryCodeLabel(allocation.beneficiaryCode, locale)} · {formatBps(allocation.shareBps)} · {formatMinor(allocation.amountMinor, book.currency, locale)}
                          </small>
                        ))}
                  </span>
                  <strong>{formatMinor(franchiseeOnly && share ? share.amountMinor : closure.profitMinor, book.currency, locale)}</strong>
                </li>
              );
            })}
          </ol>
        </section>
        {entries.length ? (
          <section>
            <h4>{m.distributionLedger}</h4>
            <ol className="ws-lines ws-lines--list">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <span>
                    {distributionEntryLabel(entry.entryType, entry.referenceType, locale)}
                    {franchiseeOnly ? null : <small>{beneficiaryCodeLabel(entry.beneficiaryCode, locale)}</small>}
                  </span>
                  <strong>
                    <bdi dir="ltr">{formatMinor(entry.amountMinor, book.currency, locale)}</bdi>
                  </strong>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </details>
  );
}
