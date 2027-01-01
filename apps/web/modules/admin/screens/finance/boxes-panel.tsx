"use client";

import Link from "@/modules/shared/ui/intent-link";
import { Boxes,CalendarSync,PackagePlus,Sparkles,Wallet } from "lucide-react";
import type { AdminBoxesDashboard } from "@/modules/admin/data/boxes/model";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatMinor } from "@/modules/shared/lib/subscriptions/model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { MoneyInput } from "@/modules/shared/ui/money-input";
import { NameFields } from "@/modules/shared/ui/name-fields";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { BoxConfigurationApproval } from "./box-approval-panel";
import { activateBenefitAction,activateBoxAction,createBenefitAction,createBoxAction,ensureWalletAction,linkPlanBoxAction } from "./commerce-actions";
import { CommerceForm } from "./commerce-form";
import type { CommerceMessages } from "./commerce-messages";
import { OfferSlotsEditor } from "./offer-slots-editor";

const benefitTypes = ["SERVICE_UNIT", "CREDIT_SERVICE", "CONSULTATION", "REPORT", "PLATFORM_FEATURE", "PRIORITY", "QUOTA", "ACCESS_RIGHT", "SERVICE_SUBSIDY", "CUSTOM"];
const fulfillmentModes = ["SUBCONTRACTOR_POOL", "DIRECT_PROVIDER", "RFQ", "AUTOMATED_PLATFORM", "MATRICIA_INTERNAL", "VOLUME_POOL"];
const boxTypes = ["MULTI_LIBRARY", "SEMI_CUSTOM", "CUSTOM", "FIXED", "ENTERPRISE", "MULTI_USER"];
const isDraft = (status: string) => status === "DRAFT" || status === "UNDER_REVIEW";
/** Old Boxes name their parts SLOT_1, SLOT_2…; recent ones carry the subject typed by the author. */
export const slotName = (code: string, locale: Locale) => {
  const rank = /^SLOT_(\d+)$/u.exec(code)?.[1];
  return rank ? `${locale === "ar" ? "الجزء" : "Partie"} ${rank}` : localizeStatus(code, locale);
};
const statusTone = (status: string) => (status === "ACTIVE" ? "mint" : isDraft(status) ? "peach" : "sky");

