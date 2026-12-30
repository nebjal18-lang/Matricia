import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Info, LifeBuoy, MessageSquare } from "lucide-react";
import type { ReactNode } from "react";
import { presentObligation } from "@/modules/admin/data/spaces/present-space-row";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { DisputeDetail, DisputeSummary } from "@/modules/shared/lib/disputes/model";
import type { DisputeMessages } from "@/modules/client/screens/litiges/messages";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

function formatDate(value: string | null, locale: Locale) {
  return value ? casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "medium" }).format(new Date(value)) : "—";
}

function statusTone(status: DisputeSummary["status"]): "violet" | "mint" | "sky" | "peach" {
  if (status === "MEDIATION_REVIEW") return "violet";
  if (status === "PROVIDER_RESPONDED" || status === "WARNING_LEVEL_1") return "mint";
  if (status === "APPEALED") return "peach";
  return "sky";
}

export function DisputesBoard({
  locale,
  query,
  cases,
  selected,
  messages,
  canOpen,
  hrefPrefix,
  viewer = "client",
  children,
}: {
  locale: Locale;
  query: string;
  organizationName?: string | null;
  cases: DisputeSummary[];
  selected: DisputeDetail | null;
  messages: DisputeMessages;
  canOpen: boolean;
  viewer?: "client" | "provider";
  hrefPrefix?: string;
  children?: ReactNode;
}) {
  const c = spaceCopy(locale);
  const base = hrefPrefix ?? `/${locale}/client/litiges`;
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;
  const providerSpace = base.includes("/sous-traitant/");
  const listHref = `${base}${query}`;
  const helpHref = `/${locale}/contact${query}`;
  const messagesHref = providerSpace ? `/${locale}/sous-traitant/messages${query}` : `/${locale}/messagerie${query}`;
  const docsBase = providerSpace ? `/${locale}/sous-traitant/documents` : `/${locale}/client/documents`;
  const newHref = `${base}/nouveau${query}`;

  // Never invent litiges: empty DB stays empty (prior demo overlay showed unrelated cases).
  if (cases.length === 0) {
    return (
      <main className="client-page">
        {providerSpace ? <><section className="client-card"><p>{messages.empty}</p><p>{locale === "ar" ? "للإبلاغ بأنفسكم عن مشكلة، تواصلوا مع مساعدة ماتريسيا." : "Pour signaler vous-même un problème, contactez l’assistance Matricia."}</p><Link href={helpHref} className="client-text-link">{locale === "ar" ? "التواصل مع المساعدة" : "Contacter l’assistance"}</Link></section>{canOpen ? <Link href={newHref} className="client-cta">{messages.newCase}</Link> : null}</> : <section className="client-card" aria-labelledby="dispute-process-title">
          <h2 id="dispute-process-title">{locale === "ar" ? "لا يوجد نزاع جارٍ" : "Aucun litige en cours"}</h2>
          <p>{locale === "ar"
            ? "إذا لم تحترم مهمة أو تسليم ما تم الاتفاق عليه، افتحوا نزاعاً من الزر أعلاه. نتبع المسار التالي:"
            : "Si une mission ou une livraison ne respecte pas ce qui était convenu, ouvrez un litige avec le bouton en haut de page. Voici comment il est traité :"}</p>
          <ol className="client-steps-list">
            <li>{locale === "ar" ? "تصفون المشكل وتضيفون الأدلة (مستندات، رسائل، صور)." : "Vous décrivez le problème et joignez vos preuves (documents, échanges, photos)."}</li>
            <li>{locale === "ar" ? "يُبلَّغ المورد ويُمنح أجلاً للرد." : "Le prestataire est informé et dispose d’un délai pour répondre."}</li>
            <li>{locale === "ar" ? "إن لم يتم التوصل إلى اتفاق، يتولى فريق الوساطة في ماتريسيا الملف ويقترح حلاً." : "Sans accord, l’équipe de médiation Matricia reprend le dossier et propose une solution."}</li>
          </ol>
          <p>{locale === "ar" ? "لسؤال قبل فتح نزاع، " : "Une question avant d’ouvrir un litige ? "}<Link href={helpHref} className="client-text-link">{locale === "ar" ? "تواصلوا مع المساعدة" : "Contactez l’assistance"}</Link></p>
        </section>}
      </main>
    );
  }

  return (
    <main className="client-page">
      <section className="client-dispute-layout">
        <article className="client-card">
          <header className="client-priority-head">
            <h2>{providerSpace ? (locale === "ar" ? "نزاعات المهام" : "Litiges de mission") : c.myDisputes}</h2>
            <span className="client-status-chip" data-tone="sky">{c.allStatuses}</span>
          </header>
          <ul className="client-dispute-list">
            {cases.map((item) => (
              <li key={item.id}>
                <Link href={`${base}/${item.id}${query}`} aria-current={selected?.id === item.id ? "true" : undefined}>
                  <span>
                    <strong>{presentObligation(item.obligationKey, locale)}</strong>
                    <small>{messages.mission} · {formatDate(item.responseDueAt, locale)}</small>
                  </span>
                  <em>
                    <span className="client-status-chip" data-tone={statusTone(item.status)}>{messages.statuses[item.status]}</span>
                    <small>{formatDate(item.responseDueAt, locale)}</small>
                  </em>
                </Link>
              </li>
            ))}
          </ul>
        </article>
        <div className="client-stack" id="litige-detail">
          {selected ? (
            <LiveDisputeDetail viewer={viewer} locale={locale} query={query} selected={selected} messages={messages} actions={children} docsHref={`${docsBase}${query}`} messagesHref={messagesHref} evidenceApiBase={providerSpace ? "/api/provider/disputes/evidence" : "/api/client/disputes/evidence"} />
          ) : (
            <article className="client-card">
              <p>{messages.selectCase}</p>
            </article>
          )}
        </div>
      </section>
      <div className="client-dispute-foot">
        <Link href={listHref} className="client-text-link"><BackIcon className="size-4" aria-hidden />{c.backDisputes}</Link>
        <p><Info className="size-4" aria-hidden />{c.noAutoVerdict}</p>
      </div>
      <div className="client-offer-actions">
        <Link href={helpHref} className="client-soft-link"><LifeBuoy className="size-4" aria-hidden />{c.needHelp}</Link>
        <Link href={messagesHref} className="client-cta"><MessageSquare className="size-4" aria-hidden />{c.contactAssist}</Link>
        {canOpen ? <Link href={newHref} className="client-ghost-link">{messages.newCase}</Link> : null}
      </div>
    </main>
  );
}

