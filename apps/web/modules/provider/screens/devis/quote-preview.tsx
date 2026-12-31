import Link from "@/modules/shared/ui/intent-link";
import type { ReactNode } from "react";
import { CalendarDays,CheckCircle2,CircleAlert,ClipboardCheck,Coins,Download,FileText,PencilLine,Send } from "lucide-react";
import { formatMinorExact } from "@/modules/client/data/rfq/model";
import type { ProviderQuoteDashboard } from "@/modules/provider/data/quotes/model";
import { quoteUnitLabel } from "@/modules/provider/data/quotes/units";
import { workbenchCopy } from "@/modules/provider/data/spaces/workbench-copy";
import { getProviderQuoteMessages } from "@/modules/provider/screens/devis/messages";
import type { QuotePrefill } from "@/modules/provider/screens/devis/prefill";
import { quoteStatusLabel } from "@/modules/provider/screens/devis/status-labels";
import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

const toSend = new Set(["DRAFT", "REVISED"]);
const editable = new Set(["DRAFT", "REVISED", "REVISION_REQUESTED", "SUBMITTED"]);

const points = (value: string) => value.split(/\r?\n/u).map((item) => item.trim()).filter(Boolean);

function Topic({ title, text }: { title: string; text: string | undefined }) {
  const items = points(text ?? "");
  if (items.length === 0) return null;
  return <div className="ws-topic"><h3>{title}</h3>{items.length === 1 ? <p dir="auto">{items[0]}</p> : <ul>{items.map((item) => <li key={item} dir="auto">{item}</li>)}</ul>}</div>;
}

