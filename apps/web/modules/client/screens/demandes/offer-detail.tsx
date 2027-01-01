import Link from "@/modules/shared/ui/intent-link";
import { CalendarClock,CalendarDays,CheckCircle2,CircleAlert,FileText,Hourglass,ListChecks,MessageSquare,Paperclip,ReceiptText,Shield,Wallet } from "lucide-react";
import type { ReactNode } from "react";
import { formatMinorExact } from "@/modules/client/data/rfq/model";
import { offerDetailMessages,unitLabel } from "@/modules/client/data/rfq/quote-detail-copy";
import type { ClientOfferDetail } from "@/modules/client/data/rfq/quote-detail-model";
import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

function CheckList({ title, items, empty }: { title: string; items: readonly string[]; empty: string }) {
  const known = items.filter((item) => item.trim() && !/^(?:Non précisé|Non renseigné|غير محدد)/u.test(item.trim()));
  return (
    <div className="client-stack">
      <h3>{title}</h3>
      {known.length === 0 ? (
        <p className="client-access-note">{empty}</p>
      ) : (
        <ul className="ws-checks">
          {known.map((item) => (
            <li key={item} data-ok="true">
              <CheckCircle2 aria-hidden />
              <span dir="auto">{item}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ClientOfferDetailView({ locale, selectedQuery, detail }: { locale: Locale; selectedQuery: string; detail: ClientOfferDetail }): ReactNode {
  const copy = offerDetailMessages(locale);
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const money = (minor: string) => formatMinorExact(minor, detail.currency, locale);
  const taxed = BigInt(detail.amounts.taxMinor) > BigInt(0);
  const versions = detail.publishedVersions ?? [];
  return (
    <main className="client-page client-stack">
      <nav className="client-crumb" aria-label={t("Fil d’Ariane", "مسار التنقل")}>
        <Link href={`/${locale}/client/demandes${selectedQuery}`}>{copy.crumbRequests}</Link>
        <span aria-hidden>/</span>
        <Link href={detail.comparisonHref}>{copy.crumbCompare}</Link>
        <span aria-hidden>/</span>
        <span>{copy.crumbDetail}</span>
      </nav>

      <section className="client-card client-stack" aria-labelledby="offer-title">
        <WorkspaceHeading id="offer-title" Icon={ReceiptText} title={detail.label || copy.title} detail={detail.description}>
          <Link href={detail.askHref} className="admin-soft-cta">
            <MessageSquare className="size-4" aria-hidden />
            {copy.askQuestion}
          </Link>
          <Link href={detail.comparisonHref} className="admin-primary-cta">
            {copy.backCompare}
          </Link>
        </WorkspaceHeading>
        {detail.revisionInProgress ? (
          <p className="client-access-note" role="status">
            <strong>{t("Révision du devis en cours.", "يجري إعداد مراجعة للعرض.")}</strong>{" "}
            {t(
              "Vous lisez la dernière version envoyée. Vous pourrez choisir cette offre quand le prestataire aura renvoyé son devis.",
              "تقرؤون آخر نسخة أُرسلت. يمكنكم اختيار هذا العرض عندما يعيد مقدم الخدمة إرساله.",
            )}
          </p>
        ) : null}
      </section>

      <WorkspaceFigures
        title={copy.summaryTitle}
        items={[
          {
            id: "price",
            label: t("Prix total", "السعر الإجمالي"),
            value: <bdi>{money(detail.amounts.totalMinor)}</bdi>,
            note: taxed
              ? t(
                  `${money(detail.amounts.subtotalMinor)} HT + ${money(detail.amounts.taxMinor)} de TVA`,
                  `${money(detail.amounts.subtotalMinor)} دون الضريبة + ${money(detail.amounts.taxMinor)} ضريبة`,
                )
              : t("Sans TVA", "دون ضريبة القيمة المضافة"),
            tone: "violet",
            Icon: Wallet,
          },
          { id: "start", label: t("Début proposé", "البداية المقترحة"), value: <bdi>{detail.startOn}</bdi>, tone: "mint", Icon: CalendarDays },
          {
            id: "duration",
            label: t("Durée", "المدة"),
            value: plural(detail.durationDays, locale, { one: "{n} jour", other: "{n} jours" }, { one: "يوم واحد", two: "يومان", few: "{n} أيام", other: "{n} يوماً" }),
            tone: "peach",
            Icon: Hourglass,
          },
          { id: "validity", label: copy.validUntil, value: <bdi>{detail.validUntil}</bdi>, tone: "coral", Icon: CalendarClock },
        ]}
      />

      <section className="client-card client-stack" aria-labelledby="cover-title">
        <WorkspaceHeading id="cover-title" Icon={ListChecks} tone="mint" title={copy.coverTitle} />
        <div className="ws-columns">
          <CheckList title={copy.scope} items={detail.inclusions} empty={copy.emptyList} />
          <CheckList title={copy.deliverables} items={detail.deliverables} empty={copy.emptyList} />
        </div>
      </section>

      <section className="client-card client-stack" aria-labelledby="quote-title">
        <WorkspaceHeading
          id="quote-title"
          Icon={FileText}
          title={copy.quoteTitle}
          detail={
            detail.lines.length === 0
              ? t("Le prestataire n’a pas détaillé les lignes de son devis.", "لم يفصل مقدم الخدمة بنود عرضه.")
              : t("Chaque ligne, taxe comprise.", "كل بند شاملاً الضريبة.")
          }
        >
          {detail.lines.length === 0 ? (
            <Link href={detail.askHref} className="admin-soft-cta">
              {t("Demander le détail", "طلب التفصيل")}
            </Link>
          ) : null}
        </WorkspaceHeading>
        {detail.lines.length === 0 ? null : (
          <div className="client-table-wrap" role="region" tabIndex={0} aria-label={copy.quoteTitle}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{copy.label}</th>
                  <th scope="col">{copy.quantity}</th>
                  <th scope="col">{copy.unit}</th>
                  <th scope="col">{copy.tax}</th>
                  <th scope="col">{copy.total}</th>
                </tr>
              </thead>
              <tbody>
                {detail.lines.map((line) => (
                  <tr key={line.id}>
                    <td dir="auto">{line.label}</td>
                    <td>
                      <bdi>{line.quantity}</bdi>
                    </td>
                    <td>{unitLabel(line.unitCode, locale)}</td>
                    <td>
                      <bdi>{line.taxLabel}</bdi>
                    </td>
                    <td>
                      <bdi>{money(line.totalMinor)}</bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {detail.options?.length ? (
          <div className="client-stack">
            <h3>{t("Options en plus du prix total", "خيارات إضافية خارج السعر الإجمالي")}</h3>
            <ul className="ws-lines ws-lines--list">
              {detail.options.map((option) => (
                <li key={option.id}>
                  <span dir="auto">{option.label}</span>
                  <span>
                    <bdi>{money(option.amountMinor)}</bdi>{" "}
                    {detail.optionPriceBasis === "EXCLUDING_TAX" ? t("HT", "دون الضريبة") : t("(taxe à faire préciser)", "(الضريبة بحاجة إلى توضيح)")}
                  </span>
                </li>
              ))}
            </ul>
            <p className="client-access-note">
              {t("Pour ajouter une option, demandez au prestataire un nouveau devis qui la comprend.", "لإضافة خيار، اطلبوا من مقدم الخدمة عرضاً جديداً يشمله.")}
            </p>
          </div>
        ) : null}
      </section>

      <section className="client-card client-stack" aria-labelledby="flags-title">
        <WorkspaceHeading
          id="flags-title"
          Icon={CircleAlert}
          tone="peach"
          title={copy.flagsTitle}
          detail={detail.flags.length === 0 ? copy.noFlags : t("Posez vos questions avant de choisir.", "اطرحوا أسئلتكم قبل الاختيار.")}
        />
        {detail.flags.length === 0 ? null : (
          <ul className="ws-lines ws-lines--list">
            {detail.flags.map((flag) => (
              <li key={flag.id}>
                <span dir="auto">{flag.text}</span>
                <span className="client-status-chip" data-tone={flag.tone === "clarify" ? "peach" : "sky"}>
                  {flag.tone === "clarify" ? copy.clarify : copy.confirm}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="client-card client-stack" aria-labelledby="conditions-title">
        <WorkspaceHeading id="conditions-title" Icon={Shield} title={copy.conditions} />
        <CheckList title={t("Ce que le prestataire garantit et demande", "ما يضمنه مقدم الخدمة وما يطلبه")} items={detail.conditions} empty={copy.emptyList} />
      </section>

      <section className="client-card client-stack" aria-labelledby="docs-title">
        <WorkspaceHeading id="docs-title" Icon={Paperclip} tone="mint" title={copy.documentsTitle} detail={detail.documents.length === 0 ? copy.noDocuments : copy.documentsLead} />
        {detail.documents.length === 0 ? null : (
          <ul className="ws-lines ws-lines--list">
            {detail.documents.map((document) => (
              <li key={document.id}>
                <span dir="auto">{document.fileName}</span>
                <a href={document.href} className="client-text-link" aria-label={`${copy.openDocument} — ${document.fileName}`}>
                  {copy.openDocument}
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {versions.length > 1 ? (
        <WorkspaceDisclosure
          Icon={FileText}
          title={t("Versions publiées du devis", "النسخ المنشورة للعرض")}
          detail={t(`Vous lisez la version ${detail.displayedVersionNumber}.`, `تقرؤون النسخة ${detail.displayedVersionNumber}.`)}
        >
          <ul className="ws-lines ws-lines--list">
            {versions.map((version) => (
              <li key={version.id}>
                <span>{casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { dateStyle: "long" }).format(new Date(version.submittedAt))}</span>
                <Link
                  aria-current={version.id === detail.quoteVersionId ? "page" : undefined}
                  className="client-text-link"
                  href={`/${locale}/client/demandes/${detail.requestId}/offres/${detail.quoteId}?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(selectedQuery.replace(/^\?/, ""))), versionId: version.id })}`}
                >
                  {t("Version", "النسخة")} {version.version}
                </Link>
              </li>
            ))}
          </ul>
        </WorkspaceDisclosure>
      ) : null}
    </main>
  );
}
