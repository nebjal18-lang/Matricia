import { MessagesSquare } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { pluralFr } from "@/modules/shared/lib/format/plural";
import { InternalMessageAttachments,MessageAttachments } from "@/modules/shared/ui/internal-message-attachments";
import { OpenFranchiseMessageForm,SendFranchiseMessageForm } from "@/modules/franchise/screens/messages/forms";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { loadFranchiseMessaging } from "@/modules/franchise/data/messaging/repository";

type MessagingScope = {
  locale: Locale;
  organizationId: string;
  franchiseId: string;
  commandKey: string;
};

type LoadedMessaging = NonNullable<Awaited<ReturnType<typeof loadFranchiseMessaging>>>;

export function FranchiseMessagesWorkspace({
  locale,
  scope,
  loaded,
  link,
  searchQuery,
  queryFil,
  queryBefore,
}: {
  locale: Locale;
  scope: MessagingScope;
  loaded: Extract<LoadedMessaging, { status: "success" }>;
  link: (updates: Record<string, string | null>) => string;
  searchQuery?: string | undefined;
  queryFil?: string | undefined;
  queryBefore?: string | undefined;
}) {
  const ar = locale === "ar";
  return (
    <main className="client-page">
      <div className="ws-split">
        <section className="client-card client-stack">
          <WorkspaceHeading id="threads-title" Icon={MessagesSquare} title={ar ? "المحادثات" : "Conversations"} {...(loaded.inbox.length === 0 ? { detail: ar ? "لا توجد محادثة بعد." : "Aucune conversation pour le moment." } : {})} />
          {loaded.inbox.length > 0 || searchQuery ? <form method="get" className="ws-search">
            <input type="hidden" name="organizationId" value={scope.organizationId} />
            <input type="hidden" name="franchiseId" value={scope.franchiseId} />
            <label className="ws-field">
              {ar ? "البحث في المواضيع والرسائل" : "Rechercher dans les objets et messages"}
              <input name="q" defaultValue={searchQuery ?? ""} maxLength={120} />
            </label>
            <button type="submit" className="franchise-tool">
              {ar ? "بحث" : "Rechercher"}
            </button>
          </form> : null}
          {searchQuery ? <p role="status">{ar ? `${loaded.total} محادثة مطابقة` : pluralFr(loaded.total, { one: "{n} conversation correspondante", other: "{n} conversations correspondantes" })}</p> : null}
          <ul className="client-feed">
            {loaded.inbox.map((thread) => (
              <li key={thread.id}>
                <span>
                  <Link aria-current={queryFil === thread.id ? "page" : undefined} className="client-soft-link" href={link({ fil: thread.id })}>
                  {thread.subject}
                </Link>
                  <small>
                  {ar ? `${thread.message_count} رسالة` : pluralFr(thread.message_count, { one: "{n} message", other: "{n} messages" })} ·{" "}
                  {thread.counterparty_alias === "CLIENT" ? (ar ? "عميل" : "Client") : ar ? "مقدم خدمة" : "Prestataire"}
                </small>
                </span>
              </li>
            ))}
          </ul>
          <nav className="workspace-pager" aria-label={ar ? "صفحات المحادثات" : "Pages des conversations"}>
            {loaded.page > 1 ? (
              <Link className="franchise-tool" href={link({ page: String(loaded.page - 1) })}>
                {ar ? "السابق" : "Précédent"}
              </Link>
            ) : null}
            {loaded.page * loaded.pageSize < loaded.total ? (
              <Link className="franchise-tool" href={link({ page: String(loaded.page + 1) })}>
                {ar ? "التالي" : "Suivant"}
              </Link>
            ) : null}
          </nav>
        </section>
        <section className="client-card client-stack">
          {loaded.conversation ? (
            <>
              <h2>{loaded.conversation.thread.subject}</h2>
              <p>
                {loaded.conversation.messages.length} / {loaded.conversation.total}{" "}
                {ar ? "رسالة. تُعرض هوية المشاركين المحمية." : `${loaded.conversation.total > 1 ? "messages" : "message"}. Les participants utilisent leur identité protégée.`}
              </p>
              <nav aria-label={ar ? "سجل المحادثة" : "Historique de la conversation"} className="flex flex-wrap gap-3">
                {loaded.conversation.nextCursor ? (
                  <Link
                    className="franchise-tool"
                    href={link({
                      before: loaded.conversation.nextCursor.createdAt,
                      beforeId: loaded.conversation.nextCursor.id,
                    })}
                  >
                    {ar ? "رسائل أقدم" : "Messages plus anciens"}
                  </Link>
                ) : null}
                {queryBefore ? (
                  <Link className="franchise-tool" href={link({ before: null, beforeId: null })}>
                    {ar ? "أحدث الرسائل" : "Messages récents"}
                  </Link>
                ) : null}
              </nav>
              <ol className="client-stack">
                {loaded.conversation.messages.map((message) => (
                  <li key={message.id} className="ws-panel">
                    <strong>
                      {message.sender_alias === "FRANCHISE"
                        ? ar
                          ? "صاحب الامتياز"
                          : "Franchisé"
                        : message.sender_alias === "CLIENT"
                          ? ar
                            ? "العميل"
                            : "Client"
                          : ar
                            ? "مقدم الخدمة"
                            : "Prestataire"}
                    </strong>
                    <time className="block text-sm" dateTime={message.created_at}>
                      {casablancaDateFormat(ar ? "ar-MA" : "fr-MA", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(message.created_at))}
                    </time>
                    <p className="whitespace-pre-wrap">{message.body}</p>
                    <MessageAttachments attachments={message.attachments} locale={locale} />
                  </li>
                ))}
              </ol>
              <SendFranchiseMessageForm key={loaded.conversation.thread.id} scope={scope} threadId={loaded.conversation.thread.id} locked={loaded.conversation.thread.status === "LOCKED"} />
              {loaded.conversation.thread.status !== "LOCKED" ? (
                <InternalMessageAttachments threadId={loaded.conversation.thread.id} senderOrganizationId={loaded.conversation.thread.participant_organization_id} locale={locale} />
              ) : null}
            </>
          ) : (
            <OpenFranchiseMessageForm scope={scope} options={loaded.options} />
          )}
          {loaded.conversation ? (
            <Link className="franchise-tool" href={link({ fil: null, before: null, beforeId: null })}>
              {ar ? "تبادل جديد" : "Nouvel échange"}
            </Link>
          ) : null}
        </section>
      </div>
    </main>
  );
}