function disputeEventLabel(type: string, locale: Locale): string {
  const known: Record<string, [string, string]> = {
    OPENED: ["Litige ouvert", "فُتح النزاع"],
    DISPUTE_OPENED: ["Litige ouvert", "فُتح النزاع"],
    PROVIDER_RESPONDED: ["Réponse du prestataire reçue", "ورد جواب المورد"],
    PROVIDER_RESPONSE: ["Réponse du prestataire reçue", "ورد جواب المورد"],
    MEDIATION_STARTED: ["Médiation commencée", "بدأت الوساطة"],
    MEDIATION_REVIEW: ["Examen par la médiation", "دراسة الوساطة للملف"],
    FRANCHISE_INSTRUCTION: ["Instruction par la franchise", "دراسة الامتياز للملف"],
    HUMAN_DECISION: ["Décision rendue par la médiation", "صدر قرار الوساطة"],
    DECIDED: ["Décision rendue par la médiation", "صدر قرار الوساطة"],
    APPEAL_SUBMITTED: ["Appel déposé", "قُدّم الاستئناف"],
    APPEALED: ["Appel déposé", "قُدّم الاستئناف"],
    CLOSED: ["Litige clos", "أُغلق النزاع"],
  };
  const hit = known[type];
  if (hit) return locale === "ar" ? hit[1] : hit[0];
  return localizeStatus(type, locale);
}

function evidenceTypeLabel(type: string, locale: Locale): string {
  const known: Record<string, [string, string]> = {
    DOCUMENT: ["Document", "وثيقة"],
    DELIVERY_PROOF: ["Preuve de livraison", "إثبات التسليم"],
    STATEMENT: ["Déclaration", "تصريح"],
    MESSAGE: ["Message", "رسالة"],
    SCREENSHOT: ["Capture d’écran", "لقطة شاشة"],
  };
  const hit = known[type];
  if (hit) return locale === "ar" ? hit[1] : hit[0];
  return localizeStatus(type, locale);
}

