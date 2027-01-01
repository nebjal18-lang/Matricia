import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { NotificationDashboard } from "@/modules/shared/lib/notifications/model";
import type { NotificationMessages } from "./messages";

export function notificationHistoryHref(locale: Locale, organizationId: string, workspace: string | undefined, history: { q?: string; unread?: boolean; before?: string; beforeId?: string }) {
  const query = new URLSearchParams({ organizationId });
  if (workspace) query.set("workspace", workspace);
  if (history.q) query.set("q", history.q);
  if (history.unread) query.set("unread", "1");
  if (history.before && history.beforeId) {
    query.set("before", history.before);
    query.set("beforeId", history.beforeId);
  }
  return `/${locale}/notifications?${query}`;
}

export function NotificationHistoryControls({ dashboard, locale, workspace, m }: { dashboard: NotificationDashboard; locale: Locale; workspace?: string | undefined; m: NotificationMessages }) {
  const history = dashboard.history;
  const first = notificationHistoryHref(locale, dashboard.organizationId, workspace, {
    ...(history?.q !== undefined && { q: history.q }),
    ...(history?.unread !== undefined && { unread: history.unread }),
  });
  return (
    <div className="client-stack">
      <form method="get" action={`/${locale}/notifications`} className="ws-form" data-inline="true" role="search">
        <input type="hidden" name="organizationId" value={dashboard.organizationId} />
        {workspace ? <input type="hidden" name="workspace" value={workspace} /> : null}
        <div className="ws-field">
          <label htmlFor="notification-search">
            {m.search}
          </label>
          <input id="notification-search" type="search" name="q" maxLength={160} defaultValue={history?.q ?? ""} />
        </div>
        <label className="ws-check">
          <input type="checkbox" name="unread" value="1" defaultChecked={history?.unread} />
          {m.unreadOnly}
        </label>
        <button type="submit" className="client-ghost-link">
          {m.searchAction}
        </button>
      </form>
      <nav aria-label={m.navigation} className="ws-actions">
        {history?.q || history?.unread ? (
          <Link className="client-text-link" href={notificationHistoryHref(locale, dashboard.organizationId, workspace, {})}>
            {m.reset}
          </Link>
        ) : null}
        {history?.before ? (
          <Link className="client-text-link" href={first}>
            {m.firstPage}
          </Link>
        ) : null}
        {history?.next ? (
          <Link
            className="client-text-link"
            href={notificationHistoryHref(locale, dashboard.organizationId, workspace, { q: history.q, unread: history.unread, before: history.next.createdAt, beforeId: history.next.id })}
          >
            {m.older}
          </Link>
        ) : null}
      </nav>
    </div>
  );
}