/** Gold Master §12.3–12.7: a Box is one offer made of several services. Services, then the Box, then the plan that sells it. */
export function BoxesPanel({ locale, dashboard, m, auditOrganizationId, keys }: {
  locale: Locale; dashboard: AdminBoxesDashboard; m: CommerceMessages; auditOrganizationId: string | null; keys: Record<string, string>;
}) {
  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const name = (item: { name_fr: string; name_ar: string }) => (ar ? item.name_ar : item.name_fr);
  const credits = (value: string) => `${BigInt(value).toLocaleString(ar ? "ar-MA" : "fr-MA")} ${t("crédits", "رصيد")}`;
  const canWrite = dashboard.capabilities.can_write && Boolean(auditOrganizationId);
  const activeBoxes = dashboard.boxes.filter((item) => item.status === "ACTIVE");
  const boxName = (code: string, version: number) => {
    const box = dashboard.boxes.find((item) => item.code === code && item.version === version) ?? dashboard.boxes.find((item) => item.code === code);
    return box ? name(box) : localizeStatus(code, locale);
  };
  const wallets = auditOrganizationId ? dashboard.wallets.filter((wallet) => wallet.organization_id === auditOrganizationId) : [];
  const creditsHref = `/${locale}/administration/finance/credits${auditOrganizationId ? `?organizationId=${encodeURIComponent(auditOrganizationId)}` : ""}`;
  const form = { locale, m, auditOrganizationId: auditOrganizationId ?? "" };

  return (
    <div className="client-stack">
      <section id="liste" className="client-card scroll-mt-24" aria-labelledby="boxes-list-title">
        <WorkspaceHeading id="boxes-list-title" Icon={Boxes} title={t("Vos Boxes", "صناديقكم")} detail={t("Une Box réunit plusieurs services dans une seule offre.", "الصندوق يجمع عدة خدمات في عرض واحد.")} />
        {dashboard.boxes.length === 0 ? (
          <WorkspaceEmpty Icon={PackagePlus} title={t("Aucune Box pour l’instant", "لا صناديق حالياً")} detail={t("Composez la première à partir des tarifs de gros, ci-dessous.", "ركّبوا الأول من أسعار الجملة أدناه.")} />
        ) : (
          <ul className="ws-cards">
            {dashboard.boxes.map((item) => (
              <li key={item.id} className="client-card">
                <div className="ws-cards__head">
                  <h3>{name(item)}</h3>
                  <span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span>
                </div>
                <p className="ws-cards__price" dir="ltr">{credits(item.credit_budget)}</p>
                {item.needs_approval && isDraft(item.status) ? <p className="client-access-note">{m.needsApproval}</p> : null}
                <dl className="ws-lines">
                  <div><dt>{t("Type", "النوع")}</dt><dd>{localizeStatus(item.box_type, locale)}</dd></div>
                  <div><dt>{t("Coût attendu", "التكلفة المتوقعة")}</dt><dd dir="ltr">{formatMinor(item.cost_expected_minor, item.currency, locale)}</dd></div>
                  <div><dt>{t("Coût si tout est utilisé", "التكلفة عند استخدام الكل")}</dt><dd dir="ltr">{formatMinor(item.cost_full_minor, item.currency, locale)}</dd></div>
                  {item.slots.length ? <div><dt>{t("Contenu", "المحتوى")}</dt><dd>{item.slots.map((slot) => slotName(slot.slot_code, locale)).join(ar ? "، " : ", ")}</dd></div> : null}
                  <div><dt>{t("Version", "النسخة")}</dt><dd>{item.version}</dd></div>
                </dl>
                {canWrite && isDraft(item.status) ? (
                  <details className="ws-more">
                    <summary>{m.activateBox}</summary>
                    <CommerceForm {...form} action={activateBoxAction} keyValue={keys[item.id]!} submit={m.activateBox} extra={{ boxVersionId: item.id }}>
                      <WorkspaceField id={`box-approval-${item.id}`} label={t("Accord obtenu", "الموافقة")} hint={item.needs_approval ? t("Obligatoire : le coût dépasse la limite. Exemple : e-mail du 12 mars.", "إلزامي: التكلفة تتجاوز الحد.") : t("Facultatif.", "اختياري.")}>
                        <input id={`box-approval-${item.id}`} name="approvalReference" type="text" required={item.needs_approval} minLength={3} aria-describedby={`box-approval-${item.id}-hint`} />
                      </WorkspaceField>
                    </CommerceForm>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <WorkspaceDisclosure id="services" Icon={Sparkles} tone="coral" title={t("Services d’une Box", "خدمات الصندوق")} detail={dashboard.benefits.length ? t(`${dashboard.benefits.length} service${dashboard.benefits.length > 1 ? "s" : ""}, payé${dashboard.benefits.length > 1 ? "s" : ""} en crédits par le client.`, `${dashboard.benefits.length} خدمات يدفعها العميل بالأرصدة.`) : t("Aucun service encore : commencez ici.", "لا خدمات بعد: ابدؤوا هنا.")}>
        {dashboard.benefits.length ? (
          <PagedTable
            locale={locale} label={t("Services d’une Box", "خدمات الصندوق")}
            head={<thead><tr><th scope="col">{t("Service", "الخدمة")}</th><th scope="col">{t("Réalisé par", "ينجزها")}</th><th scope="col">{t("Prix pour le client", "السعر للعميل")}</th><th scope="col">{t("Coût", "التكلفة")}</th><th scope="col">{t("État", "الحالة")}</th></tr></thead>}
            rows={dashboard.benefits.map((item) => (
              <tr key={item.id}>
                <th scope="row">{name(item)}<small>{localizeStatus(item.benefit_type, locale)}</small></th>
                <td data-label={t("Réalisé par", "ينجزها")}>{localizeStatus(item.fulfillment_mode, locale)}</td>
                <td data-label={t("Prix pour le client", "السعر للعميل")} dir="ltr">{credits(item.credit_cost)}</td>
                <td data-label={t("Coût", "التكلفة")} dir="ltr">{formatMinor(item.internal_cost_minor, item.currency, locale)}</td>
                <td data-label={t("État", "الحالة")}>
                  <span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span>
                  {canWrite && isDraft(item.status) ? <CommerceForm {...form} soft action={activateBenefitAction} keyValue={keys[item.id]!} submit={t("Publier", "نشر")} extra={{ benefitVersionId: item.id }} /> : null}
                </td>
              </tr>
            ))}
          />
        ) : null}
        {canWrite ? (
          <details className="ws-more" open={dashboard.benefits.length === 0}>
            <summary>{m.createBenefit}</summary>
            <CommerceForm {...form} action={createBenefitAction} keyValue={keys.benefit!} submit={m.createBenefit} extra={{ effectiveFrom: dashboard.generated_at, currency: "MAD", cancellationRuleVersion: "CANCEL_V1" }}>
              <NameFields id="benefit-name" locale={locale} />
              <WorkspaceField id="benefit-desc-fr" label={m.descriptionFr}><input id="benefit-desc-fr" name="descriptionFr" type="text" required minLength={3} /></WorkspaceField>
              <WorkspaceField id="benefit-desc-ar" label={m.descriptionAr}><input id="benefit-desc-ar" name="descriptionAr" type="text" dir="rtl" lang="ar" required minLength={3} /></WorkspaceField>
              <Choice id="benefit-type" name="benefitType" label={m.type} values={benefitTypes} locale={locale} />
              <Choice id="benefit-mode" name="fulfillmentMode" label={t("Réalisé par", "ينجزها")} values={fulfillmentModes} locale={locale} />
              <WorkspaceField id="benefit-credits" label={t("Prix en crédits", "السعر بالأرصدة")}><input id="benefit-credits" name="creditCost" type="text" inputMode="numeric" pattern="[0-9]+" dir="ltr" required /></WorkspaceField>
              <WorkspaceField id="benefit-value" label={t("Valeur pour le client", "القيمة للعميل")} hint={t("Prix habituel du service.", "السعر المعتاد للخدمة.")}><MoneyInput id="benefit-value" name="referenceValueMinor" locale={locale} describedBy="benefit-value-hint" /></WorkspaceField>
              <WorkspaceField id="benefit-cost" label={t("Coût pour Matricia", "التكلفة على ماتريسيا")}><MoneyInput id="benefit-cost" name="internalCostMinor" locale={locale} /></WorkspaceField>
            </CommerceForm>
          </details>
        ) : null}
        <p className="ws-legal">
          <Link className="client-text-link" href={`/${locale}/administration/avantages/regles`}>{t("Règles d’accès aux services", "قواعد الوصول للخدمات")}</Link>{" · "}
          <Link className="client-text-link" href={`/${locale}/administration/avantages/livraisons`}>{t("Services à livrer", "خدمات للتسليم")}</Link>
        </p>
      </WorkspaceDisclosure>

      {canWrite ? (
        <WorkspaceDisclosure id="nouvelle-box" Icon={PackagePlus} title={t("Créer une Box service par service", "إنشاء صندوق خدمة بخدمة")} detail={t("Sans passer par les tarifs de gros. Même nom : nouvelle version.", "دون المرور بأسعار الجملة. نفس الاسم: نسخة جديدة.")}>
          <CommerceForm {...form} action={createBoxAction} keyValue={keys.box!} submit={t("Enregistrer la Box en brouillon", "حفظ الصندوق كمسودة")} extra={{ effectiveFrom: dashboard.generated_at, currency: "MAD" }}>
            <NameFields id="box-name" locale={locale} />
            <Choice id="box-type" name="boxType" label={m.boxType} values={boxTypes} locale={locale} />
            <WorkspaceField id="box-credits" label={t("Crédits inclus", "الأرصدة المضمنة")}><input id="box-credits" name="creditBudget" type="text" inputMode="numeric" pattern="[0-9]+" dir="ltr" required /></WorkspaceField>
            <WorkspaceField id="box-rollover" label={t("Crédits gardés, en mois", "مدة الاحتفاظ بالأرصدة بالأشهر")} hint={t("0 : les crédits non utilisés sont perdus.", "0: تضيع الأرصدة غير المستعملة.")}><input id="box-rollover" name="rolloverMonths" type="text" inputMode="numeric" pattern="[0-9]+" dir="ltr" defaultValue="0" required aria-describedby="box-rollover-hint" /></WorkspaceField>
            <WorkspaceField id="box-low" label={t("Coût bas", "التكلفة الدنيا")}><MoneyInput id="box-low" name="costLowMinor" locale={locale} /></WorkspaceField>
            <WorkspaceField id="box-expected" label={t("Coût attendu", "التكلفة المتوقعة")}><MoneyInput id="box-expected" name="costExpectedMinor" locale={locale} /></WorkspaceField>
            <WorkspaceField id="box-full" label={t("Coût si tout est utilisé", "التكلفة عند استخدام الكل")}><MoneyInput id="box-full" name="costFullMinor" locale={locale} /></WorkspaceField>
            <OfferSlotsEditor locale={locale} m={m} benefits={dashboard.benefits} />
          </CommerceForm>
        </WorkspaceDisclosure>
      ) : null}

      <WorkspaceDisclosure id="simulation" Icon={CalendarSync} tone="mint" title={t("Boxes vendues avec un abonnement", "صناديق تباع مع اشتراك")} detail={dashboard.plan_matrix.length ? t(`${dashboard.plan_matrix.length} abonnement${dashboard.plan_matrix.length > 1 ? "s" : ""} avec une Box.`, `${dashboard.plan_matrix.length} اشتراكات مع صندوق.`) : t("Aucune Box n’est encore liée à un abonnement.", "لا صندوق مرتبط باشتراك بعد.")}>
        {dashboard.plan_matrix.length ? (
          <ul className="ws-cards">
            {dashboard.plan_matrix.map((item) => (
              <li key={item.id} className="client-card">
                <div className="ws-cards__head"><h3>{t("Abonnement", "اشتراك")} {localizeStatus(item.plan_code, locale)}</h3><span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span></div>
                <p>{boxName(item.box_code, item.box_version)}</p>
                <BoxConfigurationApproval ruleId={item.id} locale={locale} />
              </li>
            ))}
          </ul>
        ) : null}
        {canWrite ? (
          dashboard.plans.length === 0 || activeBoxes.length === 0 ? (
            <p className="client-access-note">{t("Il faut un abonnement en vente et une Box publiée.", "يلزم اشتراك معروض وصندوق منشور.")} <Link className="client-text-link" href={`/${locale}/administration/finance/abonnements`}>{t("Voir les abonnements", "عرض الاشتراكات")}</Link></p>
          ) : (
            <CommerceForm {...form} action={linkPlanBoxAction} keyValue={keys.link!} submit={t("Lier la Box", "ربط الصندوق")} extra={{ effectiveFrom: dashboard.generated_at }}>
              <Choice id="link-plan" name="planVersionId" label={t("Abonnement", "الاشتراك")} values={dashboard.plans.map((item) => item.id)} labels={dashboard.plans.map((item) => `${localizeStatus(item.plan_code, locale)} · ${formatMinor(item.monthly_price_minor, item.currency, locale)}`)} locale={locale} />
              <Choice id="link-box" name="boxVersionId" label={t("Box", "الصندوق")} values={activeBoxes.map((item) => item.id)} labels={activeBoxes.map(name)} locale={locale} />
              <Choice id="link-rule" name="budgetRule" label={t("Le client doit-il tout utiliser ?", "هل يجب على العميل استخدام الكل؟")} values={["AT_MOST", "EXACT"]} labels={[t("Non, jusqu’au budget de crédits", "لا، في حدود ميزانية الأرصدة"), t("Oui, exactement le budget de crédits", "نعم، ميزانية الأرصدة بالضبط")]} locale={locale} />
            </CommerceForm>
          )
        ) : null}
      </WorkspaceDisclosure>

      {canWrite ? (
        <WorkspaceDisclosure id="compte" Icon={Wallet} tone="peach" title={t("Compte de crédits de l’entreprise choisie", "حساب أرصدة المؤسسة المختارة")} detail={wallets.length ? t("Le compte est ouvert.", "الحساب مفتوح.") : t("Pas encore de compte : ouvrez-le pour attribuer des crédits.", "لا حساب بعد: افتحوه لمنح الأرصدة.")}>
          {wallets.length ? (
            <dl className="ws-lines">{wallets.map((wallet) => <div key={wallet.wallet_id}><dt>{wallet.organization_name}</dt><dd dir="ltr">{credits(wallet.balance)}</dd></div>)}</dl>
          ) : (
            <CommerceForm {...form} action={ensureWalletAction} keyValue={keys.wallet!} submit={t("Ouvrir le compte", "فتح الحساب")} extra={{ organizationId: auditOrganizationId! }} />
          )}
          <p><Link className="client-text-link" href={creditsHref}>{t("Attribuer des crédits", "منح أرصدة")}</Link></p>
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}

function Choice({ id, name, label, values, labels, locale }: { id: string; name: string; label: string; values: readonly string[]; labels?: readonly string[] | undefined; locale: Locale }) {
  return (
    <WorkspaceField id={id} label={label}>
      <select id={id} name={name} required defaultValue="">
        <option value="" disabled>{locale === "ar" ? "اختاروا" : "Choisir"}</option>
        {values.map((value, index) => <option key={value} value={value}>{labels?.[index] ?? localizeStatus(value, locale)}</option>)}
      </select>
    </WorkspaceField>
  );
}
