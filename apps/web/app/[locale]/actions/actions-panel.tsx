import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { BellRing,CheckCircle2,ListTodo,UserCheck } from "lucide-react";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { UserActionCenter } from "@/modules/shared/lib/action-center/model";
import type { ActionCenterMessages } from "./messages";

export function ActionsPanel({ center, locale, m }: { center: UserActionCenter; locale: Locale; m: ActionCenterMessages }) {
  const date = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" });
  const mandatory = center.items.filter((item) => item.mandatory).length;
  const human = center.items.filter((item) => item.requiresHumanReview).length;
  const priority = { CRITICAL: ["Urgent", "عاجل", "coral"], HIGH: ["Important", "مهم", "peach"], MEDIUM: ["À suivre", "للمتابعة", "sky"], LOW: ["Pour information", "للعلم", "sky"] } as const;
  const ar = locale === "ar";
  return (
    <div className="client-stack">
      <WorkspaceFigures title={m.all} items={[
        { id: "all", label: m.all, value: <bdi>{center.items.length}</bdi>, tone: "violet", Icon: ListTodo },
        { id: "mandatory", label: m.mandatory, value: <bdi>{mandatory}</bdi>, tone: "coral", Icon: BellRing },
        { id: "human", label: m.human, value: <bdi>{human}</bdi>, tone: "peach", Icon: UserCheck },
      ]} />
      {center.degradedSources.includes("ADMIN") ? <p role="status" className="client-access-note">{m.sourceWarning}</p> : null}
      {center.items.length === 0 ? <WorkspaceEmpty Icon={CheckCircle2} title={m.empty} /> : (
        <section className="client-card" aria-labelledby="action-list-title">
          <WorkspaceHeading id="action-list-title" Icon={ListTodo} title={m.all} detail={m.noAutomaticSanction} />
          <PagedList pageSize={12} className="client-feed" label={m.all} locale={locale} items={center.items.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{item.title}</strong>
                  <small>{m.kinds[item.kind]}{item.organizationName ? ` · ${item.organizationName}` : ""}</small>
                  <small>{item.detail}</small>
                  <small>{item.dueAt ? <>{m.due} : <time dateTime={item.dueAt}>{date.format(new Date(item.dueAt))}</time></> : <time dateTime={item.occurredAt}>{date.format(new Date(item.occurredAt))}</time>}</small>
                </span>
                {item.mandatory ? <span className="client-status-chip" data-tone="coral">{m.mandatoryBadge}</span> : <span className="client-status-chip" data-tone={priority[item.priority][2]}>{priority[item.priority][ar ? 1 : 0]}</span>}
                <Link href={item.href} className="client-ghost-link">{m.open}</Link>
              </li>
            ))} />
        </section>
      )}
    </div>
  );
}
