import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { ArrowLeft,ArrowRight,CalendarClock,CheckCircle2,History,Hourglass,LifeBuoy,ListChecks,MessageSquare,Paperclip,Scale } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import { presentObligation } from "@/modules/admin/data/spaces/present-space-row";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { canActOnDispute } from "@/modules/shared/lib/disputes/model";
import type { DisputeDetail,DisputeSummary } from "@/modules/shared/lib/disputes/model";
import type { DisputeMessages } from "@/modules/client/screens/litiges/messages";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";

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
        {providerSpace ? (
          <>
            <WorkspaceEmpty
              Icon={Scale}
              title={messages.empty}
              detail={locale === "ar" ? "للإبلاغ بأنفسكم عن مشكلة، تواصلوا مع مساعدة ماتريسيا." : "Pour signaler vous-même un problème, contactez l’assistance Matricia."}
            >
              <Link href={helpHref} className="client-ghost-link">
                {locale === "ar" ? "التواصل مع المساعدة" : "Contacter l’assistance"}
              </Link>
            </WorkspaceEmpty>
            {canOpen ? (
              <Link href={newHref} className="client-cta">
                {messages.newCase}
              </Link>
            ) : null}
          </>
        ) : (
          <section className="client-card" aria-labelledby="dispute-process-title">
            <WorkspaceHeading
              id="dispute-process-title"
              Icon={CheckCircle2}
              tone="mint"
              title={locale === "ar" ? "لا يوجد نزاع جارٍ" : "Aucun litige en cours"}
              detail={
                locale === "ar"
                  ? "إذا لم تحترم مهمة أو تسليم ما تم الاتفاق عليه، افتحوا نزاعاً من الزر أعلاه. نتبع المسار التالي:"
                  : "Si une mission ou une livraison ne respecte pas ce qui était convenu, ouvrez un litige avec le bouton en haut de page. Voici comment il est traité :"
              }
            />
            <ol className="ws-steps">
              <li>{locale === "ar" ? "تصفون المشكل وتضيفون الأدلة (مستندات، رسائل، صور)." : "Vous décrivez le problème et joignez vos preuves (documents, échanges, photos)."}</li>
              <li>{locale === "ar" ? "يُبلَّغ المورد ويُمنح أجلاً للرد." : "Le prestataire est informé et dispose d’un délai pour répondre."}</li>
              <li>
                {locale === "ar"
                  ? "إن لم يتم التوصل إلى اتفاق، يتولى فريق الوساطة في ماتريسيا الملف ويقترح حلاً."
                  : "Sans accord, l’équipe de médiation Matricia reprend le dossier et propose une solution."}
              </li>
            </ol>
            <p>
              {locale === "ar" ? "لسؤال قبل فتح نزاع، " : "Une question avant d’ouvrir un litige ? "}
              <Link href={helpHref} className="client-text-link">
                {locale === "ar" ? "تواصلوا مع المساعدة" : "Contactez l’assistance"}
              </Link>
            </p>
          </section>
        )}
      </main>
    );
  }

  const ar = locale === "ar";
  if (!selected) {
    const open = cases.filter((item) => item.status !== "CLOSED"),
      waiting = open.filter((item) => item.status === "WARNING_LEVEL_1");
    return (
      <main className="client-page client-stack">
        <WorkspaceFigures
          title={c.myDisputes}
          items={[
            { id: "open", label: ar ? "نزاعات جارية" : "Litiges en cours", value: <bdi>{open.length}</bdi>, tone: open.length ? "coral" : "mint", Icon: Scale },
            { id: "reply", label: ar ? "في انتظار رد المقاول" : "En attente de réponse", value: <bdi>{waiting.length}</bdi>, tone: "peach", Icon: Hourglass },
            { id: "closed", label: ar ? "نزاعات منتهية" : "Litiges clos", value: <bdi>{cases.length - open.length}</bdi>, tone: "mint", Icon: CheckCircle2 },
          ]}
        />
        <section className="client-card" aria-labelledby="dispute-list-title">
          <WorkspaceHeading id="dispute-list-title" Icon={Scale} title={providerSpace ? (ar ? "نزاعات المهام" : "Litiges de mission") : c.myDisputes} detail={c.noAutoVerdict} />
          <ul className="client-feed">
            {cases.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{presentObligation(item.obligationKey, locale)}</strong>
                  <small>
                    {ar ? "أجل الرد" : "Réponse attendue avant le"} {formatDate(item.responseDueAt, locale)}
                  </small>
                </span>
                <span className="client-status-chip" data-tone={statusTone(item.status)}>
                  {messages.statuses[item.status]}
                </span>
                <Link href={`${base}/${item.id}${query}`} className="client-ghost-link">
                  {ar ? "فتح الملف" : "Ouvrir le dossier"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <DisputeHelp locale={locale} messagesHref={messagesHref} helpHref={helpHref} />
      </main>
    );
  }

  return (
    <main className="client-page client-stack">
      <p className="provider-breadcrumb">
        <Link href={listHref} className="client-text-link">
          <BackIcon className="size-4" aria-hidden /> {c.backDisputes}
        </Link>
      </p>
      <div className="client-stack" id="litige-detail">
        <LiveDisputeDetail
          viewer={viewer}
          locale={locale}
          selected={selected}
          messages={messages}
          actions={children}
          docsHref={`${docsBase}${query}`}
          messagesHref={messagesHref}
          evidenceApiBase={providerSpace ? "/api/provider/disputes/evidence" : "/api/client/disputes/evidence"}
        />
      </div>
      <DisputeHelp locale={locale} messagesHref={messagesHref} helpHref={helpHref} />
    </main>
  );
}

function DisputeHelp({ locale, messagesHref, helpHref }: { locale: Locale; messagesHref: string; helpHref: string }) {
  const ar = locale === "ar";
  return (
    <section className="client-card" aria-labelledby="dispute-help-title">
      <WorkspaceHeading
        id="dispute-help-title"
        Icon={LifeBuoy}
        tone="peach"
        title={ar ? "هل تحتاجون إلى مساعدة؟" : "Besoin d’aide ?"}
        detail={ar ? "غالبا ما تكفي رسالة إلى الطرف الآخر. وإلا فالفريق يرافقكم." : "Un message à l’autre partie suffit souvent. Sinon, notre équipe vous accompagne."}
      >
        <Link href={messagesHref} className="client-ghost-link">
          {ar ? "مراسلة الطرف الآخر" : "Écrire un message"}
        </Link>
        <Link href={helpHref} className="client-ghost-link">
          {ar ? "التواصل مع المساعدة" : "Contacter l’assistance"}
        </Link>
      </WorkspaceHeading>
    </section>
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
  evidenceApiBase,
  viewer,
}: {
  locale: Locale;
  selected: DisputeDetail;
  messages: DisputeMessages;
  actions?: ReactNode;
  docsHref: string;
  messagesHref: string;
  evidenceApiBase: string;
  viewer: "client" | "provider";
}) {
  const c = spaceCopy(locale);
  const ar = locale === "ar";
  const visible = selected.evidence.filter((item) => item.visibility !== "MEDIATOR_ONLY");
  const confidential = selected.evidence.filter((item) => item.visibility === "MEDIATOR_ONLY");
  const provider = viewer === "provider";
  const canAct = canActOnDispute(selected);
  const waiting =
    selected.status === "CLOSED"
      ? ar
        ? "النزاع منته: لا إجراء مطلوب."
        : "Le litige est clos : aucune action attendue."
      : ar
        ? "لا شيء مطلوب منكم الآن. نخبركم عند كل خطوة."
        : "Rien à faire de votre côté pour l’instant. Nous vous prévenons à chaque étape.";
  return (
    <>
      <WorkspaceFigures
        title={presentObligation(selected.obligationKey, locale)}
        items={[
          { id: "status", label: ar ? "الحالة" : "Où en est-on", value: messages.statuses[selected.status], tone: selected.status === "CLOSED" ? "mint" : "violet", Icon: Scale },
          { id: "due", label: ar ? "أجل الرد" : "Réponse attendue avant le", value: formatDate(selected.responseDueAt, locale), tone: "peach", Icon: CalendarClock },
          { id: "proofs", label: ar ? "أدلة مشتركة" : "Pièces partagées", value: <bdi>{visible.length}</bdi>, tone: "violet", Icon: Paperclip, href: "#evidence" },
        ]}
      />
      <section className="client-card" id="mediation" aria-labelledby="dispute-next-title">
        <WorkspaceHeading
          id="dispute-next-title"
          Icon={ListChecks}
          tone={canAct ? "coral" : "mint"}
          title={canAct ? (ar ? "ما يجب القيام به" : "À vous d’agir") : ar ? "الخطوة التالية" : "Prochaine étape"}
          {...(canAct ? {} : { detail: waiting })}
        />
        {canAct ? actions : null}
      </section>
      <section className="client-card" id="details" aria-labelledby="dispute-positions-title">
        <WorkspaceHeading id="dispute-positions-title" Icon={MessageSquare} title={presentObligation(selected.obligationKey, locale)} detail={ar ? "موقف كل طرف." : "La position de chaque partie."} />
        <div className="ws-cards">
          <article>
            <h3>{provider ? (ar ? "موقف العميل" : "Position du client") : c.clientPosition}</h3>
            <p className="whitespace-pre-wrap">{selected.description}</p>
          </article>
          <article>
            <h3>{provider ? (ar ? "ردكم" : "Votre réponse") : c.providerReply}</h3>
            <p className="whitespace-pre-wrap">{selected.response ? selected.response.statement : c.awaitingProvider}</p>
          </article>
        </div>
      </section>
      <section className="client-card" id="evidence" aria-labelledby="dispute-evidence-title">
        <WorkspaceHeading
          id="dispute-evidence-title"
          Icon={Paperclip}
          tone="peach"
          title={c.sharedDocs}
          {...(visible.length ? {} : { detail: ar ? "لم تتم مشاركة أي دليل بعد." : "Aucune pièce partagée pour le moment." })}
        >
          <Link href={docsHref} className="client-ghost-link">
            {ar ? "وثائقي" : "Mes documents"}
          </Link>
        </WorkspaceHeading>
        {visible.length ? (
          <ul className="client-feed">
            {visible.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>{evidenceTypeLabel(item.type, locale)}</strong>
                  <small dir="auto">{item.statement ?? item.url}</small>
                </span>
                {item.type === "DOCUMENT" || (item.type === "DELIVERY_PROOF" && !item.url) ? (
                  <a href={`${evidenceApiBase}/${item.id}`} className="client-ghost-link">
                    {ar ? "تنزيل الدليل" : "Télécharger la pièce"}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {confidential.length > 0 ? <p className="client-access-note">{c.confidentialProofsLead}</p> : null}
      </section>
      <section className="client-card" id="history" aria-labelledby="dispute-history-title">
        <WorkspaceHeading id="dispute-history-title" Icon={History} title={ar ? "مسار الملف" : "Déroulé du dossier"} />
        <ol className="ws-timeline">
          {selected.events.map((event) => (
            <li key={event.id} data-state="done">
              <strong>{disputeEventLabel(event.type, locale)}</strong>
              <small>{formatDate(event.createdAt, locale)}</small>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
