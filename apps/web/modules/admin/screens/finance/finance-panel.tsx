"use client";

import { readableDate } from "@/modules/shared/lib/format/readable";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { useActionState,useId,useMemo,useState } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { ArrowDownToLine,History,ListChecks,ReceiptText,Scale,UserCheck } from "lucide-react";
import type { AdminFinanceDashboard } from "@/modules/admin/data/finance/model";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { casablancaDayKey,formatDateTimeCasablanca,shortReference } from "@/modules/shared/lib/format/display";
import { formatMinor } from "@/modules/shared/lib/subscriptions/model";
import { Label } from "@/modules/shared/ui/label";
import { MoneyInput } from "@/modules/shared/ui/money-input";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { reconcilePaymentAction,type FinanceActionState } from "./actions";
import type { AdminFinanceMessages } from "./messages";

const idle: FinanceActionState = { status: "idle" };
const activatable = new Set(["TRIAL_ACTIVE", "TRIAL_EXPIRED", "PAST_DUE", "SUSPENDED"]);
const control = "min-h-11 w-full rounded-md border border-[var(--client-line,var(--mat-border))] bg-background px-3 text-base";

type FlowFilter = "all" | "client" | "provider";
type TriageKind = "intent" | "subscription" | "payment" | "invoice";
type TriageRow =
  | { kind: "intent"; key: string; sort: number; flow: "client"; item: AdminFinanceDashboard["payment_intents"][number] }
  | { kind: "subscription"; key: string; sort: number; flow: "client"; item: AdminFinanceDashboard["subscriptions"][number] }
  | { kind: "payment"; key: string; sort: number; flow: "provider"; item: AdminFinanceDashboard["provider_payments"][number] }
  | { kind: "invoice"; key: string; sort: number; flow: "provider"; item: AdminFinanceDashboard["provider_invoices"][number] };

function stamp(value: string, locale: Locale) {
  return formatDateTimeCasablanca(value, locale);
}

/** Amounts of different currencies are never added together. */
export function totalsByCurrency(rows: readonly { minor: string; currency: string }[], locale: Locale): string {
  const totals = new Map<string, bigint>();
  for (const { minor, currency } of rows) totals.set(currency, (totals.get(currency) ?? BigInt(0)) + BigInt(minor));
  if (totals.size === 0) return formatMinor("0", "MAD", locale);
  return [...totals].map(([currency, total]) => formatMinor(total.toString(), currency, locale)).join(" + ");
}

function buildTriageRows(dashboard: AdminFinanceDashboard): TriageRow[] {
  const intents = dashboard.payment_intents
    .filter((item) => item.status === "PENDING_VERIFICATION")
    .map((item): TriageRow => ({ kind: "intent", key: `intent:${item.id}`, sort: 2, flow: "client", item }));
  const subscriptions = dashboard.subscriptions
    .filter((item) => activatable.has(item.status))
    .map((item): TriageRow => ({
      kind: "subscription",
      key: `subscription:${item.id}`,
      sort: item.status === "PAST_DUE" || item.status === "SUSPENDED" ? 3 : 4,
      flow: "client",
      item,
    }));
  const payments = dashboard.provider_payments
    .filter((item) => BigInt(item.unallocated_minor) > BigInt(0))
    .map((item): TriageRow => ({ kind: "payment", key: `payment:${item.id}`, sort: 0, flow: "provider", item }));
  const invoices = dashboard.provider_invoices
    .filter((item) => BigInt(item.outstanding_minor) > BigInt(0))
    .map((item): TriageRow => ({
      kind: "invoice",
      key: `invoice:${item.id}`,
      sort: item.payment_status === "OVERDUE" ? 0 : 1,
      flow: "provider",
      item,
    }));
  return [...payments, ...invoices, ...intents, ...subscriptions].sort((a, b) => {
    if (a.sort !== b.sort) return a.sort - b.sort;
    const kindRank = { payment: 0, invoice: 1, intent: 2, subscription: 3 } as const;
    if (a.kind !== b.kind) return kindRank[a.kind] - kindRank[b.kind];
    return a.key.localeCompare(b.key);
  });
}

