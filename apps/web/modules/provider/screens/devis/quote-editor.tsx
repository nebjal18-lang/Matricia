import Link from "@/modules/shared/ui/intent-link";
import type { ReactNode } from "react";
import { CalendarClock,CalendarDays,Coins,Eye,History,PencilLine,Reply } from "lucide-react";
import { formatMinor } from "@/modules/provider/data/billing/model";
import type { ProviderQuoteDashboard } from "@/modules/provider/data/quotes/model";
import type { ProviderQuoteRevision } from "@/modules/provider/data/quotes/repository";
import { compareQuoteRevisions } from "@/modules/provider/data/quotes/revision-diff";
import { workbenchCopy } from "@/modules/provider/data/spaces/workbench-copy";
import { quoteStatusLabel } from "@/modules/provider/screens/devis/status-labels";
import { formatDateCasablanca,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading,type WorkspaceFigure } from "@/modules/shared/ui/workspace-figures";

type Invitation = ProviderQuoteDashboard["invitations"][number];

function fieldLabel(field: string, ar: boolean) {
  if (field.startsWith("line:")) return `${ar ? "السطر" : "Ligne"} ${field.slice(5)}`;
  const labels: Record<string, [string, string]> = {
    options: ["Options", "خيارات"], optionPriceBasis: ["Base fiscale des options", "القاعدة الضريبية للخيارات"],
    paymentTerms: ["Modalités de paiement", "شروط الدفع"], maintenanceTerms: ["Maintenance", "الصيانة"],
    attachments: ["Pièces jointes", "المرفقات"], currency: ["Devise", "العملة"], solution: ["Solution", "الحل"],
    deliverables: ["Livrables", "المخرجات"], inclusions: ["Inclusions", "المشمول"], exclusions: ["Exclusions", "الاستثناءات"],
    prerequisites: ["Prérequis", "المتطلبات"], warranty: ["Garantie", "الضمان"], correctionTerms: ["Corrections", "التصحيحات"],
    proposedStartDate: ["Début prévu", "البداية المتوقعة"], durationDays: ["Durée (jours)", "المدة بالأيام"], validUntil: ["Validité", "الصلاحية"],
  };
  return labels[field]?.[ar ? 1 : 0] ?? field;
}

