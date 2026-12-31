import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { formatExactMoney } from "@/modules/shared/lib/contracts-missions/model";
import Link from "@/modules/shared/ui/intent-link";
import { CircleAlert,Stamp } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { ApprovalResumeForm } from "./resume-form";
import { ApprovalDecisionForm } from "./decision-form";
import type { ApprovalMessages } from "./messages";
import type { ClientApprovalPage,ClientApprovalRequest } from "./model";

export function ClientApprovalsPanel({
  locale,
  items = [],
  messages,
  result,
  organizationId,
}: {
  locale: Locale;
  items?: ClientApprovalRequest[];
  messages: ApprovalMessages;
  result?: ClientApprovalPage;
  organizationId?: string | null;
}) {
  const href = (page = 1) => `/${locale}/organisation/approbations?${new URLSearchParams({ ...(organizationId ? { organizationId } : {}), approvalPage: String(page) })}`;
  if (result && result.status !== "success") {
    const text =
      result.status === "organization_required"
        ? messages.organizationRequired
        : result.status === "unauthenticated"
          ? messages.unauthenticated
          : result.status === "forbidden"
            ? messages.forbiddenLoad
            : messages.unavailable;
    return (
      <section className="client-card" role="alert" aria-labelledby="client-approvals">
        <WorkspaceHeading id="client-approvals" Icon={CircleAlert} tone="coral" title={messages.title} detail={text} />
        {result.status === "unauthenticated" ? (
          <Link className="client-ghost-link" href={`/${locale}/connexion?${new URLSearchParams({ next: href() })}`}>
            {messages.retry}
          </Link>
        ) : (
          <Link className="client-ghost-link" href={href()}>
            {messages.retry}
          </Link>
        )}
        <p className="client-access-note">{messages.reference}</p>
      </section>
    );
  }
  const visible = result?.status === "success" ? result.items : items;
  const resourceLabel = (type: string) => messages.resources[type as keyof typeof messages.resources] ?? messages.resourceFallback;
  return (
    <section className="client-card" aria-labelledby="client-approvals">
      <WorkspaceHeading id="client-approvals" Icon={Stamp} title={messages.title} detail={visible.length === 0 ? messages.empty : messages.intro} />
      {visible.length === 0 ? null : (
        <ul className="ws-cards">
          {visible.map((item) => (
            <li key={item.id}>
              <div className="ws-cards__head">
                <h3>{resourceLabel(item.resourceType)}</h3>
                <span className="client-status-chip" data-tone={item.status === "PENDING" ? "peach" : item.status === "APPROVED" ? "mint" : "coral"}>{messages.statuses[item.status]}</span>
              </div>
              {item.labelFr ? <p>{locale === "ar" ? item.labelAr : item.labelFr}</p> : null}
              <dl className="ws-lines">
                {item.amountMinor && item.currency ? <div><dt>{messages.amount}</dt><dd><bdi dir="ltr">{formatExactMoney(item.amountMinor, item.currency, locale)}</bdi></dd></div> : null}
                <div>
                  <dt>{messages.requestedAt}</dt>
                  <dd>
                    <time dateTime={item.requestedAt}>{casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(item.requestedAt))}</time>
                  </dd>
                </div>
              </dl>
              {item.path ? (
                <Link
                  className="client-ghost-link"
                  href={`/${locale}${item.path.replace("#", `?organizationId=${organizationId ?? ""}#`)}${item.path.includes("#") ? "" : `?organizationId=${organizationId ?? ""}`}`}
                >
                  {messages.resume}
                </Link>
              ) : null}
              {item.completed ? <p>{messages.commandCompleted}</p> : item.canResume ? <ApprovalResumeForm organizationId={organizationId} item={item} locale={locale} messages={messages} /> : null}
              {item.status === "PENDING" ? <ApprovalDecisionForm item={item} locale={locale} messages={messages} idempotencyKey={randomUUID()} /> : null}
            </li>
          ))}
        </ul>
      )}
      {result?.status === "success" && (result.page > 1 || result.hasNext) ? (
        <nav aria-label={messages.title} className="workspace-pager">
          {result.page > 1 ? (
            <Link href={href(result.page - 1)} className="client-ghost-link">
              {messages.previous}
            </Link>
          ) : null}
          {result.hasNext ? (
            <Link href={href(result.page + 1)} className="client-ghost-link">
              {messages.next}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </section>
  );
}
