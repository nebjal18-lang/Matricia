import { loadLaunchFeatureEnv } from "@/modules/shared/lib/launch-features-server";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import type { ReactNode } from "react";
import {messageHistoryHref,parseMessageCursor} from "./history-navigation";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { InternalMessageAttachments, MessageAttachments } from "@/modules/shared/ui/internal-message-attachments";
import { Badge } from "@/modules/shared/ui/badge";
import { createInternalMessagingRepository } from "@/modules/shared/lib/internal-messaging/server-repository";
import { resolveWorkspaceShell } from "@/modules/shared/lib/connected-space/workspace-shell";
import { isLocale, type Locale } from "@/modules/shared/lib/i18n/locale";
import { resolveConnectedSpace } from "@/modules/shared/lib/account-security/connected-space";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { Paperclip } from "lucide-react";
import { loadRequestDossiers, loadRfqRequestIds, type RequestDossier } from "@/modules/client/data/dossiers/titles";
import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import { MessagesBoard, SpaceActions } from "@/modules/client/screens/spaces/boards";
import { ConversationMessages } from "@/modules/client/screens/spaces/messages-board";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { providerMessagesStatus } from "@/modules/provider/data/home/page-objective";
import { OpenThreadForm, SendMessageForm } from "./messaging-forms";
import { getMessagingMessages } from "./messages";

