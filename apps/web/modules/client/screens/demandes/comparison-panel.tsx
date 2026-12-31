"use client";

import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import Link from "@/modules/shared/ui/intent-link";
import { useActionState } from "react";
import { ArrowLeft,ArrowRight,BadgeCheck,CalendarClock,CheckCircle2,Coins,FileText,Scale } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatMinorExact,type QuoteComparison,type QuoteComparisonRow } from "@/modules/client/data/rfq/model";
import { formatCompletenessBasisPoints,missingCompletenessLabels,type QuoteCompleteness } from "@/modules/client/data/rfq/quote-completeness";
import type { ComparisonOfferFacts } from "@/modules/client/data/rfq/comparison-facts";
import { demoClientSpaces } from "@/modules/client/data/spaces/demo";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ClientRfqMessages } from "./messages";
import { AssistanceCue } from "@/modules/client/screens/diagnostics/assistance-cue";
import { compareQuotesAction,selectQuoteAction,type ActionState,type ComparisonState } from "./actions";

const compareIdle: ComparisonState = { status: "idle" };
const actionIdle: ActionState = { status: "idle" };

function letterFor(index: number, locale: Locale) {
  const letters = locale === "ar" ? ["أ", "ب", "ج", "د", "هـ"] : ["A", "B", "C", "D", "E"];
  return letters[index] ?? String(index + 1);
}

function formatDuration(days: number, locale: Locale) {
  if (days > 0 && days % 7 === 0) {
    const weeks = days / 7;
    return locale === "ar" ? `${weeks} أسابيع` : `${weeks} semaine${weeks > 1 ? "s" : ""}`;
  }
  return locale === "ar" ? `${days} أيام` : `${days} jours`;
}

type CompareColumn = {
  key: string;
  quoteId: string;
  quoteVersionId: string;
  letter: string;
  tagline: string;
  recommended: boolean;
  price: string;
  /** For ranking only: exact minor units and days. */
  priceMinor: bigint;
  days: number;
  taxBase: string;
  duration: string;
  deliverables: string[];
  exclusions: string[];
  guarantees: string;
  maintenance: string;
  corrections: string;
  recurring: string[];
  recurringSubtotal: string;
  payment: string;
  why: string;
  expired: boolean;
  selectable: boolean;
  completeness: QuoteCompleteness | null;
  revisionInProgress?: boolean;
  retained?: boolean;
};

