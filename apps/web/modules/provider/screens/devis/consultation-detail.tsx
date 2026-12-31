import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight,CalendarClock,ClipboardCheck,Download,FileSignature,FolderOpen,MapPin,MessageSquare,Reply,Target } from "lucide-react";
import type { ReactNode } from "react";
import { consultationDocumentHref,type ConsultationPackDocument,type ProviderQuoteDashboard } from "@/modules/provider/data/quotes/model";
import { formatMinor } from "@/modules/provider/data/billing/model";
import { workbenchCopy } from "@/modules/provider/data/spaces/workbench-copy";
import { getProviderQuoteMessages } from "@/modules/provider/screens/devis/messages";
import { InvitationDecisionForm } from "@/modules/provider/screens/devis/quote-panel";
import { quoteStatusLabel } from "@/modules/provider/screens/devis/status-labels";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { moroccoRegionName } from "@/modules/shared/lib/geo/morocco-regions";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

type Invitation = ProviderQuoteDashboard["invitations"][number];

const SENT = new Set(["SUBMITTED", "CLARIFICATION_REQUESTED", "SELECTED", "REJECTED"]);

/** The one thing to do on this request, in the order the work happens. */
function situation(invitation: Invitation | null, needsDecision: boolean, ar: boolean): { title: string; detail: string } {
  const quote = invitation?.quote?.status;
  if (needsDecision)
    return {
      title: ar ? "هل تريدون الرد على هذا الطلب؟" : "Voulez-vous répondre à cette demande ?",
      detail: ar ? "اقبلوا الدعوة لإعداد عرضكم. إذا رفضتم، اذكروا السبب." : "Acceptez l’invitation pour préparer votre devis. Si vous refusez, dites pourquoi.",
    };
  if (quote === "SELECTED") return { title: ar ? "اختار العميل عرضكم" : "Le client a retenu votre devis", detail: ar ? "تتواصل المتابعة في العقد ثم في المهمة." : "La suite se passe dans le contrat, puis dans la mission." };
  if (quote === "REJECTED") return { title: ar ? "لم يُختر عرضكم" : "Votre devis n’a pas été retenu", detail: ar ? "لا إجراء مطلوب منكم." : "Vous n’avez rien à faire." };
  if (quote === "CLARIFICATION_REQUESTED" || quote === "REVISION_REQUESTED")
    return { title: ar ? "يطلب العميل توضيحا" : "Le client demande une précision", detail: ar ? "عدلوا عرضكم ثم أعيدوا إرساله." : "Modifiez votre devis, puis renvoyez-le." };
  if (quote === "SUBMITTED") return { title: ar ? "أُرسل عرضكم" : "Votre devis est envoyé", detail: ar ? "ينتظر الآن قرار العميل." : "C’est au client de décider maintenant." };
  if (invitation?.status === "ACCEPTED")
    return quote
      ? { title: ar ? "عرضكم ما زال مسودة" : "Votre devis est en brouillon", detail: ar ? "أكملوه وأرسلوه قبل الأجل." : "Terminez-le et envoyez-le avant la date limite." }
      : { title: ar ? "قبلتم هذه الدعوة" : "Vous avez accepté cette demande", detail: ar ? "أعدوا عرضكم قبل الأجل." : "Préparez votre devis avant la date limite." };
  return { title: ar ? "لا إجراء مطلوب على هذا الطلب" : "Rien à faire sur cette demande", detail: invitation ? "" : ar ? "الطلب بدعوة فقط." : "Demande sur invitation." };
}

function Items({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="ws-topic">
      <h3>{title}</h3>
      <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
    </div>
  );
}

