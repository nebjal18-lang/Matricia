import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { MessagesSquare } from "lucide-react";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { InternalMessageAttachments,MessageAttachments } from "@/modules/shared/ui/internal-message-attachments";
import type { MessagingFailure } from "@/modules/shared/lib/internal-messaging/repository";
import type { ThreadPage,MessageCursor } from "@/modules/shared/lib/internal-messaging/model";
import { OpenThreadForm,SendMessageForm } from "@/app/[locale]/messagerie/messaging-forms";
import { getMessagingMessages } from "@/app/[locale]/messagerie/messages";
import type { InboxThread,ThreadConversation,ThreadOption } from "@/modules/shared/lib/internal-messaging/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

function date(value: string, locale: Locale) {
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export type ProviderInboxNotification = {
  id: string;
  subject: string;
  createdAt: string;
  href: string | null;
  unread: boolean;
};

export function ProviderInboxBoard({
  locale,
  query,
  threads,
  conversation,
  options,
  preferredRfqId,
  organizationId,
  search = "",
  page = 1,
  total,
  pageSize = 25,
  inboxError,
  conversationError,
  optionsError = false,
  history,
}: {
  locale: Locale;
  query: string;
  threads: InboxThread[];
  conversation: ThreadConversation | null;
  options: ThreadOption[];
  preferredRfqId?: string | undefined;
  organizationId?: string | null;
  search?: string;
  page?: number;
  total?: number | undefined;
  pageSize?: number | undefined;
  inboxError?: MessagingFailure | undefined;
  conversationError?: MessagingFailure | undefined;
  optionsError?: boolean;
  history?: ThreadPage | undefined;
}) {
  const m = getMessagingMessages(locale);
  const filteredOptions = preferredRfqId ? options.filter((item) => item.rfqId === preferredRfqId) : options;
  const openOptions = filteredOptions.map((item) => ({ ...item, label: item.context === "CONTRACT" ? (locale === "ar" ? "ملف عقد" : "Dossier contractuel") : locale === "ar" ? "طلب" : "Demande" }));
  const tr = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const base = `/${locale}/sous-traitant/messages`;
  const pageHref = (next: number) => {
    const params = new URLSearchParams(query);
    params.set("page", String(next));
    return `${base}?${params}`;
  };
  const historyHref = (cursor?: MessageCursor) => {
    const params = new URLSearchParams(query);
    params.delete("before");
    params.delete("beforeId");
    if (cursor) {
      params.set("before", cursor.createdAt);
      params.set("beforeId", cursor.id);
    }
    return `${base}/${conversation!.thread.id}${params.size ? `?${params}` : ""}`;
  };
  const errorMessage = (reason: MessagingFailure) =>
    reason === "FORBIDDEN" ? tr("Cette conversation n’est pas accessible dans l’organisation sélectionnée.", "هذه المحادثة غير متاحة في المؤسسة المختارة.") : m.loadError;
  return (
    <main className="client-page provider-workbench provider-messages">
      <section className="provider-messages-grid" id="messages">
        <article className="client-card provider-thread-list">
          <WorkspaceHeading id="provider-inbox-title" Icon={MessagesSquare} title={m.threads} />
          {threads.length > 0 || search ? (
            <form method="get" action={base} role="search" className="ws-search">
              {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
              <label htmlFor="provider-inbox-search" className="sr-only">
                {tr("Rechercher une conversation", "البحث عن محادثة")}
              </label>
              <input id="provider-inbox-search" type="search" name="q" defaultValue={search} maxLength={120} placeholder={tr("Objet de la conversation", "موضوع المحادثة")} />
              <button className="client-ghost-link" type="submit">
                {tr("Rechercher", "بحث")}
              </button>
            </form>
          ) : null}
          {inboxError ? (
            <p role="alert">
              {errorMessage(inboxError)} <Link href={`${base}${query}`}>{tr("Réessayer", "إعادة المحاولة")}</Link>
            </p>
          ) : threads.length === 0 ? (
            <p>
              {search
                ? m.empty
                : tr("Aucune conversation pour le moment. Une conversation s’ouvre quand vous répondez à une demande de client.", "لا محادثة حاليا. تفتح المحادثة عندما تردون على طلب عميل.")}{" "}
              {search ? null : <Link href={`/${locale}/sous-traitant/consultations${query}`}>{tr("Voir les demandes", "عرض الطلبات")}</Link>}
            </p>
          ) : (
            <ul className="ws-threads">
              {threads.map((thread) => (
                <li key={thread.id}>
                  <Link href={`/${locale}/sous-traitant/messages/${thread.id}${query}`} aria-current={conversation?.thread.id === thread.id ? "true" : undefined}>
                    <strong>
                      <bdi>{thread.subject}</bdi>
                    </strong>
                    <small>
                      {thread.counterparty_alias === "CLIENT" ? m.client : m.provider} · {date(thread.last_message_at, locale)}
                    </small>
                    <em className="client-status-chip" data-tone="sky">
                      {thread.object_type === "FRANCHISE_RFQ" ? tr("Demande du réseau", "طلب الشبكة") : m.consultation}
                    </em>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!inboxError && total !== undefined && (page > 1 || page * pageSize < total) ? (
            <nav className="workspace-pager" aria-label={tr("Pages de conversations", "صفحات المحادثات")}>
              {page > 1 ? <Link href={pageHref(page - 1)}>{tr("Précédent", "السابق")}</Link> : null}
              <span>
                {tr("Page", "الصفحة")} {page}
              </span>
              {page * pageSize < total ? <Link href={pageHref(page + 1)}>{tr("Suivant", "التالي")}</Link> : null}
            </nav>
          ) : null}
          {optionsError ? (
            <p role="alert">{tr("Les demandes permettant d’ouvrir un échange sont indisponibles. Réessayez le chargement.", "تعذر تحميل الطلبات المتاحة لبدء محادثة. أعد المحاولة.")}</p>
          ) : openOptions.length ? (
            <details className="ws-more" open={threads.length === 0 || Boolean(preferredRfqId)}>
              <summary>{tr("Nouvelle conversation", "محادثة جديدة")}</summary>
              <OpenThreadForm options={openOptions} locale={locale} m={m} successBase={`/${locale}/sous-traitant/messages`} successSuffix={query} />
            </details>
          ) : null}
        </article>
        <article className="client-card provider-message-pane">
          {conversationError ? (
            <p role="alert">
              {errorMessage(conversationError)} <Link href={`${base}${query}`}>{tr("Retour aux conversations", "العودة إلى المحادثات")}</Link>
            </p>
          ) : conversation ? (
            <>
              <header className="ws-thread-head">
                <h2>
                  <bdi>{conversation.thread.subject}</bdi>
                </h2>
                <Link href={`/${locale}/sous-traitant/consultations/${conversation.thread.object_id}${query}`} className="client-ghost-link">
                  {tr("Ouvrir le dossier", "فتح الملف")}
                </Link>
              </header>
              <ol className="ws-bubbles" aria-label={tr("Messages", "الرسائل")}>
                {conversation.messages.map((message) => (
                  <li key={message.id} data-side={message.mine ? "out" : "in"}>
                    <div>
                      <strong>{message.mine ? tr("Vous", "أنتم") : message.sender_alias === "CLIENT" ? m.client : message.sender_alias === "FRANCHISE" ? m.franchise : m.provider}</strong>
                      <small>{date(message.created_at, locale)}</small>
                      <p>{message.body}</p>
                      <MessageAttachments attachments={message.attachments} locale={locale} />
                    </div>
                  </li>
                ))}
              </ol>
              {history && (history.hasMore || history.messages.length < history.total) ? (
                <nav className="ws-actions" aria-label={tr("Historique de conversation", "سجل المحادثة")}>
                  {history.hasMore && history.nextCursor ? <Link href={historyHref(history.nextCursor)}>{tr("Messages plus anciens", "رسائل أقدم")}</Link> : null}
                  <Link href={historyHref()}>{tr("Messages les plus récents", "أحدث الرسائل")}</Link>
                </nav>
              ) : null}
              {conversation.thread.can_send !== true && conversation.thread.status !== "LOCKED" ? (
                <p role="status">
                  {conversation.thread.can_send === false
                    ? tr("Cette conversation est en lecture seule pour votre rôle ou votre affectation.", "هذه المحادثة للقراءة فقط بحسب دوركم أو إسناد المهمة إليكم.")
                    : tr("Les droits d’envoi sont indisponibles. Rechargez cette conversation.", "صلاحيات الإرسال غير متاحة. أعد تحميل المحادثة.")}
                </p>
              ) : (
                <SendMessageForm
                  threadId={conversation.thread.id}
                  senderOrganizationId={conversation.thread.participant_organization_id}
                  locale={locale}
                  m={m}
                  locked={conversation.thread.status === "LOCKED"}
                />
              )}
              {conversation.thread.status !== "LOCKED" && conversation.thread.can_send === true ? (
                <details className="ws-more">
                  <summary>{tr("Joindre un document", "إرفاق وثيقة")}</summary>
                  <InternalMessageAttachments threadId={conversation.thread.id} senderOrganizationId={conversation.thread.participant_organization_id} locale={locale} />
                </details>
              ) : null}
              <p className="client-access-note">{m.privacy}</p>
            </>
          ) : threads.length === 0 && !inboxError ? (
            <WorkspaceEmpty
              Icon={MessagesSquare}
              title={tr("Écrivez à votre client", "راسلوا عميلكم")}
              detail={
                openOptions.length > 0
                  ? tr("Choisissez un dossier, donnez un objet, puis écrivez à votre client. La conversation s’affichera ici.", "اختاروا ملفا وحددوا موضوعا ثم راسلوا عميلكم. ستظهر المحادثة هنا.")
                  : tr("Vos échanges avec le client s’afficheront ici.", "ستظهر هنا محادثاتكم مع العميل.")
              }
            />
          ) : (
            <WorkspaceEmpty
              Icon={MessagesSquare}
              title={tr("Choisissez une conversation", "اختاروا محادثة")}
              detail={inboxError ? tr("Choisissez une conversation après avoir rétabli le chargement.", "اختر محادثة بعد استعادة تحميل البيانات.") : m.choose}
            />
          )}
        </article>
      </section>
    </main>
  );
}