function ActionStatus({ state, m }: { state: FinanceActionState; m: AdminFinanceMessages }) {
  if (state.status === "idle") return <p role="status" aria-live="polite" className="min-h-5 text-sm" />;
  if (state.status === "success") {
    return (
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-[var(--client-cta)]">
        {m.success} {m.batch}: <bdi dir="ltr">{shortReference(state.batchId)}</bdi>
      </p>
    );
  }
  return (
    <p role="alert" aria-live="polite" className="min-h-5 text-sm text-destructive">
      {m.errors[state.reason]}
    </p>
  );
}

function ReconcileForm({
  locale,
  m,
  identity,
  payments,
  invoices,
  selectedPaymentId,
  selectedInvoiceId,
}: {
  locale: Locale;
  m: AdminFinanceMessages;
  identity: { idempotencyKey: string; correlationId: string };
  payments: AdminFinanceDashboard["provider_payments"];
  invoices: AdminFinanceDashboard["provider_invoices"];
  selectedPaymentId?: string;
  selectedInvoiceId?: string;
}) {
  const prefix = useId();
  const [state, action, pending] = useActionState(reconcilePaymentAction, idle);
  const initialInvoice = invoices.find((item) => item.id === selectedInvoiceId);
  const [paymentId, setPaymentId] = useState(
    selectedPaymentId ?? payments.find((item) => initialInvoice && item.organization_id === initialInvoice.organization_id && item.currency === initialInvoice.currency)?.id ?? payments[0]?.id,
  );
  const [invoiceId, setInvoiceId] = useState(selectedInvoiceId);
  const payment = payments.find((item) => item.id === paymentId) ?? payments[0];
  const compatibleInvoices = invoices.filter((item) => item.organization_id === payment?.organization_id && item.currency === payment.currency);
  const invoice = compatibleInvoices.find((item) => item.id === invoiceId) ?? compatibleInvoices[0];
  const suggested = payment && invoice ? (BigInt(payment.unallocated_minor) < BigInt(invoice.outstanding_minor) ? payment.unallocated_minor : invoice.outstanding_minor) : "";

  if (!payments.length || !invoices.length) {
    return (
      <p role="status" className="client-access-note">
        {m.empty}
      </p>
    );
  }

  return (
    <form action={action} id="rapprochements" className="admin-triage-forms grid gap-3">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={identity.idempotencyKey} />
      <input type="hidden" name="correlationId" value={identity.correlationId} />
      <div className="space-y-2">
        <Label htmlFor={`${prefix}-payment`}>{m.payment}</Label>
        <select id={`${prefix}-payment`} name="paymentId" required className={control} value={payment?.id ?? ""} onChange={(event) => setPaymentId(event.target.value)}>
          {payments.map((item) => (
            <option key={item.id} value={item.id}>
              {item.organization_name} · {item.payment_reference} · {formatMinor(item.unallocated_minor, item.currency, locale)}
            </option>
          ))}
        </select>
        {payment ? (
          <p className="text-sm font-semibold" dir="ltr">
            {formatMinor(payment.unallocated_minor, payment.currency, locale)}
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${prefix}-invoice`}>{m.invoice}</Label>
        <select id={`${prefix}-invoice`} name="invoiceId" required className={control} value={invoice?.id ?? ""} onChange={(event) => setInvoiceId(event.target.value)}>
          {!compatibleInvoices.length ? <option value="">{m.empty}</option> : null}
          {compatibleInvoices.map((item) => (
            <option key={item.id} value={item.id}>
              {item.organization_name} · {item.invoice_number} · {formatMinor(item.outstanding_minor, item.currency, locale)}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${prefix}-amount`}>{m.allocation}</Label>
        <MoneyInput
          key={`amount:${payment?.id ?? ""}:${invoice?.id ?? ""}:${suggested}`} id={`${prefix}-amount`} name="amountMinor" locale={locale}
          currency={payment?.currency} defaultMinor={suggested ? String(suggested) : undefined}
        />
      </div>
      <label className="flex min-h-11 items-start gap-3 rounded-md border border-[var(--client-line)] p-3 text-sm">
        <input key={`confirm:${payment?.id}:${invoice?.id}`} type="checkbox" name="confirmed" value="yes" required className="mt-0.5 size-5 accent-primary" />
        <span>{m.confirm}</span>
      </label>
      <button type="submit" disabled={pending || !payment || !invoice} className="admin-primary-cta min-h-11 w-full">
        {pending ? m.reconciling : m.reconcile}
      </button>
      <ActionStatus state={state} m={m} />
    </form>
  );
}

export function FinancePanel({
  locale,
  dashboard,
  m,
  identity,
  organizationQuery = "",
}: {
  locale: Locale;
  dashboard: AdminFinanceDashboard;
  m: AdminFinanceMessages;
  identity: { idempotencyKey: string; correlationId: string };
  organizationQuery?: string;
}) {
  const prefix = useId();
  const [filter, setFilter] = useState<FlowFilter>("all");
  const rows = useMemo(() => buildTriageRows(dashboard), [dashboard]);
  const visible = rows.filter((row) => filter === "all" || row.flow === filter);
  const defaultKey = visible[0]?.key ?? rows[0]?.key ?? null;
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const activeKey = selectedKey && visible.some((row) => row.key === selectedKey) ? selectedKey : selectedKey && rows.some((row) => row.key === selectedKey) ? selectedKey : defaultKey;
  const selected = rows.find((row) => row.key === activeKey) ?? null;

  const unallocated = dashboard.provider_payments.filter((item) => BigInt(item.unallocated_minor) > BigInt(0));
  const openInvoices = dashboard.provider_invoices.filter((item) => BigInt(item.outstanding_minor) > BigInt(0));
  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const today = casablancaDayKey(new Date(dashboard.as_of));
  const received = dashboard.payment_events.filter((item) => casablancaDayKey(new Date(item.received_at)) === today);
  const late = openInvoices.filter((item) => item.payment_status === "OVERDUE").length;
  const toVerify = dashboard.payment_intents.filter((item) => item.status === "PENDING_VERIFICATION").length;
  const q = organizationQuery;

  function operationLabel(kind: TriageKind) {
    if (kind === "payment") return m.opReconcile;
    if (kind === "invoice") return m.opPay;
    if (kind === "intent") return m.opIntent;
    return m.opSubscription;
  }

  function stateLabel(row: TriageRow) {
    if (row.kind === "payment") return m.stateReconcile;
    if (row.kind === "invoice") return m.statePay;
    if (row.kind === "intent") return m.stateVerify;
    return m.stateActivate;
  }

  function stateTone(row: TriageRow): "coral" | "peach" | "sky" | "violet" | "mint" {
    if (row.kind === "invoice" && row.item.payment_status === "OVERDUE") return "coral";
    if (row.kind === "invoice") return "peach";
    if (row.kind === "payment") return "sky";
    if (row.kind === "intent") return "peach";
    return "violet";
  }

  function amountOf(row: TriageRow) {
    if (row.kind === "payment") return formatMinor(row.item.unallocated_minor, row.item.currency, locale);
    if (row.kind === "invoice") return formatMinor(row.item.outstanding_minor, row.item.currency, locale);
    if (row.kind === "intent") return formatMinor(row.item.amount_minor, row.item.currency, locale);
    return "—";
  }

  function dueOf(row: TriageRow) {
    if (row.kind === "payment") return readableDate(row.item.paid_on, locale);
    if (row.kind === "invoice") return readableDate(row.item.due_on, locale);
    if (row.kind === "intent") return stamp(row.item.created_at, locale);
    return stamp(row.item.current_period_end ?? row.item.updated_at, locale);
  }

  return (
    <div id="finance-aujourdhui" className="client-stack scroll-mt-24">
      <WorkspaceFigures title={m.title} items={[
        { id: "received", label: m.kpiInflows, value: <bdi>{totalsByCurrency(received.map((item) => ({ minor: item.amount_minor, currency: item.currency })), locale)}</bdi>, note: received.length ? t(`${received.length} paiement${received.length > 1 ? "s" : ""}`, `${received.length} دفعات`) : t("Aucun paiement aujourd’hui", "لا دفعات اليوم"), tone: "mint", Icon: ArrowDownToLine },
        { id: "verify", label: t("Paiements clients à vérifier", "مدفوعات عملاء للتحقق"), value: toVerify, tone: "coral", Icon: UserCheck },
        { id: "providers", label: m.kpiProviders, value: <bdi>{totalsByCurrency(openInvoices.map((item) => ({ minor: item.outstanding_minor, currency: item.currency })), locale)}</bdi>, note: late ? t(`${late} facture${late > 1 ? "s" : ""} en retard`, `${late} فواتير متأخرة`) : t(`${openInvoices.length} factures`, `${openInvoices.length} فواتير`), tone: "peach", Icon: ReceiptText, href: `/${locale}/administration/finance/prestataires${q}` },
        { id: "match", label: m.kpiReconcile, value: unallocated.length, note: t("Reçus, sans facture associée", "مستلمة دون فاتورة مرتبطة"), tone: "violet", Icon: Scale },
      ]} />

      <section className="admin-org-layout" aria-label={m.summary}>
        <article className="client-card" id="paiements">
          <div id="abonnements" className="admin-table-tools">
            <div>
              <WorkspaceHeading id={`${prefix}-summary`} Icon={ListChecks} title={m.summary} detail={t(`${visible.length} ligne${visible.length > 1 ? "s" : ""}`, `عدد الأسطر: ${visible.length}`)} />
            </div>
            <div className="admin-finance-filters" role="group" aria-label={m.summary}>
              {(
                [
                  ["all", m.filterAll],
                  ["client", m.filterIn],
                  ["provider", m.filterOut],
                ] as const
              ).map(([value, label]) => (
                <button key={value} type="button" className={filter === value ? "admin-soft-cta" : "client-ghost-link"} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="admin-empty-card">
              <h3>{m.empty}</h3>
            </div>
          ) : (
            <PagedTable
              locale={locale}
              label={m.summary}
              className="client-space-table admin-org-table"
              head={
                <thead>
                  <tr>
                    <th>{m.organization}</th>
                    <th>{m.operation}</th>
                    <th>{m.status}</th>
                    <th>{m.amount}</th>
                    <th>{m.dueOn}</th>
                  </tr>
                </thead>
              }
              rows={visible.map((row) => {
                const selectedRow = activeKey === row.key;
                const name = row.item.organization_name;
                return (
                  <tr
                    key={row.key}
                    data-selected={selectedRow ? "true" : undefined}
                    data-kind={row.kind}
                    data-overdue={row.kind === "invoice" && row.item.payment_status === "OVERDUE" ? "true" : undefined}
                  >
                    <td>
                      <button type="button" className="admin-triage-select" aria-pressed={selectedRow} onClick={() => setSelectedKey(row.key)}>
                        <span className="client-doc-cell">
                          <span className="client-avatar" data-tone={stateTone(row)}>
                            {name.slice(0, 1)}
                          </span>
                          <span>
                            <strong>{name}</strong>
                            <small>
                              {row.kind === "payment"
                                ? row.item.payment_reference
                                : row.kind === "invoice"
                                  ? row.item.invoice_number
                                  : row.kind === "intent"
                                    ? row.item.gateway
                                    : row.item.plan_code ? localizeStatus(row.item.plan_code, locale) : "—"}
                            </small>
                          </span>
                        </span>
                      </button>
                    </td>
                    <td>{operationLabel(row.kind)}</td>
                    <td>
                      <span className="client-status-chip" data-tone={stateTone(row)}>
                        {stateLabel(row)}
                      </span>
                    </td>
                    <td dir="ltr">{amountOf(row)}</td>
                    <td dir="ltr">{dueOf(row)}</td>
                  </tr>
                );
              })}
            />
          )}
        </article>

        <aside className="client-card admin-treat-rail" aria-label={m.focusToday}>
          <WorkspaceHeading id={`${prefix}-focus`} Icon={Scale} tone="coral" title={m.focusToday} />
          {!selected ? (
            <>
              <p>{m.selectPrompt}</p>
              <p className="client-access-note">{m.selectLead}</p>
            </>
          ) : (
            <>
              <div className="admin-triage-selected">
                <strong>{selected.item.organization_name}</strong>
                <small>
                  {operationLabel(selected.kind)} · {stateLabel(selected)}
                </small>
                <Link href={`/${locale}/administration/entreprises/${selected.item.organization_id}${q}`} className="client-ghost-link">
                  {m.openEnterprise}
                </Link>
              </div>
              {selected.kind === "payment" || selected.kind === "invoice" ? (
                <ReconcileForm
                  key={selected.key}
                  locale={locale}
                  m={m}
                  identity={identity}
                  payments={unallocated}
                  invoices={openInvoices}
                  selectedPaymentId={selected.kind === "payment" ? selected.item.id : undefined}
                  selectedInvoiceId={selected.kind === "invoice" ? selected.item.id : undefined}
                />
              ) : (
                <p className="client-access-note">{selected.kind === "subscription" ? m.automatic : m.states.PENDING_VERIFICATION}</p>
              )}
            </>
          )}
        </aside>
      </section>

      <WorkspaceDisclosure id="historique" Icon={History} tone="mint" title={m.historyTitle} detail={t("Les derniers paiements des clients et leurs abonnements.", "آخر مدفوعات العملاء واشتراكاتهم.")}>
        <h3>{m.events}</h3>
        {dashboard.payment_events.length === 0 ? <p role="status">{m.empty}</p> : (
          <PagedTable
            locale={locale} pageSize={10} label={m.events}
            head={<thead><tr><th scope="col">{m.organization}</th><th scope="col">{m.amount}</th><th scope="col">{t("Reçu le", "تاريخ الاستلام")}</th></tr></thead>}
            rows={dashboard.payment_events.map((item) => (
              <tr key={item.id}><th scope="row">{item.organization_name}</th><td data-label={m.amount} dir="ltr">{formatMinor(item.amount_minor, item.currency, locale)}</td><td data-label={t("Reçu le", "تاريخ الاستلام")}>{stamp(item.received_at, locale)}</td></tr>
            ))}
          />
        )}
        <h3>{m.subscriptions}</h3>
        {dashboard.subscriptions.length === 0 ? <p role="status">{m.empty}</p> : (
          <PagedTable
            locale={locale} pageSize={10} label={m.subscriptions}
            head={<thead><tr><th scope="col">{m.organization}</th><th scope="col">{t("Abonnement", "الاشتراك")}</th><th scope="col">{m.status}</th><th scope="col">{t("Jusqu’au", "إلى غاية")}</th></tr></thead>}
            rows={dashboard.subscriptions.map((item) => (
              <tr key={item.id}>
                <th scope="row">{item.organization_name}</th>
                <td data-label={t("Abonnement", "الاشتراك")}>{item.plan_code ? localizeStatus(item.plan_code, locale) : "—"}</td>
                <td data-label={m.status}>{localizeStatus(item.status, locale)}</td>
                <td data-label={t("Jusqu’au", "إلى غاية")}>{item.current_period_end ? stamp(item.current_period_end, locale) : "—"}</td>
              </tr>
            ))}
          />
        )}
      </WorkspaceDisclosure>
    </div>
  );
}