function date(value: string, locale: Locale) {
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function ConversationPanel({
  locale,
  m,
  result,historyNavigation,organizationId,
}: {
  historyNavigation?:ReactNode;
  organizationId?:string;
  locale: Locale;
  m: ReturnType<typeof getMessagingMessages>;
  result: Awaited<ReturnType<Awaited<ReturnType<typeof createInternalMessagingRepository>>["load"]>>;
}) {
  if (result.status === "error") {
    return <p role="alert">{m.loadError}</p>;
  }
  const fr = locale === "fr";
  if (result.value.conversation) {
    const { thread, messages } = result.value.conversation;
    const alias = (kind: string) => (kind === "CLIENT" ? m.client : kind === "FRANCHISE" ? m.franchise : m.provider);
    return (
      <>
        <header className="client-ms-head">
          <h2>{thread.subject}</h2>
          <Badge variant="outline">{m.policy}</Badge>
        </header>
        {historyNavigation}
        <ConversationMessages
          label={m.conversation}
          messages={messages.map((message) => ({
            id: message.id,
            mine: message.mine,
            sender: message.mine ? (fr ? "Vous" : "أنتم") : alias(message.sender_alias),
            at: date(message.created_at, locale),
            body: message.body,
            attachments: message.attachments.length ? <MessageAttachments attachments={message.attachments} locale={locale} /> : null,
          }))}
        />
        {thread.can_send !== true && thread.status !== "LOCKED" ? <p role="status">{thread.can_send === false ? (fr ? "Cette conversation est en lecture seule pour votre rôle ou votre affectation." : "هذه المحادثة للقراءة فقط بحسب دوركم أو إسناد المهمة إليكم.") : (fr ? "Les droits d’envoi sont indisponibles. Rechargez cette conversation." : "صلاحيات الإرسال غير متاحة. أعد تحميل المحادثة.")}</p> : <SendMessageForm
          threadId={thread.id}
          senderOrganizationId={thread.participant_organization_id}
          locale={locale}
          m={m}
          locked={thread.status === "LOCKED"}
        />}
        {thread.status !== "LOCKED" && thread.can_send === true ? (
          <details className="client-ms-attach">
            <summary><Paperclip className="size-4" aria-hidden />{fr ? "Envoyer avec une pièce jointe" : "الإرسال مع مرفق"}</summary>
            <InternalMessageAttachments threadId={thread.id} senderOrganizationId={thread.participant_organization_id} locale={locale} />
          </details>
        ) : null}
      </>
    );
  }
  if (result.value.options.length === 0) {
    return <p className="client-dc-empty">{fr ? "Aucun dossier ne permet d’écrire pour le moment. Une conversation s’ouvre dès qu’un prestataire participe à votre demande." : "لا يوجد ملف يتيح المراسلة حالياً. تُفتح المحادثة بمجرد مشاركة مقدم خدمة في طلبكم."}</p>;
  }
  return <OpenThreadForm options={result.value.options} locale={locale} m={m} {...(organizationId !== undefined && { organizationId })} />;
}

export default async function MessagingPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ fil?: string; organizationId?: string; q?: string; page?:string;before?:string;beforeId?:string;nouveau?:string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveConnectedSpace({ locale, ...(query.organizationId !== undefined && { organizationId: query.organizationId }) });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/messagerie` }));
  await loadLaunchFeatureEnv();
  const repository=await createInternalMessagingRepository(),page=Math.min(100000,Math.max(1,Number.parseInt(query.page??"1",10)||1)),needle=(query.q??"").trim().slice(0,200);
  const cursor=parseMessageCursor(query);if(!cursor.valid)notFound();
  const organizationId = space.selectedOrganizationId ?? undefined;
  const [options, workspaceShell, inbox] = await Promise.all([
    repository.load(undefined, { skipInbox: true, organizationId }),
    resolveWorkspaceShell(space.selectedOrganizationId),
    repository.search(needle, organizationId, page),
  ]);
  const inboxThreads = inbox.status === "success" ? inbox.value.inbox : [];
  const composing = query.nouveau === "1" && !query.fil;
  // The most recent conversation is shown right away; the address keeps naming the one the person chose.
  const threadId = query.fil ?? (composing ? undefined : inboxThreads[0]?.id);
  const history = threadId ? await repository.history(threadId, cursor.cursor, organizationId) : null;
  const result=options.status==="error"?options:history?.status==="error"?history:{status:"success"as const,value:{...options.value,conversation:history?.status==="success"?history.value:null}};
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/messagerie` }));
  const m = getMessagingMessages(locale);
  const c = spaceCopy(locale);
  const isClient = workspaceShell !== "provider";
  const alias = (kind: string) => (kind === "CLIENT" ? m.client : kind === "FRANCHISE" ? m.franchise : m.provider);
  const conversation = result.status === "success" ? result.value.conversation : null;
  const optionRequests = result.status === "success" && !conversation ? await loadRfqRequestIds(await getSupabaseServerClient(), result.value.options.map((option) => option.rfqId)) : new Map<string, string>();
  const dossiers = isClient ? await loadRequestDossiers(await getSupabaseServerClient(), [...inboxThreads.map((thread) => thread.service_request_id), ...(conversation ? [conversation.thread.service_request_id] : []), ...optionRequests.values()]) : new Map<string, RequestDossier>();
  const dossierKind = (requestId: string) => { const dossier = dossiers.get(requestId); return dossier ? (dossier.status === "CONTRACTED" ? "mission" as const : "request" as const) : undefined; };
  if (result.status === "success") result.value.options = result.value.options.map((option) => {
    const title = dossiers.get(optionRequests.get(option.rfqId) ?? "")?.title;
    return title ? { ...option, title } : option;
  });
  const threads = inboxThreads.map((thread) => {
    const kind = dossierKind(thread.service_request_id);
    return {
      id: thread.id,
      title: thread.subject,
      meta: dossiers.get(thread.service_request_id)?.title ?? alias(thread.counterparty_alias),
      at: date(thread.last_message_at, locale),
      selected: thread.id === threadId,
      ...(kind ? { kind } : {}),
      href: `/${locale}/messagerie?${new URLSearchParams({fil:thread.id,q:needle,page:String(page),...(space.selectedOrganizationId?{organizationId:space.selectedOrganizationId}:{})})}`,
    };
  });
  const requestStatuses: Record<string, string> = getClientRfqMessages(locale).statuses;
  const dossier = conversation ? dossiers.get(conversation.thread.service_request_id) : undefined;
  const context = conversation && history?.status === "success" ? {
    title: dossier?.title ?? conversation.thread.subject,
    kind: dossierKind(conversation.thread.service_request_id) ?? "request" as const,
    status: dossier ? requestStatuses[dossier.status] ?? null : null,
    counterpart: alias(conversation.thread.counterparty_alias),
    total: history.value.total,
    href: isClient && dossier ? `/${locale}/client/demandes/${conversation.thread.service_request_id}${space.selectedQuery}` : null,
    files: conversation.messages.flatMap((message) => message.attachments.map((file) => ({ id: file.id, name: file.name, href: file.download_ready ? `/api/internal-messages/attachments/${file.id}` : null }))),
  } : null;
  const openColumn = query.fil || composing || (inboxThreads.length === 0 && !needle && result.status === "success" && result.value.options.length > 0) ? "conversation" as const : "list" as const;
  // Reading older messages must stay on the conversation shown, even when it was opened by default.
  const historyQuery = { ...query, ...(threadId ? { fil: threadId } : {}), q: needle, page: String(page), organizationId };

  const pageHref=(next:number)=>`/${locale}/messagerie?${new URLSearchParams({q:needle,page:String(next),...(query.fil?{fil:query.fil}:{}),...(space.selectedOrganizationId?{organizationId:space.selectedOrganizationId}:{})})}`;
  const board = (
    <MessagesBoard serverFiltered inboxError={inbox.status==="error"} context={context} open={openColumn} showSpaceLinks={isClient} inboxFooter={inbox.status==="success"&&(page>1||inbox.value.total>page*inbox.value.pageSize)?<><p className="client-rq-note">{inbox.value.total} {locale==="fr"?"conversations":"محادثة"}</p><nav className="client-ms-foot" aria-label={locale==="fr"?"Pages des conversations":"صفحات المحادثات"}>{page>1?<Link className="client-rq-open" href={pageHref(page-1)}>{locale==="fr"?"Précédent":"السابق"}</Link>:null}{inbox.value.total>page*inbox.value.pageSize?<Link className="client-rq-open" href={pageHref(page+1)}>{locale==="fr"?"Suivant":"التالي"}</Link>:null}</nav></>:null} locale={locale} query={space.selectedQuery} search={needle} threads={threads} organizationName={space.organizationName}>
      <ConversationPanel locale={locale} m={m} result={result} organizationId={space.selectedOrganizationId??undefined} historyNavigation={history?.status==="success"&&(history.value.hasMore||cursor.cursor)?<nav className="flex flex-wrap items-center gap-4" aria-label={locale==="fr"?"Historique des messages":"سجل الرسائل"}><p>{history.value.total} {locale==="fr"?"messages au total":"رسالة إجمالاً"}</p>{history.value.hasMore&&history.value.nextCursor?<Link className="inline-flex min-h-11 items-center underline" href={messageHistoryHref(locale,historyQuery,history.value.nextCursor)}>{locale==="fr"?"Messages plus anciens":"رسائل أقدم"}</Link>:null}{cursor.cursor?<Link className="inline-flex min-h-11 items-center underline" href={messageHistoryHref(locale,historyQuery)}>{locale==="fr"?"Messages récents":"الرسائل الحديثة"}</Link>:null}</nav>:null}/>

    </MessagesBoard>
  );

  if (workspaceShell === "provider") {
    const total = inbox.status === "success" ? inbox.value.total : null;
    // Empty inbox, no search, no thread to open: one sentence and the page that unblocks, no empty columns.
    const nothingYet = total === 0 && !needle && !query.fil && result.status === "success" && result.value.options.length === 0;
    return (
      <ProviderAppShell
        locale={locale}
        selectedQuery={space.selectedQuery}
        selectedOrganizationId={space.selectedOrganizationId}
        userEmail={space.userEmail}
        organizations={space.selectedOrganizationId && space.organizationName ? [{ id: space.selectedOrganizationId, name: space.organizationName }] : []}
        active="messages"
        title={m.title}
        lead={m.description}
        objectiveStatus={providerMessagesStatus(total, locale, space.selectedQuery)}
      >
        {nothingYet ? (
          <section className="client-card provider-empty">
            <p role="status">{locale === "ar" ? "ستظهر محادثاتكم هنا عندما يراسلكم عميل حول طلب أو مهمة." : "Vos conversations apparaîtront ici quand un client vous écrira au sujet d’une demande ou d’une mission."}</p>
          </section>
        ) : board}
      </ProviderAppShell>
    );
  }

  return (
    <ClientAppShell
      languagePath={composing ? `/${locale}/messagerie?${new URLSearchParams({ nouveau: "1", ...(organizationId ? { organizationId } : {}) })}` : messageHistoryHref(locale,historyQuery,cursor.cursor)}
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      active="messages"
      title={c.msgTitle}
      lead={c.msgLead}
      kicker={c.kicker}
      actions={<SpaceActions href={`/${locale}/messagerie?${new URLSearchParams({ nouveau: "1", ...(organizationId ? { organizationId } : {}) })}`} label={c.newMessage} />}
    >
      {board}
    </ClientAppShell>
  );
}
