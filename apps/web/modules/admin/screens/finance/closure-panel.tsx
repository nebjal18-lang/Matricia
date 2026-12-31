"use client";

import type { AdminClosureDashboard } from "@/modules/admin/data/closure/model";
import { presentDateOnly } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMinor } from "@/modules/shared/lib/subscriptions/model";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { issueStatementAction } from "./commerce-actions";
import { CommerceForm } from "./commerce-form";
import type { CommerceMessages } from "./commerce-messages";

/** Late commission invoices, commissions not yet put on a statement, statements already issued. */
export function ClosurePanel({ locale, dashboard, m, keyValue }: { locale: Locale; dashboard: AdminClosureDashboard; m: CommerceMessages; keyValue: string }) {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const blocking = dashboard.overdue_invoices.some((item) => item.blocks_new_opportunities);
  const currencies = [...new Set(dashboard.unstatemented.map((item) => item.currency))];
  const company = t("Sous-traitant", "المقاول"), amount = t("Montant", "المبلغ");
  return (
    <div className="client-stack">
      <h3>{m.overdue}</h3>
      {blocking ? <p className="client-access-note">{m.overdueHint}</p> : null}
      {dashboard.overdue_invoices.length === 0 ? <p>{t("Aucune facture en retard.", "لا فواتير متأخرة.")}</p> : (
        <PagedTable
          locale={locale} pageSize={10} label={m.overdue}
          head={<thead><tr><th scope="col">{company}</th><th scope="col">{t("Facture", "الفاتورة")}</th><th scope="col">{t("À payer avant le", "تاريخ الاستحقاق")}</th><th scope="col">{m.outstanding}</th></tr></thead>}
          rows={dashboard.overdue_invoices.map((item) => (
            <tr key={item.id}>
              <th scope="row">{item.organization_name}{item.blocks_new_opportunities ? <small>{m.overdueBlocksNew}</small> : null}</th>
              <td data-label={t("Facture", "الفاتورة")}><bdi>{item.invoice_number}</bdi></td>
              <td data-label={t("À payer avant le", "تاريخ الاستحقاق")}>{presentDateOnly(item.due_on, locale)}</td>
              <td data-label={m.outstanding} dir="ltr">{formatMinor(item.outstanding_minor, item.currency, locale)}</td>
            </tr>
          ))}
        />
      )}
      <h3>{t("Commissions à mettre sur un relevé", "عمولات لإدراجها في كشف")}</h3>
      {dashboard.unstatemented.length === 0 ? <p>{t("Tout est déjà sur un relevé.", "الكل مدرج في كشف.")}</p> : (
        <PagedTable
          locale={locale} pageSize={10} label={m.unstatemented}
          head={<thead><tr><th scope="col">{company}</th><th scope="col">{t("Opérations", "العمليات")}</th><th scope="col">{amount}</th></tr></thead>}
          rows={dashboard.unstatemented.map((item) => (
            <tr key={`${item.provider_organization_id}-${item.currency}`}><th scope="row">{item.organization_name}</th><td data-label={t("Opérations", "العمليات")}>{item.event_count}</td><td data-label={amount} dir="ltr">{formatMinor(item.total_minor, item.currency, locale)}</td></tr>
          ))}
        />
      )}
      {dashboard.capabilities.can_issue_statement && dashboard.unstatemented.length > 0 ? (
        <details className="ws-more">
          <summary>{m.issueStatement}</summary>
          <CommerceForm action={issueStatementAction} keyValue={keyValue} locale={locale} auditOrganizationId="" m={m} submit={m.issueStatement} extra={currencies.length === 1 ? { currency: currencies[0]! } : undefined}>
            <WorkspaceField id="statement-company" label={company}>
              <select id="statement-company" name="providerOrganizationId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{dashboard.unstatemented.map((item) => <option key={`${item.provider_organization_id}-${item.currency}`} value={item.provider_organization_id}>{item.organization_name} · {formatMinor(item.total_minor, item.currency, locale)}</option>)}</select>
            </WorkspaceField>
            {currencies.length > 1 ? <WorkspaceField id="statement-currency" label={m.currency}><select id="statement-currency" name="currency" required>{currencies.map((item) => <option key={item} value={item}>{item}</option>)}</select></WorkspaceField> : null}
            <WorkspaceField id="statement-number" label={m.statementNumber}><input id="statement-number" name="statementNumber" type="text" required minLength={3} dir="ltr" /></WorkspaceField>
            <WorkspaceField id="statement-start" label={m.periodStart}><input id="statement-start" name="periodStart" type="date" required /></WorkspaceField>
            <WorkspaceField id="statement-end" label={m.periodEnd}><input id="statement-end" name="periodEnd" type="date" required /></WorkspaceField>
          </CommerceForm>
        </details>
      ) : null}
      <h3>{m.statements}</h3>
      {dashboard.statements.length === 0 ? <p>{t("Aucun relevé émis.", "لا كشوف صادرة.")}</p> : (
        <PagedTable
          locale={locale} pageSize={10} label={m.statements}
          head={<thead><tr><th scope="col">{company}</th><th scope="col">{t("Relevé", "الكشف")}</th><th scope="col">{amount}</th><th scope="col">{t("État", "الحالة")}</th></tr></thead>}
          rows={dashboard.statements.map((item) => (
            <tr key={item.id}><th scope="row">{item.organization_name}</th><td data-label={t("Relevé", "الكشف")}><bdi>{item.statement_number}</bdi></td><td data-label={amount} dir="ltr">{formatMinor(item.total_minor, item.currency, locale)}</td><td data-label={t("État", "الحالة")}><span className="client-status-chip" data-tone={item.invoiced ? "mint" : "peach"}>{item.invoiced ? m.invoiced : localizeStatus("ISSUED", locale)}</span></td></tr>
          ))}
        />
      )}
    </div>
  );
}