/** One client request: what to decide, what the client asks for, the shared documents, the calendar. */
export function ConsultationDetailWorkbench({ locale, query, consultationId, invitation = null, canManage = false, decisionIdentity }: {
  locale: Locale;
  query: string;
  consultationId: string;
  invitation?: Invitation | null;
  canManage?: boolean;
  decisionIdentity?: { decision: string; correlation: string } | undefined;
}): ReactNode {
  const ar = locale === "ar";
  const w = workbenchCopy(locale);
  const pack = invitation?.pack;
  const quote = invitation?.quote ?? null;
  const region = invitation?.regionCode && invitation.regionCode !== "—" ? moroccoRegionName(invitation.regionCode, locale) : null;
  const documents: readonly ConsultationPackDocument[] = pack?.documents ?? [];
  const needsDecision = Boolean(invitation && canManage && decisionIdentity && (invitation.status === "INVITED" || invitation.status === "VIEWED"));
  const messagesHref = `/${locale}/sous-traitant/messages${query}${invitation ? `${query.includes("?") ? "&" : "?"}rfq=${encodeURIComponent(invitation.rfqId)}` : ""}`;
  const quoteHref = `/${locale}/sous-traitant/devis/${quote?.id ?? invitation?.id ?? consultationId}`;
  const state = situation(invitation, needsDecision, ar);
  const decided = quote?.status === "SELECTED" || quote?.status === "REJECTED";
  const sent = SENT.has(quote?.status ?? "");
  const scope = pack?.scope ?? [];
  const nothingDetailed = scope.length === 0 && !pack?.deliverables.length && !pack?.constraints.length;
  const deadline = invitation ? formatDateTimeCasablanca(invitation.deadline, locale) : null;
  return (
    <main className="client-page client-stack provider-workbench provider-consult-detail">
      <p className="provider-breadcrumb"><Link href={`/${locale}/sous-traitant/consultations${query}`} className="client-text-link">{w.breadcrumbConsult}</Link></p>
      <WorkspaceFigures title={w.consultOverview} items={[
        { id: "deadline", label: ar ? "الرد قبل" : "Répondre avant le", value: deadline ? <bdi>{deadline}</bdi> : (ar ? "غير محدد" : "Non fixée"), tone: "coral", Icon: CalendarClock },
        { id: "status", label: ar ? "حالة الدعوة" : "État de votre invitation", value: invitation ? quoteStatusLabel(invitation.status, locale) : w.consultOnInvite, tone: "violet", Icon: Reply },
        { id: "region", label: ar ? "مكان الإنجاز" : "Lieu de la mission", value: region ?? w.consultLocationFallback, tone: "mint", Icon: MapPin },
      ]} />
      <section className="provider-workbench-layout" id="consult-overview">
        <div className="provider-workbench-main client-stack">
          <article className="client-card" id="invitation-decision" aria-labelledby="consult-decision-title">
            <WorkspaceHeading id="consult-decision-title" Icon={FileSignature} tone="coral" title={state.title} detail={state.detail || undefined} />
            {needsDecision && invitation && decisionIdentity ? <InvitationDecisionForm item={invitation} locale={locale} m={getProviderQuoteMessages(locale)} identity={decisionIdentity} /> : null}
            {quote && invitation?.currency && quote.totalMinor ? (
              <dl className="ws-lines">
                <div><dt>{ar ? "عرضكم" : "Votre devis"}</dt><dd>{quoteStatusLabel(quote.status, locale)}</dd></div>
                <div><dt>{ar ? "المجموع مع الضريبة" : "Total TTC"}</dt><dd><bdi dir="ltr">{formatMinor(quote.totalMinor, invitation.currency, locale)}</bdi></dd></div>
              </dl>
            ) : null}
            {invitation?.status === "ACCEPTED" ? (
              <Link href={`${quoteHref}${sent ? "/apercu" : ""}${query}`} className="client-cta">
                {sent ? (ar ? "عرض عرضي" : "Voir mon devis") : quote ? (ar ? "مواصلة عرضي" : "Continuer mon devis") : (ar ? "إعداد عرضي" : "Préparer mon devis")}
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
              </Link>
            ) : null}
            <p className="client-access-note">{w.consultNoCompetitor}</p>
          </article>
          {invitation?.adminConsultation ? (
            <article className="client-card">
              <h2>{invitation.adminConsultation.subject}</h2>
              <p className="whitespace-pre-wrap">{invitation.adminConsultation.context}</p>
              <p>{ar ? "تاريخ الرد المطلوب" : "Réponse attendue le"} <time dateTime={invitation.adminConsultation.responseDeadline}>{formatDateTimeCasablanca(invitation.adminConsultation.responseDeadline, locale)}</time></p>
            </article>
          ) : null}
          <article className="client-card" aria-labelledby="consult-need-title">
            <WorkspaceHeading id="consult-need-title" Icon={Target} title={ar ? "ما يطلبه العميل" : "Ce que demande le client"} detail={pack?.objective ?? undefined} />
            <Items title={ar ? "ما يشمله ردكم" : "Ce que votre réponse doit couvrir"} items={scope} />
            <Items title={w.consultDeliverablesTitle} items={pack?.deliverables ?? []} />
            <Items title={w.consultConstraintsTitle} items={pack?.constraints ?? []} />
            {nothingDetailed ? <p>{ar ? "لم يفصّل العميل المنجزات ولا القيود. اطرحوا سؤالكم قبل تسعير العمل." : "Le client n’a détaillé ni livrable ni contrainte. Posez votre question avant de chiffrer."}</p> : null}
          </article>
          <article className="client-card" id="consult-docs" aria-labelledby="consult-docs-title">
            <WorkspaceHeading id="consult-docs-title" Icon={FolderOpen} tone="mint" title={`${w.consultDocsTitle}${documents.length ? ` (${documents.length})` : ""}`} detail={documents.length ? undefined : w.consultDocsEmpty} />
            {documents.length ? (
              <ul className="client-feed provider-doc-list">
                {documents.map((doc) => {
                  const href = doc.id && invitation ? consultationDocumentHref(invitation.id, doc.id) : null;
                  return (
                    <li key={doc.id ?? doc.title}>
                      <span><strong>{doc.title}</strong><small>{[doc.type, doc.size].filter(Boolean).join(" · ")}</small></span>
                      {href ? <a href={href} className="client-ghost-link client-feed-download" download aria-label={`${w.download} — ${doc.title}`}><Download className="size-4" aria-hidden />{w.download}</a> : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </article>
        </div>
        <aside className="provider-workbench-rail client-stack">
          <article className="client-card" aria-labelledby="consult-steps-title">
            <WorkspaceHeading id="consult-steps-title" Icon={ClipboardCheck} title={ar ? "المراحل" : "Les étapes"} />
            <ol className="ws-timeline">
              <li data-state={sent ? "done" : invitation ? "current" : "todo"}><strong>{ar ? "عرضكم" : "Votre devis"}</strong><small>{deadline ? <>{ar ? "قبل" : "Avant le"} <bdi>{deadline}</bdi></> : w.consultOnInvite}</small></li>
              <li data-state={decided ? "done" : sent ? "current" : "todo"}><strong>{ar ? "دراسة العروض" : "Étude des devis"}</strong><small>{ar ? "يقارن العميل العروض المستلمة." : "Le client compare les devis reçus."}</small></li>
              <li data-state={decided ? "done" : "todo"}><strong>{w.consultDecision}</strong><small>{ar ? "يصلكم الجواب بإشعار." : "Vous êtes prévenu par une notification."}</small></li>
            </ol>
          </article>
          <article className="client-card" aria-labelledby="consult-ask-title">
            <WorkspaceHeading id="consult-ask-title" Icon={MessageSquare} tone="peach" title={w.consultAskTitle} detail={ar ? "يبقى التبادل مرتبطا بهذا الطلب. يظهر اسم العميل بعد اختياركم." : "L’échange reste lié à cette demande. Le nom du client s’affiche si votre devis est retenu."} />
            <Link href={messagesHref} className="client-ghost-link">{ar ? "الكتابة إلى العميل" : "Écrire au client"}</Link>
          </article>
        </aside>
      </section>
    </main>
  );
}
