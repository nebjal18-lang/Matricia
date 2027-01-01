"use client";

import type { AdminPnlDashboard } from "@/modules/admin/data/pnl/model";
import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { presentDateOnly,presentOrgName } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { beneficiaryCodeLabel } from "@/modules/franchise/screens/gouvernance/governance-labels";
import { basisPointsToPercent } from "@/modules/shared/lib/format/percent";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMinor } from "@/modules/shared/lib/subscriptions/model";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { closePnlAction } from "./commerce-actions";
import { CommerceForm } from "./commerce-form";
import type { CommerceMessages } from "./commerce-messages";

const LIBRARIES: Record<string, { fr: string; ar: string }> = {
  ACC: { fr: "Comptabilité", ar: "المحاسبة" }, COM: { fr: "Communication", ar: "التواصل" }, IT: { fr: "Informatique", ar: "المعلوميات" },
};

/** Result of each library, book by book, and the closing of a period. */
export function PnlPanel({ locale, dashboard, m, keyValue }: { locale: Locale; dashboard: AdminPnlDashboard; m: CommerceMessages; keyValue: string }) {
  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const openBooks = dashboard.books.filter((item) => item.status === "OPEN");
  const library = (code: string) => (LIBRARIES[code] ? t(LIBRARIES[code].fr, LIBRARIES[code].ar) : localizeStatus(code, locale));
  const book = (item: AdminPnlDashboard["books"][number]) => `${library(item.library_code)} · ${presentOrgName(item.organization_name, locale)}`;
  return (
    <div className="client-stack">
      {dashboard.books.length === 0 ? <p>{t("Aucun livre ouvert : il s’ouvre avec le premier franchisé d’une bibliothèque.", "لا سجل مفتوح: يُفتح مع أول صاحب امتياز لمكتبة.")}</p> : (
        <PagedList
          className="ws-cards" pageSize={6} locale={locale} label={m.pnl}
          items={dashboard.books.map((item) => (
            <li key={item.id} className="client-card">
              <div className="ws-cards__head"><h3>{book(item)}</h3><span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span></div>
              {item.latest_closure ? (
                <>
                  <p className="ws-cards__price" dir="ltr">{formatMinor(item.latest_closure.distributable_profit_minor, item.currency, locale)}</p>
                  <dl className="ws-lines">
                    <div><dt>{t("Période", "الفترة")}</dt><dd>{presentDateOnly(item.latest_closure.period_start, locale)} – {presentDateOnly(item.latest_closure.period_end, locale)}</dd></div>
                    <div><dt>{m.revenueLabel}</dt><dd dir="ltr">{formatMinor(item.latest_closure.gross_revenue_ex_tax_minor, item.currency, locale)}</dd></div>
                    <div><dt>{m.costs}</dt><dd dir="ltr">{formatMinor(item.latest_closure.costs_and_refunds_minor, item.currency, locale)}</dd></div>
                    {item.allocations.map((share) => <div key={share.beneficiary_code}><dt>{beneficiaryCodeLabel(share.beneficiary_code, locale)} · {basisPointsToPercent(share.share_bps)} %</dt><dd dir="ltr">{formatMinor(share.amount_minor, item.currency, locale)}</dd></div>)}
                  </dl>
                </>
              ) : <p>{t("Aucune période clôturée.", "لا فترة مقفلة.")}</p>}
            </li>
          ))}
        />
      )}
      {dashboard.capabilities.can_close && openBooks.length > 0 ? (
        <details className="ws-more">
          <summary>{m.closePeriod}</summary>
          <CommerceForm action={closePnlAction} keyValue={keyValue} locale={locale} auditOrganizationId="" m={m} submit={m.closePeriod}>
            <WorkspaceField id="pnl-book" label={t("Bibliothèque et franchisé", "المكتبة وصاحب الامتياز")}>
              <select id="pnl-book" name="bookId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{openBooks.map((item) => <option key={item.id} value={item.id}>{book(item)}</option>)}</select>
            </WorkspaceField>
            <WorkspaceField id="pnl-rule" label={t("Règle de partage", "قاعدة التقاسم")}>
              <select id="pnl-rule" name="ruleVersionId" required defaultValue=""><option value="" disabled>{t("Choisir", "اختاروا")}</option>{dashboard.rules.map((rule) => <option key={rule.id} value={rule.id}>{rule.franchise_type === "IT" ? t("Informatique", "المعلوميات") : t("Autres bibliothèques", "مكتبات أخرى")} · {[rule.franchisee_share_bps, rule.neoxa_share_bps, rule.asma_share_bps].map(basisPointsToPercent).join(" / ")} · {t("version", "نسخة")} {rule.version}</option>)}</select>
            </WorkspaceField>
            <WorkspaceField id="pnl-start" label={m.periodStart}><input id="pnl-start" name="periodStart" type="date" required /></WorkspaceField>
            <WorkspaceField id="pnl-end" label={m.periodEnd}><input id="pnl-end" name="periodEnd" type="date" required /></WorkspaceField>
            <WorkspaceField id="pnl-cutoff" label={t("Écritures prises en compte jusqu’au", "القيود المحتسبة إلى غاية")} hint={t("Vide : jusqu’à maintenant.", "فارغ: إلى الآن.")}><input id="pnl-cutoff" name="entryCutoffAt" type="datetime-local" aria-describedby="pnl-cutoff-hint" /></WorkspaceField>
            <WorkspaceField id="pnl-reason" label={t("Motif", "السبب")} hint={t("10 caractères au moins.", "10 أحرف على الأقل.")}><input id="pnl-reason" name="reason" type="text" required minLength={10} aria-describedby="pnl-reason-hint" /></WorkspaceField>
          </CommerceForm>
        </details>
      ) : null}
    </div>
  );
}
