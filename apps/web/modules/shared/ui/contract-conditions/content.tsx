import type { ReactNode } from "react";
import type { ConditionsMessages } from "@/modules/shared/lib/contract-conditions/messages";
import { sha256Hex, splitKnown, type Side } from "@/modules/shared/lib/contract-conditions/model";
import { casablancaDateFormat, shortReference } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { FileCheck } from "./fingerprint";

type Context = { locale: Locale; m: ConditionsMessages };

export function formatDay(value: unknown, locale: Locale): string {
  if (typeof value !== "string" || !value) return "—";
  const instant = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  return Number.isNaN(instant.getTime()) ? value : casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", { day: "numeric", month: "long", year: "numeric" }).format(instant);
}

/** Texte saisi par une partie : affiché tel quel, jamais traduit. */
function Value({ value, m }: { value: unknown; m: ConditionsMessages }): ReactNode {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? m.yes : m.no;
  if (Array.isArray(value)) return <ul className="list-inside list-disc">{value.map((item, index) => <li key={index}><Value value={item} m={m} /></li>)}</ul>;
  if (typeof value === "object") return <Rows rows={Object.entries(value as Record<string, unknown>).map(([key, entry]) => [<bdi key={key}>{key.replaceAll("_", " ")}</bdi>, <Value key={key} value={entry} m={m} />])} />;
  return <span className="whitespace-pre-wrap break-words" dir="auto">{String(value)}</span>;
}

function Rows({ rows }: { rows: [ReactNode, ReactNode][] }) {
  return <dl className="grid min-w-0 gap-3 sm:grid-cols-2">{rows.map(([label, value], index) => <div key={index} className="min-w-0"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>)}</dl>;
}

/** Mentions que l'écran ne connaît pas : visibles quand même, puisqu'elles seraient acceptées avec le reste. */
function Extra({ extra, m }: { extra: Record<string, unknown>; m: ConditionsMessages }) {
  return Object.keys(extra).length ? <div className="mt-3 rounded-lg border border-dashed p-3"><p className="mb-2 text-sm font-semibold">{m.otherMentions}</p><Value value={extra} m={m} /></div> : null;
}

const days = (value: unknown, m: ConditionsMessages): ReactNode => (typeof value === "number" ? `${value} ${m.days}` : <Value value={value} m={m} />);

export function TermsContent({ terms, locale, m }: Context & { terms: Record<string, unknown> }) {
  const { known, extra } = splitKnown(terms, ["effective_at", "expires_at", "renewal_mode", "renewal_notice_days", "suspension_terms", "termination_terms", "document_priority", "clauses_version", "legal_hold_required", "content_hash"]);
  const renewal = known.renewal_mode;
  const priority = Array.isArray(known.document_priority) ? known.document_priority.join(",") : "";
  const suspension = splitKnown(known.suspension_terms, ["notice_days", "conditions"]);
  const termination = splitKnown(known.termination_terms, ["notice_days", "conditions"]);
  const clause = (title: string, part: typeof suspension) => (
    <section className="min-w-0 rounded-lg border p-3">
      <h4 className="mb-2 font-semibold">{title}</h4>
      <Rows rows={[[m.noticeDays, days(part.known.notice_days, m)], [m.conditions, <Value key="c" value={part.known.conditions} m={m} />]]} />
      <Extra extra={part.extra} m={m} />
    </section>
  );
  return (
    <div className="grid gap-3">
      <Rows rows={[
        [m.effectiveDate, formatDay(known.effective_at, locale)],
        [m.expiryDate, known.expires_at ? formatDay(known.expires_at, locale) : m.noExpiry],
        [m.renewal, renewal === "NONE" || renewal === "MANUAL" || renewal === "AUTOMATIC" ? <>{m[`renewal${renewal}`]}{renewal === "NONE" ? null : <> · {m.noticeDays} : {String(known.renewal_notice_days)}</>}</> : <Value value={renewal} m={m} />],
        [m.priority, priority === "CONTRACT,ANNEX" ? m.priorityCONTRACT_FIRST : priority === "ANNEX,CONTRACT" ? m.priorityANNEX_FIRST : <Value value={known.document_priority} m={m} />],
        [m.legalHold, known.legal_hold_required === true ? m.yes : m.no],
        [m.clausesVersion, <bdi key="v">{String(known.clauses_version ?? "—")}</bdi>],
      ]} />
      {clause(m.suspension, suspension)}
      {clause(m.termination, termination)}
      <Extra extra={extra} m={m} />
    </div>
  );
}