export function ComparisonPanel({
  locale,
  requestId,
  rfqId,
  messages,
  canManage,
  initialComparison,
  nowIso,
  compareKey,
  selectKeys,
  selectedQuery,
  requestTitle,
  requestHref,
  demoOffers = false,
  offerFacts = {},
  assistanceHref,
  revisingQuoteIds = [],
  retainedQuoteVersionIds = [],
}: {
  locale: Locale;
  requestId: string;
  rfqId: string;
  messages: ClientRfqMessages;
  canManage: boolean;
  initialComparison: QuoteComparison | null;
  nowIso: string;
  compareKey: string;
  selectKeys: string[];
  selectedQuery: string;
  requestTitle: string;
  requestHref: string;
  /** Décidé par le serveur : le navigateur ne lit pas les réglages du mode démonstration. */
  demoOffers?: boolean;
  offerFacts?: Record<string, ComparisonOfferFacts>;
  assistanceHref?: string;
  revisingQuoteIds?: string[];
  retainedQuoteVersionIds?: string[];
}) {
  const [state, action, pending] = useActionState(compareQuotesAction, compareIdle);
  const c = spaceCopy(locale);
  const demo = demoClientSpaces(locale, selectedQuery);
  const rows = state.status === "success" ? state.rows : (initialComparison?.rows ?? []);
  const preferDemo = demoOffers && rows.length === 0;
  const columns: CompareColumn[] = (
    preferDemo
      ? demo.compareOffers.map((offer, index) => {
          const quoteId = offer.slot === "c" ? `demo:${requestId}:c` : `${requestId}-${offer.slot}`;
          return {
            key: quoteId,
            quoteId,
            quoteVersionId: `${quoteId}-version`,
            letter: letterFor(index, locale),
            tagline: offer.tagline,
            recommended: offer.recommended,
            price: formatMinorExact(offer.priceMinor, "MAD", locale),
            priceMinor: BigInt(offer.priceMinor),
            days: offer.weeks * 7,
            taxBase: offer.taxIncl ? c.taxIncl : c.taxExcl,
            duration: locale === "ar" ? `${offer.weeks} أسابيع` : `${offer.weeks} semaine${offer.weeks > 1 ? "s" : ""}`,
            deliverables: offer.deliverables,
            exclusions: offer.exclusions,
            guarantees: offer.guarantees,
            maintenance: offer.maintenance,
            corrections: "",
            recurring: [],
            recurringSubtotal: formatMinorExact("0", "MAD", locale),
            payment: offer.payment,
            why: offer.why,
            expired: false,
            selectable: false,
            completeness: null,
          };
        })
      : rows.map((row, index) => mapRow(row, index, locale, c, messages, nowIso, offerFacts[row.quoteVersionId]))
  ).map((column) => ({
    ...column,
    retained: retainedQuoteVersionIds.includes(column.quoteVersionId),
    revisionInProgress: revisingQuoteIds.includes(column.quoteId),
    selectable: column.selectable && !revisingQuoteIds.includes(column.quoteId) && !retainedQuoteVersionIds.includes(column.quoteVersionId),
  }));
  const snapshotId = state.status === "success" ? state.snapshotId : (initialComparison?.snapshotId ?? "");
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;
  const askHref = `/${locale}/messagerie${selectedQuery}`;
  const dash = locale === "ar" ? "غير محدد" : "Non précisé";
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const open = columns.filter((column) => !column.expired);
  const cheapest = open.length ? open.reduce((best, column) => (column.priceMinor < best.priceMinor ? column : best)) : null;
  const fastest = open.length ? open.reduce((best, column) => (column.days < best.days ? column : best)) : null;
  const named = (column: CompareColumn) => t(`Offre ${column.letter}`, `العرض ${column.letter}`);

  return (
    <div className="client-page">
      <Link href={requestHref} className="client-text-link">
        <BackIcon className="size-4" aria-hidden />
        {c.backQuotes}
      </Link>
      <section className="client-card client-stack" aria-labelledby="compare-request">
        <WorkspaceHeading
          id="compare-request"
          Icon={FileText}
          title={requestTitle}
          detail={[
            t("Les prestataires ont répondu à la même demande.", "أجاب المقدمون على الطلب نفسه."),
            revisingQuoteIds.length
              ? plural(
                  revisingQuoteIds.length,
                  locale,
                  { one: "{n} offre est en cours de modification.", other: "{n} offres sont en cours de modification." },
                  { one: "عرض واحد قيد التعديل.", two: "عرضان قيد التعديل.", few: "{n} عروض قيد التعديل.", other: "{n} عرضاً قيد التعديل." },
                )
              : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <Link href={requestHref} className="client-text-link">
            {c.seeRequest}
          </Link>
        </WorkspaceHeading>
        <div className="ws-form__foot">
          {canManage ? (
            <form action={action} className="client-compare-refresh">
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="requestId" value={requestId} />
              <input type="hidden" name="rfqId" value={rfqId} />
              <input type="hidden" name="idempotencyKey" value={compareKey} />
              <button type="submit" disabled={pending} className={columns.length ? "admin-soft-cta" : "admin-primary-cta"}>
                {pending ? messages.comparing : initialComparison ? messages.refreshComparison : messages.compare}
              </button>
            </form>
          ) : (
            <p role="status" className="client-access-note">
              {messages.readOnly}
            </p>
          )}
          {initialComparison && state.status !== "success" ? (
            <p className="client-access-note">
              {messages.snapshot} : <time dateTime={initialComparison.createdAt}>{formatDateTimeCasablanca(initialComparison.createdAt, locale)}</time>
            </p>
          ) : null}
        </div>
      </section>
      {state.status === "error" ? (
        <p role="alert" className="client-access-note">
          {messages.actionError}
        </p>
      ) : null}
      {preferDemo ? (
        <p role="status" className="client-access-note">
          {messages.demoSelectionDisabled}
        </p>
      ) : (
        <p className="client-access-note">{messages.contactsHidden}</p>
      )}
      {columns.length === 0 ? (
        <WorkspaceEmpty Icon={Scale} title={messages.noComparison} />
      ) : (
        <>
          <WorkspaceFigures
            title={t("L’essentiel", "الأهم")}
            items={[
              { id: "count", label: t("Offres à comparer", "عروض للمقارنة"), value: columns.length, tone: "violet", Icon: Scale },
              {
                id: "price",
                label: t("Prix le plus bas", "أقل سعر"),
                value: <bdi>{cheapest?.price ?? "—"}</bdi>,
                note: cheapest ? named(cheapest) : t("Toutes les offres ont expiré", "انتهت صلاحية كل العروض"),
                tone: "mint",
                Icon: Coins,
              },
              {
                id: "days",
                label: t("Délai le plus court", "أقصر أجل"),
                value: fastest?.duration ?? "—",
                note: fastest ? named(fastest) : undefined,
                tone: "peach",
                Icon: CalendarClock,
              },
            ]}
          />
          <div className="client-compare-matrix" role="region" tabIndex={0} aria-label={locale === "ar" ? "مقارنة المعايير بين العروض" : "Comparaison des critères entre offres"}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{locale === "ar" ? "المعيار" : "Critère"}</th>
                  {columns.map((column) => (
                    <th key={column.key} scope="col">
                      {locale === "ar" ? `العرض ${column.letter}` : `Offre ${column.letter}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    [c.priceMad, (column: CompareColumn) => <bdi>{column.price}</bdi>],
                    [c.durationLabel, (column: CompareColumn) => column.duration],
                    [c.taxBase, (column: CompareColumn) => column.taxBase],
                    [c.exclusions, (column: CompareColumn) => (column.exclusions.length > 0 ? column.exclusions.slice(0, 2).join(" · ") : dash)],
                    [c.deliverablesIncl, (column: CompareColumn) => (column.deliverables.length > 0 ? column.deliverables.slice(0, 2).join(" · ") : dash)],
                  ] as const
                ).map(([label, render]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {columns.map((column) => (
                      <td key={`${column.key}-${label}`}>{render(column)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="ws-cards" aria-live="polite">
            {columns.map((column, index) => (
              <QuoteColumn
                key={column.key}
                column={column}
                locale={locale}
                requestId={requestId}
                selectedQuery={selectedQuery}
                messages={messages}
                canManage={canManage}
                selectKey={selectKeys[index] ?? selectKeys[0]}
                snapshotId={snapshotId}
                askHref={askHref}
                dash={dash}
                cheapest={cheapest?.key === column.key}
                fastest={fastest?.key === column.key}
              />
            ))}
          </div>
          <WorkspaceDisclosure
            Icon={BadgeCheck}
            tone="mint"
            title={t("Critères de comparaison", "معايير المقارنة")}
            detail={t("Quoi regarder avant de choisir.", "ما يجب النظر إليه قبل الاختيار.")}
          >
            <ol className="ws-steps">
              <li>{t("Le prix total, TVA comprise. Le moins cher n’est pas toujours le meilleur.", "السعر الإجمالي شاملاً الضريبة. الأرخص ليس دائماً الأفضل.")}</li>
              <li>{t("Le délai et la date de début proposée.", "الأجل وتاريخ البداية المقترح.")}</li>
              <li>{t("Ce qui est livré, et ce qui n’est pas compris.", "ما يتم تسليمه وما ليس مشمولاً.")}</li>
              <li>{t("La garantie et les corrections. Posez une question si un point manque.", "الضمان والتصحيحات. اطرحوا سؤالاً إذا نقصت نقطة.")}</li>
            </ol>
          </WorkspaceDisclosure>
        </>
      )}
      {assistanceHref ? <AssistanceCue locale={locale} href={assistanceHref} context="quotes" /> : null}
    </div>
  );
}

function mapRow(
  row: QuoteComparisonRow,
  index: number,
  locale: Locale,
  c: ReturnType<typeof spaceCopy>,
  messages: ClientRfqMessages,
  nowIso: string,
  facts?: ComparisonOfferFacts,
): CompareColumn {
  const expired = Date.parse(row.validUntil) <= Date.parse(nowIso);
  const complete = Boolean(facts && facts.completeness.basisPoints === 10_000);
  return {
    key: row.quoteVersionId,
    quoteId: row.quoteId,
    quoteVersionId: row.quoteVersionId,
    letter: letterFor(index, locale),
    tagline: locale === "ar" ? `ترتيب السعر ${row.priceRank}` : `Rang de prix ${row.priceRank}`,
    recommended: false,
    price: formatMinorExact(row.totalMinor, row.currency, locale),
    priceMinor: BigInt(row.totalMinor),
    days: row.durationDays,
    // The price above is the total to pay: tax is already in it.
    taxBase:
      row.taxMinor === "0" ? (locale === "ar" ? "دون ضريبة على القيمة المضافة" : "Aucune TVA facturée") : `${c.taxIncl} (${formatMinorExact(row.taxMinor, row.currency, locale)})`,
    duration: formatDuration(row.durationDays, locale),
    deliverables: facts?.deliverables.length ? facts.deliverables : [`${row.deliverablesCount} ${messages.deliverables}`],
    exclusions: facts?.exclusions ?? [],
    guarantees: facts?.warranty ?? "",
    maintenance: facts?.maintenanceTerms ?? "",
    corrections: facts?.corrections ?? "",
    recurringSubtotal: formatMinorExact(row.recurringSubtotalMinor, row.currency, locale),
    recurring:
      facts?.recurringLines?.map(
        (line) =>
          `${line.label} : ${formatMinorExact(line.subtotalMinor, row.currency, locale)} / ${{ MONTH: locale === "ar" ? "شهر" : "mois", QUARTER: locale === "ar" ? "ربع سنة" : "trimestre", YEAR: locale === "ar" ? "سنة" : "an" }[line.interval]}`,
      ) ?? [],
    payment:
      facts?.paymentTerms || (locale === "ar" ? "غير محددة في العرض — اطلب توضيحاً قبل الاختيار." : "Non renseignées dans le devis — demander une clarification avant de choisir."),
    why: "",
    expired,
    selectable: complete,
    completeness: facts?.completeness ?? null,
  };
}

function QuoteColumn({
  column,
  locale,
  requestId,
  selectedQuery,
  messages,
  canManage,
  selectKey,
  snapshotId,
  askHref,
  dash,
  cheapest,
  fastest,
}: {
  column: CompareColumn;
  locale: Locale;
  requestId: string;
  selectedQuery: string;
  messages: ClientRfqMessages;
  canManage: boolean;
  selectKey: string;
  snapshotId: string;
  askHref: string;
  dash: string;
  cheapest: boolean;
  fastest: boolean;
}) {
  const [state, action, pending] = useActionState(selectQuoteAction, actionIdle);
  const c = spaceCopy(locale);
  const detailHref = `/${locale}/client/demandes/${requestId}/offres/${column.quoteId}?${new URLSearchParams({ ...Object.fromEntries(new URLSearchParams(selectedQuery.replace(/^\?/, ""))), versionId: column.quoteVersionId })}`;
  const canSelect = column.selectable && canManage && !column.expired && Boolean(snapshotId);
  const missingChecks = column.completeness && column.completeness.basisPoints < 10_000 ? missingCompletenessLabels(column.completeness.checks, locale) : [];
  return (
    <article className="client-offer-col" data-recommended={column.recommended ? "true" : undefined}>
      <div className="ws-cards__head">
        <h2>{locale === "ar" ? `العرض ${column.letter}` : `Offre ${column.letter}`}</h2>
        {column.recommended ? (
          <span className="client-status-chip" data-tone="violet">
            {c.recommendedOffer}
          </span>
        ) : cheapest ? (
          <span className="client-status-chip" data-tone="mint">
            {locale === "ar" ? "أقل سعر" : "Prix le plus bas"}
          </span>
        ) : fastest ? (
          <span className="client-status-chip" data-tone="peach">
            {locale === "ar" ? "أقصر أجل" : "Le plus rapide"}
          </span>
        ) : null}
      </div>
      <p className="ws-cards__price">
        <bdi>{column.price}</bdi>
      </p>
      <p>
        {column.taxBase}
        {column.tagline ? <> · {column.tagline}</> : null}
      </p>
      <dl className="ws-lines">
        <div>
          <dt>{c.durationLabel}</dt>
          <dd>{column.duration}</dd>
        </div>
        {column.completeness ? (
          <div>
            <dt>{messages.completeness}</dt>
            <dd>
              <bdi>{formatCompletenessBasisPoints(column.completeness.basisPoints, locale)}</bdi>
            </dd>
          </div>
        ) : null}
      </dl>
      <h3>{c.deliverablesIncl}</h3>
      <ul className="ws-checks">
        {column.deliverables.map((item) => (
          <li key={item} data-ok="true">
            <CheckCircle2 className="size-4" aria-hidden />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      {column.why ? (
        <p>
          <strong>{c.whyCompatible}</strong> {column.why}
        </p>
      ) : null}
      <details className="ws-more">
        <summary>{locale === "ar" ? "كل الشروط" : "Toutes les conditions"}</summary>
        <dl className="client-offer-facts">
          <div>
            <dt>{locale === "ar" ? "التكاليف المتكررة دون ضريبة" : "Coûts récurrents hors taxes"}</dt>
            <dd>
              {column.recurring.length ? (
                <ul>
                  {column.recurring.map((line, index) => (
                    <li key={index} dir="auto">
                      {line}
                    </li>
                  ))}
                </ul>
              ) : (
                <bdi dir="ltr">{column.recurringSubtotal}</bdi>
              )}
            </dd>
          </div>
          <div>
            <dt>{c.exclusions}</dt>
            <dd>
              {column.exclusions.length > 0 ? (
                <ul>
                  {column.exclusions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                dash
              )}
            </dd>
          </div>
          <div>
            <dt>{c.guarantees}</dt>
            <dd>{column.guarantees || dash}</dd>
          </div>
          <div>
            <dt>{c.maintenance}</dt>
            <dd>{column.maintenance || (locale === "ar" ? "غير محددة في العرض" : "Non renseignée dans le devis")}</dd>
          </div>
          <div>
            <dt>{locale === "ar" ? "شروط التصحيح" : "Conditions de correction"}</dt>
            <dd>{column.corrections || dash}</dd>
          </div>
          <div>
            <dt>{c.paymentTerms}</dt>
            <dd>{column.payment || dash}</dd>
          </div>
        </dl>
      </details>
      <div className="ws-form__foot">
        <Link href={detailHref} className="admin-soft-cta">
          {c.seeDetail}
        </Link>
        <Link href={askHref} className="client-text-link">
          {c.askQuestion}
        </Link>
      </div>
      {canSelect ? (
        <form action={action} className="client-offer-select">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="requestId" value={requestId} />
          <input type="hidden" name="quoteId" value={column.quoteId} />
          <input type="hidden" name="quoteVersionId" value={column.quoteVersionId} />
          <input type="hidden" name="comparisonSnapshotId" value={snapshotId} />
          <input type="hidden" name="idempotencyKey" value={selectKey} />
          <label>
            <span>{messages.selectionReason}</span>
            <textarea name="selectionReason" required minLength={3} maxLength={500} rows={3} />
          </label>
          <label>
            <input type="checkbox" name="confirmSelection" required />
            <span>{messages.confirmSelection}</span>
          </label>
          <button type="submit" disabled={pending} className="admin-primary-cta">
            {pending ? messages.selecting : c.chooseOffer}
          </button>
        </form>
      ) : null}
      {column.revisionInProgress ? (
        <p role="status" className="client-access-note">
          {locale === "ar"
            ? "المراجعة قيد الإعداد؛ هذه النسخة المنشورة محفوظة للاطلاع ولا يمكن اختيارها."
            : "Révision en préparation ; cette version publiée reste consultable et ne peut pas être sélectionnée."}
        </p>
      ) : null}
      {!column.completeness ? (
        <p role="alert" className="client-access-note">
          {locale === "ar"
            ? "تفاصيل المقارنة غير متاحة. أعد تحميل الصفحة قبل الاختيار."
            : "Les détails nécessaires à la comparaison sont indisponibles. Rechargez la page avant de choisir."}
        </p>
      ) : null}
      {column.retained ? (
        <p role="status" className="client-access-note">
          {locale === "ar"
            ? "هذا العرض مرتبط بعقد قائم. لم يعد الاختيار مفتوحاً على هذه النسخة."
            : "Cette offre est déjà reprise par un contrat. La sélection n’est plus ouverte sur cette version."}{" "}
          <Link href={`/${locale}/client/contrats${selectedQuery}`}>{locale === "ar" ? "عرض العقد" : "Voir le contrat"}</Link>
        </p>
      ) : null}
      {column.completeness && column.completeness.basisPoints < 10_000 ? (
        <p role="status" className="client-access-note">
          {messages.incompleteQuote}
          {missingChecks.length ? ` ${locale === "ar" ? "الناقص" : "Il manque"} : ${missingChecks.join(locale === "ar" ? "، " : ", ")}.` : ""}
        </p>
      ) : null}
      {column.expired ? (
        <p role="status" className="client-access-note">
          {messages.expiredQuote}
        </p>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="client-access-note">
          {state.reason === "VALIDATION" ? messages.validation : messages.actionError}
        </p>
      ) : null}
      {state.status === "approval_required" ? (
        <p role="status" className="client-access-note">
          {state.approvalStatus === "REJECTED"
            ? locale === "ar"
              ? "تم رفض طلب الموافقة. راجع القرار قبل المحاولة."
              : "La demande d’approbation a été refusée. Consultez la décision avant de réessayer."
            : locale === "ar"
              ? "أُرسل الطلب إلى المعتمدين. لم يتم اختيار العرض بعد."
              : "Demande transmise aux approbateurs. Le devis n’est pas encore retenu."}{" "}
          <Link href={`/${locale}/organisation/approbations${selectedQuery}`}>{locale === "ar" ? "عرض الإجراءات" : "Consulter les actions"}</Link>
        </p>
      ) : null}
      {state.status === "success" ? (
        <p role="status" className="client-access-note">
          {messages.selected}
        </p>
      ) : null}
    </article>
  );
}