/** The saved quote as the client reads it and, while it is not sent, what to check before sending it. */
export function QuotePreviewWorkbench({ locale, query, quoteId, invitation, prefill, organizationName, submitPanel }: {
  locale: Locale;
  query: string;
  quoteId: string;
  invitation: ProviderQuoteDashboard["invitations"][number] | null;
  prefill?: QuotePrefill | undefined;
  organizationName: string;
  submitPanel?: ReactNode;
}) {
  const ar = locale === "ar";
  const w = workbenchCopy(locale);
  const m = getProviderQuoteMessages(locale);
  const quote = invitation?.quote ?? null;
  const currency = invitation?.currency ?? quote?.currency ?? null;
  const editHref = `/${locale}/sous-traitant/devis/${quote?.id ?? quoteId}${query}`;
  const back = <p className="provider-breadcrumb"><Link href={`/${locale}/sous-traitant/devis${query}`} className="client-text-link">{w.quoteBackToList}</Link></p>;
  if (!prefill || !quote || !currency || !invitation) {
    return (
      <main className="client-page client-stack provider-workbench provider-quote-preview">
        {back}
        <WorkspaceEmpty Icon={FileText} title={w.quotePreviewEmpty}><Link href={editHref} className="client-cta">{w.quoteBackToEdit}</Link></WorkspaceEmpty>
      </main>
    );
  }
  const money = (value: string | null | undefined) => value ? <bdi dir="ltr">{formatMinorExact(value, currency, locale)}</bdi> : "—";
  const draft = toSend.has(quote.status);
  const lineCount = prefill.lines.length;
  const draftParams = new URLSearchParams(query.replace(/^\?/u, ""));
  draftParams.set("locale", locale);
  const validUntil = prefill.validUntil ? formatCivilDay(prefill.validUntil.slice(0, 10), locale) : null;
  const starts = prefill.proposedStartDate ? formatCivilDay(prefill.proposedStartDate, locale) : null;
  const checks = [
    { ok: lineCount > 0 && Boolean(quote.totalMinor), label: ar ? "البنود والأسعار" : "Lignes et prix", detail: lineCount > 0 ? (ar ? `${lineCount} بند` : `${lineCount} ligne${lineCount > 1 ? "s" : ""}`) : (ar ? "لا يوجد أي سطر سعر" : "Aucune ligne de prix") },
    { ok: Boolean(starts && prefill.durationDays), label: ar ? "تاريخ البدء والمدة" : "Date de début et durée", detail: starts ? `${starts} · ${prefill.durationDays} ${ar ? "يوم" : "jours"}` : (ar ? "ناقص" : "À remplir") },
    { ok: Boolean(prefill.paymentTerms?.trim()), label: ar ? "شروط الدفع" : "Modalités de paiement", detail: prefill.paymentTerms?.trim() ? (ar ? "مملوءة" : "Remplies") : (ar ? "ناقصة" : "À remplir") },
    { ok: Boolean(prefill.warranty.trim() && prefill.correctionTerms.trim()), label: ar ? "الضمان والتصحيحات" : "Garantie et corrections", detail: prefill.warranty.trim() || (ar ? "ناقص" : "À remplir") },
    { ok: Boolean(validUntil), label: ar ? "صلاحية العرض" : "Validité de l’offre", detail: validUntil ?? (ar ? "ناقصة" : "À remplir") },
  ];
  const missing = checks.filter((check) => !check.ok).length;
  return (
    <main className="client-page client-stack provider-workbench provider-quote-preview">
      {back}
      <WorkspaceFigures title={w.quotePreviewTitle} items={[
        { id: "total", label: ar ? "المجموع مع الضريبة" : "Total TTC", value: money(quote.totalMinor), tone: "violet", Icon: Coins },
        { id: "status", label: ar ? "حالة العرض" : "État du devis", value: quoteStatusLabel(quote.status, locale), ...(quote.versionNumber ? { note: ar ? `النسخة ${quote.versionNumber}` : `Version ${quote.versionNumber}` } : {}), tone: "mint", Icon: PencilLine },
        { id: "validity", label: ar ? "صالح إلى غاية" : "Valable jusqu’au", value: validUntil ? <bdi>{validUntil}</bdi> : "—", tone: "peach", Icon: CalendarDays },
      ]} />
      <section className="provider-workbench-layout">
        <article className="client-card provider-workbench-main provider-doc-paper" aria-labelledby="quote-document-title">
          <WorkspaceHeading id="quote-document-title" Icon={FileText} title={ar ? "ما يقرؤه العميل" : "Ce que lira le client"} detail={draft ? (ar ? "مسودة: لا يراها العميل بعد." : "Brouillon : le client ne le voit pas encore.") : undefined} />
          <dl className="admin-facts">
            <div><dt>{ar ? "من" : "De"}</dt><dd>{organizationDisplayLabel(organizationName, locale)}</dd></div>
            <div><dt>{ar ? "إلى" : "À"}</dt><dd>{ar ? "العميل — يظهر اسمه إذا اختار عرضكم" : "Client — nom affiché si votre devis est retenu"}</dd></div>
            <div><dt>{ar ? "البداية" : "Début proposé"}</dt><dd>{starts ?? "—"}</dd></div>
            <div><dt>{ar ? "المدة" : "Durée"}</dt><dd>{prefill.durationDays ? `${prefill.durationDays} ${ar ? "يوم" : "jours"}` : "—"}</dd></div>
          </dl>
          <Topic title={m.solution} text={prefill.solution} />
          <Topic title={ar ? "المخرجات" : "Livrables"} text={prefill.deliverables} />
          {lineCount === 0 ? <p role="status" className="client-access-note">{ar ? "لا يوجد أي سطر سعر مسجل في هذه النسخة." : "Aucune ligne de prix enregistrée pour cette version."}</p> : (
            <div className="client-table-wrap" role="region" aria-label={m.priceLines} tabIndex={0}>
              <table className="client-space-table">
                <thead><tr><th scope="col">{ar ? "الخدمة" : "Prestation"}</th><th scope="col">{m.quantity}</th><th scope="col">{ar ? "السعر دون الضريبة" : "Prix unitaire HT"}</th></tr></thead>
                <tbody>{prefill.lines.map((line, index) => <tr key={`${line.label}-${index}`}><td dir="auto">{line.label}</td><td><bdi>{line.quantity} {quoteUnitLabel(line.unitCode, locale)}</bdi></td><td><bdi dir="ltr">{line.unitPrice} {currency}</bdi></td></tr>)}</tbody>
              </table>
            </div>
          )}
          <dl className="ws-lines provider-doc-totals">
            <div><dt>{ar ? "دون الضريبة" : "Total HT"}</dt><dd>{money(quote.subtotalMinor)}</dd></div>
            <div><dt>{m.taxAmount}</dt><dd>{money(quote.taxMinor)}</dd></div>
            <div><dt>{ar ? "المجموع مع الضريبة" : "Total TTC"}</dt><dd>{money(quote.totalMinor)}</dd></div>
          </dl>
          {prefill.options?.length ? (
            <div className="ws-topic">
              <h3>{ar ? "خيارات غير مشمولة في المجموع" : "Options non comprises dans le total"}</h3>
              <ul>{prefill.options.map((option, index) => <li key={`${option.label}-${index}`}><span dir="auto">{option.label}</span> — <bdi dir="ltr">{option.price} {currency}</bdi> {prefill.optionPriceBasis === "EXCLUDING_TAX" ? (ar ? "دون الضريبة" : "HT") : (ar ? "المعالجة الضريبية بحاجة للتوضيح" : "HT ou TTC à préciser")}</li>)}</ul>
            </div>
          ) : null}
          <Topic title={w.quoteInclusions} text={prefill.inclusions} />
          <Topic title={w.quoteExclusions} text={prefill.exclusions} />
          <Topic title={ar ? "المتطلبات" : "Prérequis"} text={prefill.prerequisites} />
          <Topic title={w.quoteWarranty} text={prefill.warranty} />
          <Topic title={ar ? "التصحيحات" : "Corrections"} text={prefill.correctionTerms} />
          <Topic title={ar ? "شروط الدفع" : "Modalités de paiement"} text={prefill.paymentTerms} />
          <Topic title={ar ? "الصيانة والمتابعة" : "Maintenance et suivi"} text={prefill.maintenanceTerms} />
          {prefill.attachments?.length ? (
            <div className="ws-topic">
              <h3>{w.quoteCheckAttachments}</h3>
              <ul>{prefill.attachments.map((attachment) => <li key={attachment.id}><a className="client-text-link" href={`/api/quotes/attachments/${attachment.id}`}><span dir="auto">{attachment.title}</span></a></li>)}</ul>
            </div>
          ) : null}
        </article>
        <aside className="provider-workbench-rail client-stack">
          {draft ? (
            <article className="client-card" aria-labelledby="quote-checks-title">
              <WorkspaceHeading id="quote-checks-title" Icon={ClipboardCheck} tone={missing ? "coral" : "mint"} title={missing ? (ar ? "نقاط يجب إكمالها" : "À compléter avant l’envoi") : (ar ? "كل شيء مملوء" : "Tout est rempli")} />
              <ul className="ws-checks">
                {checks.map((check) => (
                  <li key={check.label} data-ok={check.ok}>
                    {check.ok ? <CheckCircle2 className="size-5" aria-hidden /> : <CircleAlert className="size-5" aria-hidden />}
                    <span><strong>{check.label}</strong><small dir="auto">{check.detail}</small></span>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}
          <article className="client-card" aria-labelledby="quote-send-title">
            <WorkspaceHeading id="quote-send-title" Icon={Send} tone="violet" title={draft ? (ar ? "إرسال العرض" : "Envoyer au client") : quoteStatusLabel(quote.status, locale)} detail={draft ? (ar ? "بعد الإرسال يستطيع العميل مقارنته واختياره." : "Une fois envoyé, le client peut le comparer et le choisir.") : quote.status === "SUBMITTED" ? (ar ? "ينتظر الآن قرار العميل." : "C’est au client de décider maintenant.") : undefined} />
            {submitPanel}
            {editable.has(quote.status) ? <Link href={editHref} className="client-ghost-link"><PencilLine className="size-4" aria-hidden />{w.quoteBackToEdit}</Link> : null}
            {draft && lineCount > 0 ? <a href={`/api/provider/quotes/${quote.id}/draft?${draftParams.toString()}`} className="client-ghost-link" download><Download className="size-4" aria-hidden />{ar ? "تنزيل المسودة (PDF)" : "Télécharger le brouillon (PDF)"}</a> : null}
          </article>
        </aside>
      </section>
    </main>
  );
}