function LiveDisputeDetail({
  locale,
  selected,
  messages,
  actions,
  docsHref,
  messagesHref,
  evidenceApiBase,
  viewer,
}: {
  locale: Locale;
  query: string;
  selected: DisputeDetail;
  messages: DisputeMessages;
  actions?: ReactNode;
  docsHref: string;
  messagesHref: string;
  evidenceApiBase: string;
  viewer: "client" | "provider";
}) {
  const c = spaceCopy(locale);
  const visible = selected.evidence.filter((item) => item.visibility !== "MEDIATOR_ONLY");
  const confidential = selected.evidence.filter((item) => item.visibility === "MEDIATOR_ONLY");
  const title = presentObligation(selected.obligationKey, locale);
  return (
    <>
      <article className="client-card">
        <header className="client-priority-head">
          <div>
            <h2>{title}</h2>
            <p>{messages.mission} · {formatDate(selected.responseDueAt, locale)}</p>
          </div>
          <span className="client-status-chip" data-tone={statusTone(selected.status)}>{messages.statuses[selected.status]}</span>
        </header>
        <nav className="client-tabs" aria-label={c.myDisputes}>
          <HashAwareLink href="#details" aria-current="page">{c.tabDetails}</HashAwareLink>
          <Link href={messagesHref}>{c.tabExchanges}</Link>
          <Link href={docsHref}>{c.tabDocs}</Link>
          <HashAwareLink href="#mediation">{c.tabMediation}</HashAwareLink>
          <HashAwareLink href="#history">{c.tabHistory}</HashAwareLink>
        </nav>
        <section id="details">
          <h3>{c.contextReminder}</h3>
          <p className="whitespace-pre-wrap">{selected.description}</p>
        </section>
        <section className="client-dispute-split">
          <article>
            <h3>{viewer === "provider" ? (locale === "ar" ? "موقف العميل" : "Position du client") : c.clientPosition}</h3>
            <p>{locale === "ar" ? "الطلب المسجل أعلاه يمثل موقف العميل." : "La réclamation ci-dessus constitue la position du client."}</p>
          </article>
          <article>
            <h3>{viewer === "provider" ? (locale === "ar" ? "ردكم" : "Votre réponse") : c.providerReply}</h3>
            <p>{selected.response ? selected.response.statement : c.awaitingProvider}</p>
          </article>
        </section>
        <section>
          <header className="client-priority-head">
            <h3>{c.sharedDocs}</h3>
            <Link href={docsHref} className="client-text-link">{c.seeAllDocs} ({visible.length})</Link>
          </header>
          {visible.length === 0 ? <p>{messages.none}</p> : (
            <ul className="client-feed">
              {visible.map((item) => (
                <li key={item.id}>
                  <span>{evidenceTypeLabel(item.type, locale)}</span>
                  <small dir="auto">{item.statement ?? item.url}</small>
                  {(item.type === "DOCUMENT" || (item.type === "DELIVERY_PROOF" && !item.url)) ? (
                    <a href={`${evidenceApiBase}/${item.id}`} className="client-text-link">{locale === "ar" ? "تنزيل الدليل" : "Télécharger la pièce"}</a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {confidential.length > 0 ? <p className="client-access-note">{c.confidentialProofsLead}</p> : null}
        </section>
      </article>
      <article className="client-card" id="mediation">
        <header><h2>{c.mediationFollow}</h2></header>
        <div className="client-next-action">
          <h3>{c.nextPossible}</h3>
          {actions ?? <p>{messages.noAction}</p>}
        </div>
      </article>
      <article className="client-card" id="history">
        <header><h2>{c.tabHistory}</h2></header>
        <ol className="client-mediation">
          {selected.events.map((event) => (
            <li key={event.id} data-state="done">
              <strong>{disputeEventLabel(event.type, locale)}</strong>
              <small>{formatDate(event.createdAt, locale)}</small>
            </li>
          ))}
        </ol>
      </article>
    </>
  );
}
