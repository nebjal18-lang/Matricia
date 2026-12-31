import Link from "@/modules/shared/ui/intent-link";
import { ArrowLeft, ArrowRight, Building2, FileText, Folder, FolderOpen, Info, MessageCircle, Search } from "lucide-react";
import type { ReactNode } from "react";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-requests-projects.css";
import "@/modules/client/ui/client-documents-messages-finances.css";

export type MessageThreadItem = { id: string; title: string; meta: string; href: string; kind?: "request" | "mission"; selected?: boolean; at?: string };
export type MessageContext = {
  title: string;
  kind: "request" | "mission";
  status: string | null;
  counterpart: string;
  total: number;
  href: string | null;
  files: Array<{ id: string; name: string; href: string | null }>;
};

const copy = {
  fr: {
    kinds: { request: "Demande", mission: "Mission" },
    notifications: "Notifications",
    empty: "Aucun échange pour le moment. Les conversations apparaîtront ici depuis une demande ou une mission.",
    noMatch: "Aucune conversation ne correspond à votre recherche.",
    error: "Les fils sont momentanément indisponibles. Réessayez.",
    back: "Toutes les conversations",
    submit: "Rechercher",
    status: "Statut", with: "Avec", exchanged: "Messages",
    files: "Pièces de cette conversation",
    noFiles: "Aucune pièce sur cette page de l’échange.",
    pendingFile: "En cours de contrôle",
    noContext: "Ouvrez une conversation pour voir le dossier concerné.",
  },
  ar: {
    kinds: { request: "طلب", mission: "مهمة" },
    notifications: "الإشعارات",
    empty: "لا توجد مراسلات حالياً. ستظهر المحادثات هنا انطلاقاً من طلب أو مهمة.",
    noMatch: "لا توجد محادثة مطابقة لبحثكم.",
    error: "المحادثات غير متاحة مؤقتاً. حاولوا مجدداً.",
    back: "كل المحادثات",
    submit: "بحث",
    status: "الحالة", with: "مع", exchanged: "الرسائل",
    files: "مرفقات هذه المحادثة",
    noFiles: "لا مرفقات في هذه الصفحة من المحادثة.",
    pendingFile: "قيد الفحص",
    noContext: "افتحوا محادثة لعرض الملف المعني.",
  },
} as const;

