import { randomUUID } from "node:crypto";
import { Gift } from "lucide-react";
import { rewardRuleLabel } from "@/modules/admin/data/spaces/technical-labels";
import { AdminReviewQueue } from "@/modules/admin/ui/admin-review-queue";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { ReferralRewardDecisionForm,ReferralRewardExecutionForm } from "./forms";
import type { ReferralRewardMessages } from "./messages";
import type { ReferralRewardQueue } from "./model";

const tones = { AWAITING_REVIEW: "peach", APPROVED_PENDING_EXECUTION: "sky", GRANTED: "mint", REJECTED: "coral" } as const;

export function ReferralRewardQueuePanel({ locale, data, m }: { locale: Locale; data: ReferralRewardQueue; m: ReferralRewardMessages }) {
  const number = new Intl.NumberFormat(locale === "ar" ? "ar-MA-u-nu-latn" : "fr-MA"), base = `/${locale}/administration`;
  return (
    <AdminReviewQueue
      locale={locale} Icon={Gift} cards page={data.page} hasNext={data.has_next} href={(page) => `${base}/finance/recompenses?page=${page}`}
      copy={{ ...m.queue, figure: m.title, links: [{ href: `${base}/incitations`, label: m.queue.rules }, { href: `${base}/finance/credits`, label: m.queue.credits }] }}
    >
      {data.rows.map((row) => (
        <li key={`${row.source_event_id}:${row.rule_version_id}`}>
          <div className="ws-cards__head"><h3>{row.organization_name}</h3><span className="client-status-chip" data-tone={tones[row.state]}>{m.states[row.state]}</span></div>
          <p className="ws-cards__price">{number.format(BigInt(row.granted_credits ?? row.bonus_credits))} <small>{row.state === "GRANTED" ? m.granted : m.expected}</small></p>
          <dl className="ws-lines">
            <div><dt>{m.queue.who}</dt><dd>{row.audience_type === "CLIENT_ORGANIZATION" ? m.referrer : m.recipient}</dd></div>
            <div><dt>{m.source}</dt><dd><time dateTime={row.occurred_at}>{formatDateTimeCasablanca(row.occurred_at, locale)}</time></dd></div>
            <div><dt>{m.rule}</dt><dd><bdi>{rewardRuleLabel(row.rule_code, locale)} · v{row.rule_version}</bdi></dd></div>
            <div><dt>{m.queue.code}</dt><dd><bdi>{row.referral_code}</bdi></dd></div>
          </dl>
          {row.blocked_reason ? <p role="status" className="client-access-note">{m.blocked[row.blocked_reason]}</p> : null}
          {row.can_decide ? <ReferralRewardDecisionForm locale={locale} row={row} keyValue={randomUUID()} m={m} /> : row.state === "AWAITING_REVIEW" ? <p className="client-access-note">{m.independent}</p> : null}
          {row.can_execute && row.approval_id ? <ReferralRewardExecutionForm locale={locale} approvalId={row.approval_id} keyValue={randomUUID()} m={m} /> : row.state === "APPROVED_PENDING_EXECUTION" ? <p className="client-access-note">{m.finance}</p> : null}
        </li>
      ))}
    </AdminReviewQueue>
  );
}