/** What changed from one saved version to the next, in the words of the form. */
function VersionHistory({ locale, history }: { locale: Locale; history: readonly ProviderQuoteRevision[] }) {
  const ar = locale === "ar";
  return (
    <ol className="ws-timeline">
      {history.map((item, index) => {
        const previous = history[index + 1];
        const changes = item.snapshot && previous?.snapshot ? compareQuoteRevisions(previous.snapshot, item.snapshot, locale) : null;
        return (
          <li key={item.id} data-state={index === 0 ? "current" : "done"}>
            <strong>{ar ? "النسخة" : "Version"} <bdi dir="ltr">{item.version}</bdi> — {item.changeReason}</strong>
            <small><time dateTime={item.createdAt}>{formatDateTimeCasablanca(item.createdAt, locale)}</time></small>
            {previous ? (
              <details className="ws-more">
                <summary>{ar ? "ما الذي تغير" : "Ce qui a changé"}</summary>
                {changes === null ? <p role="status">{ar ? "تعذر تحميل بيانات المقارنة." : "Comparaison indisponible."}</p>
                  : changes.length === 0 ? <p>{ar ? "لا اختلاف في المحتوى التجاري." : "Aucun changement de contenu."}</p>
                  : (
                    <dl className="ws-lines">
                      {changes.map((change) => <div key={change.field}><dt>{fieldLabel(change.field, ar)}</dt><dd><del className="whitespace-pre-wrap">{change.before || "—"}</del> <ins className="whitespace-pre-wrap">{change.after || "—"}</ins></dd></div>)}
                    </dl>
                  )}
              </details>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** One quote being written or revised: where it stands, the form, the totals the server computed, its versions. */
export function QuoteEditorWorkbench({ locale, query, invitation, quotePanel, history, showHistory = false }: {
  locale: Locale;
  query: string;
  invitation: Invitation;
  quotePanel: ReactNode;
  history: readonly ProviderQuoteRevision[] | null;
  showHistory?: boolean;
}) {
  const ar = locale === "ar";
  const w = workbenchCopy(locale);
  const quote = invitation.quote;
  const currency = invitation.currency;
  const money = (value: string | null | undefined) => value ? <bdi dir="ltr">{formatMinor(value, currency, locale)}</bdi> : null;
  const total = money(quote?.totalMinor);
  const previewHref = quote?.currentVersionId ? `/${locale}/sous-traitant/devis/${quote.id}/apercu${query}` : null;
  const figures: WorkspaceFigure[] = [
    { id: "total", label: ar ? "المجموع مع الضريبة" : "Total TTC", value: total ?? (ar ? "بعد أول حفظ" : "Après le premier enregistrement"), tone: "violet", Icon: Coins },
    { id: "status", label: ar ? "حالة العرض" : "État du devis", value: quote ? quoteStatusLabel(quote.status, locale) : (ar ? "غير مبدوء" : "Pas encore commencé"), ...(quote?.versionNumber ? { note: ar ? `النسخة ${quote.versionNumber}` : `Version ${quote.versionNumber}` } : {}), tone: "mint", Icon: PencilLine },
    { id: "deadline", label: ar ? "الرد قبل" : "Répondre avant le", value: <bdi>{formatDateTimeCasablanca(invitation.deadline, locale)}</bdi>, tone: "coral", Icon: CalendarClock },
    ...(quote?.validUntil ? [{ id: "validity", label: ar ? "العرض صالح إلى غاية" : "Offre valable jusqu’au", value: <bdi>{formatDateCasablanca(quote.validUntil, locale)}</bdi>, tone: "peach" as const, Icon: CalendarDays }] : []),
  ];
  return (
    <main className="client-page client-stack provider-workbench provider-quote-editor">
      <p className="provider-breadcrumb"><Link href={`/${locale}/sous-traitant/devis${query}`} className="client-text-link">{w.quoteBackToList}</Link></p>
      <WorkspaceFigures title={w.quoteRecap} items={figures} />
      <section className="provider-workbench-layout">
        <div className="provider-workbench-main client-stack">
          <article className="client-card" id="quote-panel" aria-labelledby="quote-panel-title">
            <WorkspaceHeading id="quote-panel-title" Icon={PencilLine} title={quote ? (ar ? "تعديل العرض" : "Modifier le devis") : (ar ? "إعداد العرض" : "Préparer le devis")} detail={ar ? "أربع خطوات: العرض، الشروط، الأسعار، المرفقات." : "Quatre étapes : l’offre, les conditions, les prix, les pièces."} />
            {quotePanel}
          </article>
          {history === null ? <p role="alert" className="client-card">{ar ? "تعذر تحميل سجل النسخ." : "Impossible de charger l’historique des versions."}</p>
            : history.length > 1 || (showHistory && history.length > 0) ? (
              <WorkspaceDisclosure id="quote-versions" Icon={History} tone="peach" open={showHistory} title={`${w.quoteVersionHistory} (${history.length})`} detail={ar ? "كل نسخة محفوظة كما أُرسلت." : "Chaque version reste telle qu’elle a été enregistrée."}>
                <VersionHistory locale={locale} history={history} />
              </WorkspaceDisclosure>
            ) : null}
        </div>
        <aside className="provider-workbench-rail client-stack">
          <article className="client-card" aria-labelledby="quote-recap-title">
            <WorkspaceHeading id="quote-recap-title" Icon={Coins} tone="mint" title={w.quoteRecap} />
            {total ? (
              <dl className="ws-lines">
                <div><dt>{ar ? "دون الضريبة" : "Total HT"}</dt><dd>{money(quote?.subtotalMinor) ?? "—"}</dd></div>
                <div><dt>{w.quoteTax}</dt><dd>{money(quote?.taxMinor) ?? "—"}</dd></div>
                <div><dt>{ar ? "المجموع مع الضريبة" : "Total TTC"}</dt><dd>{total}</dd></div>
              </dl>
            ) : <p>{ar ? "احفظوا العرض: يحسب ماتريسيا المجموع والضريبة." : "Enregistrez le devis : Matricia calcule le total et la TVA."}</p>}
            {previewHref ? <Link href={previewHref} className="client-cta"><Eye className="size-4" aria-hidden />{ar ? "مراجعة العرض وإرساله" : "Relire et envoyer"}</Link> : null}
          </article>
          <article className="client-card" aria-labelledby="quote-request-title">
            <WorkspaceHeading id="quote-request-title" Icon={Reply} tone="coral" title={ar ? "طلب العميل" : "La demande du client"} detail={ar ? "يظهر اسم العميل إذا اختار عرضكم." : "Le nom du client s’affiche si votre devis est retenu."} />
            <Link href={`/${locale}/sous-traitant/consultations/${invitation.id}${query}`} className="client-ghost-link">{ar ? "إعادة قراءة الطلب" : "Relire la demande"}</Link>
            <p className="client-access-note">{ar ? "لا يظهر أي مبلغ من مقدمي الخدمة الآخرين." : "Aucun montant d’un autre sous-traitant n’est visible."}</p>
          </article>
        </aside>
      </section>
    </main>
  );
}
