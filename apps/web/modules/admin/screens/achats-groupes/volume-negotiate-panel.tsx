"use client";
import { useActionState,useId,useState } from "react";
import { Handshake,PackageOpen,PlusCircle,TrendingUp } from "lucide-react";
import { businessReference } from "@/modules/shared/lib/format/business-reference";
import { commerceIdle } from "@/modules/admin/screens/finance/commerce-state";
import { activateFrameworkPoolAction,createFrameworkAction } from "@/modules/admin/screens/finance/commerce-actions";
import { getCommerceMessages } from "@/modules/admin/screens/finance/commerce-messages";
import type { AdminVolumeDashboard } from "@/modules/admin/data/volume/model";
import { presentDateOnly } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatExactUnits,formatMinorExact } from "@/modules/shared/lib/volume-procurement/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { MoneyInput } from "@/modules/shared/ui/money-input";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

const UNITS = String.raw`(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?`;
const paymentModels = ["PAY_PER_USE", "PREPAID", "HYBRID"] as const;

function paymentModelLabel(value: string, locale: Locale) {
  if (value === "PAY_PER_USE") return locale === "ar" ? "دفع حسب الاستخدام" : "Paiement à l’usage";
  if (value === "PREPAID") return locale === "ar" ? "مسبق الدفع" : "Prépayé";
  if (value === "HYBRID") return locale === "ar" ? "مختلط" : "Mixte";
  return localizeStatus(value, locale);
}

