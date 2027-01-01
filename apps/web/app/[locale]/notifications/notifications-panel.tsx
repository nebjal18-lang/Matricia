import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { Bell,BellOff,BellRing,ShieldCheck,SlidersHorizontal } from "lucide-react";
import { NotificationPreferenceTable } from "@/modules/shared/ui/notification-preference-table";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { NotificationHistoryControls } from "./notification-history-controls";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { NotificationDashboard } from "@/modules/shared/lib/notifications/model";
import { MarkReadForm } from "./notification-forms";
import { getDeliveryStatusLabel,type NotificationMessages } from "./messages";

export function NotificationsPanel({ dashboard: d, locale, m, workspace }: { dashboard: NotificationDashboard; locale: Locale; m: NotificationMessages; workspace?: string | undefined }) {
  const formatter = casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" });
  // A critical alert has a single possible setting: it is listed, not offered as a form with one choice.
  const categories = d.categories.filter((category) => category.code !== "ADMIN_DIGEST" || workspace === "administration"),
    mandatory = categories.filter((category) => category.mandatory),
    optional = categories.filter((category) => !category.mandatory);
  const ar = locale === "ar";
  const unread = d.notifications.filter((item) => !item.read_at).length;
  const level = (priority: string) => priority === "CRITICAL" ? { label: ar ? "عاجل" : "Urgent", tone: "coral" } : priority === "IMPORTANT" ? { label: ar ? "مهم" : "Important", tone: "peach" } : { label: ar ? "معلومة" : "Information", tone: "sky" };
  return (
    <div className="client-stack">
      <WorkspaceFigures title={m.center} items={[
        { id: "unread", label: ar ? "غير مقروءة في هذه الصفحة" : "À lire sur cette page", value: <bdi>{unread}</bdi>, tone: unread ? "coral" : "mint", Icon: BellRing },
        { id: "shown", label: ar ? "إشعارات معروضة" : "Notifications affichées", value: <bdi>{d.notifications.length}</bdi>, tone: "violet", Icon: Bell },
        { id: "always", label: ar ? "تنبيهات ترسل دائما" : "Alertes toujours envoyées", value: <bdi>{mandatory.length}</bdi>, tone: "peach", Icon: ShieldCheck },
      ]} />
      <section className="client-card" aria-labelledby="notification-center">
        <WorkspaceHeading id="notification-center" Icon={Bell} title={m.center} />
        <NotificationHistoryControls dashboard={d} locale={locale} workspace={workspace} m={m} />
        <p aria-live="polite" className="sr-only">{d.notifications.length} {m.results}</p>
        {d.notifications.length === 0 ? <WorkspaceEmpty Icon={BellOff} title={d.history?.q || d.history?.unread ? m.noMatches : m.empty} /> : (
          <PagedList pageSize={8} className="client-feed" label={m.center} locale={locale} items={d.notifications.map((n) => (
              <li key={n.id} data-unread={n.read_at ? undefined : "true"}>
                <span>
                  <strong>{n.subject}</strong>
                  <small>{d.categories.find((category) => category.code === n.category_code)?.label ?? (ar ? "إشعار" : "Notification")} · <time dateTime={n.created_at}>{formatter.format(new Date(n.created_at))}</time>{n.read_at ? "" : ` · ${m.unread}`}</small>
                  <small className="whitespace-pre-wrap">{n.body}</small>
                  {d.canViewDeliveryOperations && n.deliveries.length ? (
                    <details className="ws-more">
                      <summary>{m.deliveryOperations}</summary>
                      <p>{m.deliveryOperationsHint}</p>
                      <dl className="ws-lines">
                        {n.deliveries.map((delivery) => (
                          <div key={delivery.id}>
                            <dt>{delivery.channel === "EMAIL" ? m.channelEmail : delivery.channel === "IN_APP" ? m.channelInApp : <bdi>{delivery.channel}</bdi>}</dt>
                            <dd>{getDeliveryStatusLabel(delivery.status, m)} · {m.attempts} : {delivery.attempt_count} · {m.nextRetry} : {delivery.next_attempt_at ? <time dateTime={delivery.next_attempt_at}>{formatter.format(new Date(delivery.next_attempt_at))}</time> : m.noRetry}{delivery.last_error_code ? <> · {m.errorCode} : <bdi>{delivery.last_error_code}</bdi></> : null}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  ) : null}
                </span>
                <span className="client-status-chip" data-tone={level(n.priority).tone}>{level(n.priority).label}</span>
                <span className="ws-actions">
                  {n.cta_path ? <Link href={n.cta_path} className="client-ghost-link">{m.open}</Link> : null}
                  {n.read_at ? null : <MarkReadForm organizationId={d.organizationId} notificationId={n.id} rowVersion={n.row_version} locale={locale} keyValue={crypto.randomUUID()} m={m} />}
                </span>
              </li>
            ))} />
        )}
      </section>
      <WorkspaceDisclosure id="notification-preferences" Icon={SlidersHorizontal} tone="peach" title={m.preferences} detail={ar ? "اختاروا وتيرة كل إشعار، ثم احفظوا مرة واحدة." : "Choisissez le rythme de chaque notification, puis enregistrez une seule fois."}>
        <NotificationPreferenceTable organizationId={d.organizationId} categories={[...optional, ...mandatory]} preferences={d.preferences} locale={locale} m={m} returnPath={`/${locale}/notifications`} />
        <p className="client-access-note">{m.mandatoryExplanation}</p>
      </WorkspaceDisclosure>
    </div>
  );
}