/** On a phone, `open` decides which column is shown: the list, or the conversation the person asked for. */
export function MessagesBoard({ locale, query, search, children, threads, serverFiltered = false, inboxError = false, inboxFooter, context = null, open = "list", showSpaceLinks = true }: {
  locale: Locale;
  query: string;
  search?: string;
  children: ReactNode;
  threads?: MessageThreadItem[];
  organizationName?: string | null;
  serverFiltered?: boolean;
  inboxError?: boolean;
  inboxFooter?: ReactNode;
  context?: MessageContext | null;
  open?: "list" | "conversation";
  showSpaceLinks?: boolean;
}) {
  const c = spaceCopy(locale);
  const t = copy[locale];
  const needle = (search ?? "").trim().toLocaleLowerCase();
  const inbox = (threads ?? []).filter((item) => serverFiltered || !needle || `${item.title} ${item.meta}`.toLocaleLowerCase().includes(needle));
  const params = new URLSearchParams(query.replace(/^\?/u, ""));
  const organizationId = params.get("organizationId");
  if (search) params.set("q", search);
  const listHref = `/${locale}/messagerie${params.size ? `?${params}` : ""}`;
  return (
    <main className="client-page client-rq client-ms" data-open={open}>
      <div className="client-ms-grid">
        <section className="client-card client-ms-inbox" aria-label={c.msgTitle}>
          <form className="client-ms-search" action={`/${locale}/messagerie`} method="get" role="search">
            {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
            <label className="client-rq-search"><Search className="size-4" aria-hidden /><span className="sr-only">{c.searchThread}</span><input type="search" name="q" maxLength={120} defaultValue={search} placeholder={c.searchThread} /></label>
            <button type="submit" className="sr-only">{t.submit}</button>
          </form>
          <nav className="client-dc-tabs" aria-label={c.msgTitle}>
            <Link href={`/${locale}/messagerie${query}`} aria-current={search ? undefined : "page"}>{c.all}</Link>
            <Link href={`/${locale}/notifications${query}`}>{t.notifications}</Link>
          </nav>
          {inboxError ? <p role="alert" className="client-dc-empty">{t.error}</p> : inbox.length === 0 ? <p className="client-dc-empty">{needle ? t.noMatch : t.empty}</p> : (
            <ul className="client-ms-threads" id="messages-inbox">
              {inbox.map((item) => {
                const mission = item.kind === "mission";
                return (
                  <li key={item.id}><Link href={item.href} aria-current={item.selected ? "true" : undefined}>
                    <span className="client-rq-icon" data-tone={mission ? "coral" : "violet"} aria-hidden>{mission ? <Folder className="size-5" /> : <MessageCircle className="size-5" />}</span>
                    <span><strong><bdi>{item.title}</bdi></strong><small>{item.meta}</small>{item.at ? <small>{item.at}</small> : null}{item.kind ? <span className="client-rq-chip" data-tone={mission ? "peach" : "sky"}>{t.kinds[item.kind]}</span> : null}</span>
                  </Link></li>
                );
              })}
            </ul>
          )}
          {inboxFooter}
        </section>
        <section className="client-card client-ms-thread">
          {open === "conversation" ? <Link href={listHref} className="client-ms-back"><ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />{t.back}</Link> : null}
          {children}
        </section>
        <aside className="client-card client-pj-card client-ms-context" aria-labelledby="messages-contexte">
          <header><span className="client-rq-icon" data-shape="square" data-tone="coral" aria-hidden><FolderOpen className="size-5" /></span><div><h2 id="messages-contexte">{c.context}</h2></div></header>
          {context ? (
            <>
              <div className="client-ms-dossier">
                <h3><bdi>{context.title}</bdi></h3>
                <dl>
                  {context.status ? <div><dt>{t.status}</dt><dd><span className="client-rq-chip" data-tone="sky">{context.status}</span></dd></div> : null}
                  <div><dt>{t.with}</dt><dd>{context.counterpart}</dd></div>
                  <div><dt>{t.exchanged}</dt><dd>{context.total}</dd></div>
                </dl>
                {context.href ? <Link href={context.href} className="client-rq-open">{c.openTheFolder}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link> : null}
              </div>
              <h3 className="client-ms-files-title"><FileText className="size-4" aria-hidden />{t.files}</h3>
              {context.files.length === 0 ? <p className="client-rq-note">{t.noFiles}</p> : (
                <ul className="client-ms-files">
                  {context.files.map((file) => <li key={file.id}><FileText className="size-4" aria-hidden />{file.href ? <a href={file.href}><bdi>{file.name}</bdi></a> : <span><bdi>{file.name}</bdi><small>{t.pendingFile}</small></span>}</li>)}
                </ul>
              )}
            </>
          ) : (
            <>
              <p className="client-rq-note">{t.noContext}</p>
              {showSpaceLinks ? <div className="client-pj-links"><Link href={`/${locale}/client/demandes${query}`}>{c.requestsTab}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link><Link href={`/${locale}/client/missions${query}`}>{c.missionsTab}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></div> : null}
            </>
          )}
          <p className="client-dc-info"><Info className="size-4" aria-hidden />{c.accessNote}</p>
        </aside>
      </div>
    </main>
  );
}

export type ConversationMessage = { id: string; mine: boolean; sender: string; at: string; body: string; attachments?: ReactNode };

export function ConversationMessages({ messages, label }: { messages: ConversationMessage[]; label: string }) {
  return (
    <ol className="client-ms-messages" aria-label={label}>
      {messages.map((message) => (
        <li key={message.id} data-side={message.mine ? "out" : "in"}>
          <span className="client-rq-icon" data-tone={message.mine ? "sky" : "violet"} aria-hidden>{message.mine ? <Building2 className="size-4" /> : <MessageCircle className="size-4" />}</span>
          <div><strong>{message.sender}</strong><small>{message.at}</small><p dir="auto">{message.body}</p>{message.attachments}</div>
        </li>
      ))}
    </ol>
  );
}