export function VolumeNegotiatePanel({
  locale,
  dashboard,
  ownerOrganizationId,
  keys,
  providerOptions = [],
  serviceNames = {},
}: {
  locale: Locale;
  dashboard: AdminVolumeDashboard;
  ownerOrganizationId: string | null;
  providerOptions?: Array<{ id: string; name: string }>;
  keys: { negotiate: string; activate: string };
  serviceNames?: Record<string, string>;
}) {
  const m = getCommerceMessages(locale), id = useId();
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const [draftState, draftAction, drafting] = useActionState(createFrameworkAction, commerceIdle);
  const [poolState, poolAction, activating] = useActionState(activateFrameworkPoolAction, commerceIdle);
  const skus = dashboard.skus ?? [], agreements = dashboard.agreements ?? [], profitability = dashboard.profitability ?? [];
  const activatable = agreements.filter((item) => (item.status === "DRAFT" || item.status === "ACTIVE") && !item.pool_id);
  const canWrite = dashboard.capabilities.can_negotiate !== false && (Boolean(ownerOrganizationId) || providerOptions.length > 0) && skus.length > 0;
  const [skuId, setSkuId] = useState(skus[0]?.id ?? "");
  const currency = skus.find((item) => item.id === skuId)?.currency ?? "MAD";
  const canActivate = dashboard.capabilities.can_activate_pool !== false && activatable.length > 0;
  const feedback = (state: typeof draftState) =>
    state.status === "success" ? <p role="status">{m.success} {localizeStatus(state.outcome, locale)}</p> : state.status === "error" ? <p role="alert">{m.errors[state.reason]}</p> : null;
  const quantity = (name: string, label: string, options: { required?: boolean; value?: string; hint?: string } = {}) => (
    <WorkspaceField id={`${id}-${name}`} label={label} hint={options.hint}>
      <input id={`${id}-${name}`} name={name} type="text" inputMode="decimal" dir="ltr" pattern={UNITS} required={options.required ?? true} defaultValue={options.value} aria-describedby={options.hint ? `${id}-${name}-hint` : undefined} />
    </WorkspaceField>
  );
  return (
    <>
      <section id="accords" tabIndex={-1} className="client-card scroll-mt-24" aria-labelledby="volume-agreements">
        <WorkspaceHeading id="volume-agreements" Icon={Handshake} title={t("Accords négociés", "الاتفاقات المتفاوض عليها")} detail={t("Un accord activé ouvre un stock partagé.", "يفتح الاتفاق المفعل مخزونا مشتركا.")} />
        {agreements.length === 0 ? (
          <WorkspaceEmpty Icon={Handshake} title={t("Aucun accord", "لا اتفاق")} detail={t("Préparez un premier accord ci-dessous.", "حضروا أول اتفاق أدناه.")} />
        ) : (
          <div className="client-table-wrap" role="region" aria-label={m.agreements} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th scope="col">{t("Accord", "الاتفاق")}</th><th scope="col">{t("Service", "الخدمة")}</th><th scope="col">{t("Quantité prévue", "الكمية المتوقعة")}</th><th scope="col">{t("Paiement", "الدفع")}</th><th scope="col">{t("Jusqu’au", "إلى غاية")}</th><th scope="col">{t("État", "الحالة")}</th></tr></thead>
              <tbody>
                {agreements.map((item) => (
                  <tr key={item.id}>
                    <th scope="row"><bdi>{businessReference(item.agreement_code)}</bdi></th>
                    <td><bdi>{serviceNames[item.sku_code] ?? businessReference(item.sku_code)}</bdi></td>
                    <td>{item.forecast_units ? <bdi>{formatExactUnits(item.forecast_units, locale)}</bdi> : t("Non fixée", "غير محددة")}</td>
                    <td>{item.payment_model ? paymentModelLabel(item.payment_model, locale) : t("Non fixé", "غير محدد")}</td>
                    <td>{item.valid_to ? presentDateOnly(item.valid_to, locale) : t("Sans date de fin", "دون تاريخ نهاية")}</td>
                    <td><span className="client-status-chip">{localizeStatus(item.pool_status ?? item.status, locale)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {profitability.length ? (
        <section className="client-card" aria-labelledby="volume-profit">
          <WorkspaceHeading id="volume-profit" Icon={TrendingUp} tone="mint" title={t("Ce que l’achat groupé fait gagner", "ما يوفره الشراء الجماعي")} detail={t("Le coût payé, face au prix habituel des mêmes quantités.", "التكلفة المؤداة مقارنة بالسعر المعتاد لنفس الكميات.")} />
          <div className="client-table-wrap" role="region" aria-label={m.profitability} tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th scope="col">{t("Accord", "الاتفاق")}</th><th scope="col">{t("Consommé", "المستهلك")}</th><th scope="col">{t("Coût payé", "التكلفة المؤداة")}</th><th scope="col">{t("Prix habituel", "السعر المعتاد")}</th></tr></thead>
              <tbody>
                {profitability.map((item) => (
                  <tr key={`${item.agreement_code}-${item.sku_code}`}>
                    <th scope="row"><bdi>{businessReference(item.agreement_code)}</bdi><small className="ws-cell-note"><bdi>{serviceNames[item.sku_code] ?? businessReference(item.sku_code)}</bdi></small></th>
                    <td><bdi>{formatExactUnits(item.consumed_units, locale)}</bdi></td>
                    <td><bdi>{formatMinorExact(item.consumed_cost_minor, item.currency, locale)}</bdi></td>
                    <td><bdi>{formatMinorExact(item.reference_cost_minor, item.currency, locale)}</bdi></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      {canActivate ? (
        <WorkspaceDisclosure id="activer" Icon={PackageOpen} tone="mint" title={m.activatePool} detail={t(`${activatable.length} accord(s) prêt(s) à être activé(s).`, `${activatable.length} اتفاق جاهز للتفعيل.`)} open>
          <form action={poolAction} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="idempotencyKey" value={keys.activate} />
            <WorkspaceField id={`${id}-agreement`} label={t("Accord", "الاتفاق")} wide>
              <select id={`${id}-agreement`} name="agreementId" required>{activatable.map((item) => <option key={item.id} value={item.id}>{businessReference(item.agreement_code)} · {localizeStatus(item.status, locale)}</option>)}</select>
            </WorkspaceField>
            {quantity("contractedUnits", t("Quantité du stock", "كمية المخزون"), { required: false, hint: t("Vide : la quantité prévue à l’accord.", "فارغة: الكمية المتوقعة في الاتفاق.") })}
            {quantity("lowStockThresholdUnits", t("Prévenir quand il reste", "التنبيه عندما يبقى"), { value: "0" })}
            <WorkspaceField id={`${id}-ttl`} label={t("Durée d’une réservation (heures)", "مدة الحجز (ساعات)")}>
              <input id={`${id}-ttl`} name="reservationTtlHours" type="number" min={1} step={1} required defaultValue="168" />
            </WorkspaceField>
            <WorkspaceField id={`${id}-provider`} label={t("Sous-traitant engagé (facultatif)", "المقاول الملتزم (اختياري)")}>
              <select id={`${id}-provider`} name="providerOrganizationId" defaultValue="">
                <option value="">{t("Aucun pour l’instant", "لا أحد حاليا")}</option>
                {providerOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </WorkspaceField>
            {quantity("providerCapacityUnits", t("Quantité qu’il assure", "الكمية التي يضمنها"), { required: false })}
            <WorkspaceField id={`${id}-pool-price`} label={t("Son prix par unité", "سعره للوحدة")}>
              <MoneyInput id={`${id}-pool-price`} name="unitPriceMinor" locale={locale} required={false} />
            </WorkspaceField>
            <div className="ws-form__foot">
              <button type="submit" className="client-cta" disabled={activating}>{activating ? m.processing : m.activatePool}</button>
              {feedback(poolState)}
            </div>
          </form>
        </WorkspaceDisclosure>
      ) : null}
      {canWrite ? (
        <WorkspaceDisclosure id="negotiate" Icon={PlusCircle} title={t("Préparer un accord", "تحضير اتفاق")} detail={t("Un brouillon : rien n’est engagé avant l’activation.", "مسودة: لا التزام قبل التفعيل.")} open={agreements.length === 0}>
          <form action={draftAction} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="idempotencyKey" value={keys.negotiate} />
            {ownerOrganizationId ? <input type="hidden" name="ownerOrganizationId" value={ownerOrganizationId} /> : (
              <WorkspaceField id={`${id}-owner`} label={t("Entreprise qui porte l’accord", "المؤسسة صاحبة الاتفاق")} wide>
                <select id={`${id}-owner`} name="ownerOrganizationId" required defaultValue="">
                  <option value="" disabled>{t("Choisir une entreprise", "اختاروا مؤسسة")}</option>
                  {providerOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </WorkspaceField>
            )}
            <WorkspaceField id={`${id}-sku`} label={t("Service acheté", "الخدمة المشتراة")}>
              <select id={`${id}-sku`} name="skuId" required value={skuId} onChange={(event) => setSkuId(event.target.value)}>{skus.map((item) => <option key={item.id} value={item.id}>{serviceNames[item.code] ?? businessReference(item.code)}</option>)}</select>
            </WorkspaceField>
            <WorkspaceField id={`${id}-code`} label={t("Référence de l’accord", "مرجع الاتفاق")} hint={t("Exemple : PHOTO-2027", "مثال: PHOTO-2027")}>
              <input id={`${id}-code`} name="agreementCode" type="text" dir="ltr" required minLength={3} aria-describedby={`${id}-code-hint`} />
            </WorkspaceField>
            <WorkspaceField id={`${id}-from`} label={t("Du", "من")}><input id={`${id}-from`} name="validFrom" type="date" required /></WorkspaceField>
            <WorkspaceField id={`${id}-to`} label={t("Au", "إلى")}><input id={`${id}-to`} name="validTo" type="date" required /></WorkspaceField>
            {quantity("forecastUnits", t("Quantité prévue", "الكمية المتوقعة"))}
            {quantity("minimumCommitmentUnits", t("Quantité minimum à acheter", "أدنى كمية للشراء"), { value: "0" })}
            {quantity("maximumUnits", t("Quantité maximum", "أقصى كمية"))}
            <WorkspaceField id={`${id}-model`} label={t("Mode de paiement", "طريقة الدفع")}>
              <select id={`${id}-model`} name="paymentModel" required>{paymentModels.map((model) => <option key={model} value={model}>{paymentModelLabel(model, locale)}</option>)}</select>
            </WorkspaceField>
            <WorkspaceField id={`${id}-price`} label={t("Prix par unité", "السعر للوحدة")}>
              <MoneyInput key={currency} id={`${id}-price`} name="unitPriceMinor" locale={locale} currency={currency} />
            </WorkspaceField>
            <input type="hidden" name="currency" value={currency} />
            <div className="ws-form__foot">
              <button type="submit" className="client-cta" disabled={drafting}>{drafting ? m.processing : t("Enregistrer le brouillon", "حفظ المسودة")}</button>
              {feedback(draftState)}
            </div>
          </form>
        </WorkspaceDisclosure>
      ) : null}
    </>
  );
}