export function AnnexContent({ annexes, m }: Context & { annexes: Record<string, unknown>[] }) {
  if (!annexes.length) return <p className="text-sm text-muted-foreground">{m.noAnnex}</p>;
  return (
    <ol className="grid gap-3">
      {annexes.map((annex, index) => {
        const { known, extra } = splitKnown(annex, ["annex_key", "version", "priority", "title_fr", "title_ar", "document_hash"]);
        const hash = sha256Hex.safeParse(known.document_hash);
        return (
          <li key={index} className="min-w-0 rounded-lg border p-3">
            <p className="font-semibold"><span lang="fr" dir="ltr"><bdi>{String(known.title_fr ?? "—")}</bdi></span></p>
            <p className="font-semibold" lang="ar" dir="rtl">{String(known.title_ar ?? "—")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{m.annex} {String(known.priority ?? index + 1)} · v{String(known.version ?? 1)} · {m.fingerprint} <bdi className="font-mono">{hash.success ? shortReference(hash.data) : "—"}</bdi></p>
            {hash.success ? <FileCheck expected={hash.data} messages={m} /> : null}
            <Extra extra={extra} m={m} />
          </li>
        );
      })}
    </ol>
  );
}

export function ObligationTerms({ dueRule, acceptanceRule, noticeRule, locale, m }: Context & { dueRule: unknown; acceptanceRule: unknown; noticeRule: unknown }) {
  const due = splitKnown(dueRule, ["label", "due_date"]);
  const acceptance = splitKnown(acceptanceRule, ["criteria", "review_days"]);
  const notice = splitKnown(noticeRule, ["channel", "notice_days"]);
  const channel = notice.known.channel;
  return (
    <>
      <Rows rows={[
        [m.dueDate, formatDay(due.known.due_date, locale)],
        [m.criteria, <Value key="c" value={acceptance.known.criteria} m={m} />],
        [m.reviewDays, days(acceptance.known.review_days, m)],
        [m.obligationNotice, days(notice.known.notice_days, m)],
      ]} />
      <Extra extra={{ ...due.extra, ...acceptance.extra, ...notice.extra, ...(channel === undefined || channel === "PLATFORM" ? {} : { channel }) }} m={m} />
    </>
  );
}

export function obligationTitle(dueRule: unknown, fallback: string): string {
  const label = splitKnown(dueRule, ["label"]).known.label;
  return typeof label === "string" && label.trim() ? label : fallback;
}

export function ProposalContent({ terms, annexes, obligations, names, clientOrganizationId, locale, m }: Context & { terms: Record<string, unknown>; annexes: Record<string, unknown>[]; obligations: Record<string, unknown>[]; names: Record<Side, string>; clientOrganizationId: string }) {
  const party = (value: unknown) => (value === clientOrganizationId ? names.CLIENT : names.PROVIDER);
  return (
    <div className="grid gap-5">
      <section className="grid gap-3"><h3 className="font-semibold">{m.terms}</h3><TermsContent terms={terms} locale={locale} m={m} /></section>
      <section className="grid gap-3">
        <h3 className="font-semibold">{m.obligations}</h3>
        {obligations.length ? (
          <ol className="grid gap-3">
            {obligations.map((obligation, index) => {
              const { known, extra } = splitKnown(obligation, ["obligation_key", "obligor_organization_id", "beneficiary_organization_id", "due_rule", "acceptance_rule", "notice_rule", "content_hash"]);
              return (
                <li key={index} className="grid min-w-0 gap-3 rounded-lg border p-3">
                  <div>
                    <p className="font-semibold" dir="auto">{obligationTitle(known.due_rule, `${m.obligation} ${index + 1}`)}</p>
                    <p className="text-sm">{m.owedBy} <bdi>{party(known.obligor_organization_id)}</bdi> {m.owedTo} <bdi>{party(known.beneficiary_organization_id)}</bdi></p>
                  </div>
                  <ObligationTerms dueRule={known.due_rule} acceptanceRule={known.acceptance_rule} noticeRule={known.notice_rule} locale={locale} m={m} />
                  <Extra extra={extra} m={m} />
                </li>
              );
            })}
          </ol>
        ) : <p className="text-sm text-muted-foreground">{m.noObligation}</p>}
      </section>
      <section className="grid gap-3"><h3 className="font-semibold">{m.annexes}</h3><AnnexContent annexes={annexes} locale={locale} m={m} /></section>
    </div>
  );
}
