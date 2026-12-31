"use client";

import { useState } from "react";
import { BadgePercent,Coins,PackagePlus,SlidersHorizontal } from "lucide-react";
import type { AdminBoxesDashboard } from "@/modules/admin/data/boxes/model";
import type { AdminCommerceCatalog } from "@/modules/admin/data/catalog/model";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { basisPointsToPercent } from "@/modules/shared/lib/format/percent";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMinor } from "@/modules/shared/lib/subscriptions/model";
import { MoneyInput } from "@/modules/shared/ui/money-input";
import { NameFields } from "@/modules/shared/ui/name-fields";
import { PercentInput } from "@/modules/shared/ui/percent-input";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import {
activateCreditPackAction,activateCreditPromotionAction,activatePlatformParameterAction,createCreditPackAction,createCreditPromotionAction,
createPlatformParameterAction,grantCreditPromotionAction,
} from "./commerce-actions";
import { CommerceForm } from "./commerce-form";
import type { CommerceMessages } from "./commerce-messages";

const statusTone = (status: string) => (status === "ACTIVE" ? "mint" : status === "DRAFT" ? "peach" : "sky");
const MARGIN = "BOX_PLATFORM_MARGIN_BPS";
const settings: Record<string, { fr: string; ar: string; unitFr: string; unitAr: string }> = {
  DOCUMENT_EXPIRY_WARNING_DAYS: { fr: "Alerte avant la fin d’un document", ar: "تنبيه قبل انتهاء وثيقة", unitFr: "jours", unitAr: "أيام" },
  VOLUME_RESERVATION_DEFAULT_TTL_HOURS: { fr: "Durée d’une réservation d’achat groupé", ar: "مدة حجز الشراء الجماعي", unitFr: "heures", unitAr: "ساعات" },
  CREDIT_PROMOTION_MAX_BONUS: { fr: "Crédits offerts au maximum par promotion", ar: "أقصى أرصدة مهداة لكل عرض", unitFr: "crédits", unitAr: "أرصدة" },
  [MARGIN]: { fr: "Marge de Matricia sur les Boxes", ar: "هامش ماتريسيا على الصناديق", unitFr: "%", unitAr: "٪" },
};

/** Credit packs on sale, promotions and the few settings that rule them. */
export function CommerceCatalogPanel({ locale, catalog, wallets, m, auditOrganizationId, keys }: {
  locale: Locale; catalog: AdminCommerceCatalog; wallets: AdminBoxesDashboard["wallets"]; m: CommerceMessages; auditOrganizationId: string | null; keys: Record<string, string>;
}) {
  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const name = (item: { name_fr: string; name_ar: string }) => (ar ? item.name_ar : item.name_fr);
  const canWrite = catalog.capabilities.can_write && Boolean(auditOrganizationId);
  const form = { locale, m, auditOrganizationId: auditOrganizationId ?? "" };
  const activePromotions = catalog.promotions.filter((item) => item.status === "ACTIVE");
  const clientWallets = wallets.filter((item) => item.wallet_type === "CLIENT");
  const settingLabel = (key: string) => (settings[key] ? t(settings[key].fr, settings[key].ar) : localizeStatus(key, locale));
  const settingValue = (key: string, value: string) => (key === MARGIN ? `${basisPointsToPercent(Number(value))} %` : `${value} ${settings[key] ? t(settings[key].unitFr, settings[key].unitAr) : ""}`.trim());

  return (
    <div className="client-stack">
      <section id="packs" className="client-card scroll-mt-24" aria-labelledby="packs-title">
        <WorkspaceHeading id="packs-title" Icon={Coins} title={t("Packs de crédits", "حزم الأرصدة")} detail={t("Les clients les achètent en plus de leur abonnement.", "يشتريها العملاء إضافة إلى اشتراكهم.")} />
        {catalog.packs.length === 0 ? <WorkspaceEmpty Icon={PackagePlus} title={t("Aucun pack en vente", "لا حزم معروضة")} detail={t("Créez-en un ci-dessous.", "أنشئوا واحدة أدناه.")} /> : (
          <ul className="ws-cards">
            {catalog.packs.map((item) => (
              <li key={item.id} className="client-card">
                <div className="ws-cards__head"><h3>{name(item)}</h3><span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span></div>
                <p className="ws-cards__price" dir="ltr">{formatMinor(item.price_minor, item.currency, locale)}</p>
                <dl className="ws-lines">
                  <div><dt>{t("Crédits", "الأرصدة")}</dt><dd>{item.quantity}</dd></div>
                  <div><dt>{t("À utiliser sous", "تُستعمل خلال")}</dt><dd>{item.validity_days} {t("jours", "يوماً")}</dd></div>
                  <div><dt>{t("Version", "النسخة")}</dt><dd>{item.version}</dd></div>
                </dl>
                {canWrite && item.status === "DRAFT" ? <CommerceForm {...form} soft action={activateCreditPackAction} keyValue={keys[item.id]!} submit={t("Mettre en vente", "عرض للبيع")} extra={{ packVersionId: item.id }} /> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {canWrite ? (
        <WorkspaceDisclosure id="nouveau-pack" Icon={PackagePlus} title={m.createPack} detail={t("Même nom : nouvelle version, l’ancien prix reste sur les achats passés.", "نفس الاسم: نسخة جديدة، ويبقى السعر القديم على المشتريات السابقة.")}>
          <CommerceForm {...form} action={createCreditPackAction} keyValue={keys.pack!} submit={t("Enregistrer le brouillon", "حفظ المسودة")} extra={{ currency: "MAD" }}>
            <NameFields id="pack-name" locale={locale} />
            <WorkspaceField id="pack-quantity" label={t("Nombre de crédits", "عدد الأرصدة")}><input id="pack-quantity" name="quantity" type="text" inputMode="numeric" pattern="[1-9][0-9]*" dir="ltr" required /></WorkspaceField>
            <WorkspaceField id="pack-price" label={t("Prix du pack", "سعر الحزمة")}><MoneyInput id="pack-price" name="priceMinor" locale={locale} /></WorkspaceField>
            <WorkspaceField id="pack-days" label={t("À utiliser sous (jours)", "تُستعمل خلال (أيام)")}><input id="pack-days" name="validityDays" type="number" min={1} max={3660} dir="ltr" defaultValue={365} required /></WorkspaceField>
          </CommerceForm>
        </WorkspaceDisclosure>
      ) : null}

      <WorkspaceDisclosure id="promotions" Icon={BadgePercent} tone="coral" title={t("Promotions", "العروض")} detail={activePromotions.length ? t(`${activePromotions.length} en cours : crédits offerts.`, `${activePromotions.length} سارية: أرصدة مهداة.`) : t("Aucune promotion en cours.", "لا عروض سارية.")}>
        {catalog.promotions.length ? (
          <ul className="ws-cards">
            {catalog.promotions.map((item) => (
              <li key={item.id} className="client-card">
                <div className="ws-cards__head"><h3>{name(item)}</h3><span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span></div>
                <dl className="ws-lines">
                  <div><dt>{t("Crédits offerts", "أرصدة مهداة")}</dt><dd>{item.bonus_credits}</dd></div>
                  <div><dt>{t("À utiliser sous", "تُستعمل خلال")}</dt><dd>{item.validity_days} {t("jours", "يوماً")}</dd></div>
                  <div><dt>{t("Dates", "التواريخ")}</dt><dd>{formatCivilDay(item.effective_from.slice(0, 10), locale)}{item.effective_until ? ` ${t("au", "إلى")} ${formatCivilDay(item.effective_until.slice(0, 10), locale)}` : ""}</dd></div>
                </dl>
                {canWrite && item.status === "DRAFT" ? (
                  <details className="ws-more"><summary>{m.activatePromotion}</summary>
                    <CommerceForm {...form} action={activateCreditPromotionAction} keyValue={keys[item.id]!} submit={m.activatePromotion} extra={{ promotionVersionId: item.id }}>
                      <WorkspaceField id={`promo-approval-${item.id}`} label={t("Accord obtenu", "الموافقة")} hint={t("Exemple : e-mail du 12 mars.", "مثال: بريد 12 مارس.")}><input id={`promo-approval-${item.id}`} name="approvalReference" type="text" required minLength={3} aria-describedby={`promo-approval-${item.id}-hint`} /></WorkspaceField>
                    </CommerceForm>
                  </details>
                ) : null}
                {canWrite && item.status === "ACTIVE" && clientWallets.length ? (
                  <details className="ws-more"><summary>{t("Offrir à un client", "إهداء لعميل")}</summary>
                    <GrantPromotion {...form} promotionId={item.id} wallets={clientWallets} keyValue={keys[item.id]!} />
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {canWrite ? (
          <details className="ws-more" open={catalog.promotions.length === 0}>
            <summary>{m.createPromotion}</summary>
            <CommerceForm {...form} action={createCreditPromotionAction} keyValue={keys.promotion!} submit={t("Enregistrer le brouillon", "حفظ المسودة")}>
              <NameFields id="promotion-name" locale={locale} />
              <WorkspaceField id="promotion-bonus" label={t("Crédits offerts", "أرصدة مهداة")}><input id="promotion-bonus" name="bonusCredits" type="text" inputMode="numeric" pattern="[1-9][0-9]*" dir="ltr" required /></WorkspaceField>
              <WorkspaceField id="promotion-days" label={t("À utiliser sous (jours)", "تُستعمل خلال (أيام)")}><input id="promotion-days" name="validityDays" type="number" min={1} max={3660} dir="ltr" defaultValue={90} required /></WorkspaceField>
              <WorkspaceField id="promotion-from" label={m.effectiveFrom}><input id="promotion-from" name="effectiveFrom" type="date" required /></WorkspaceField>
              <WorkspaceField id="promotion-until" label={m.effectiveUntil} hint={t("Facultatif.", "اختياري.")}><input id="promotion-until" name="effectiveUntil" type="date" aria-describedby="promotion-until-hint" /></WorkspaceField>
            </CommerceForm>
          </details>
        ) : null}
      </WorkspaceDisclosure>

      <WorkspaceDisclosure id="reglages" Icon={SlidersHorizontal} tone="mint" title={t("Réglages", "الإعدادات")} detail={t("Durées, limites et marge utilisées par la plateforme.", "المدد والحدود والهامش المعتمدة في المنصة.")}>
        {catalog.parameters.length ? (
          <ul className="ws-cards">
            {catalog.parameters.map((item) => (
              <li key={item.id} className="client-card">
                <div className="ws-cards__head"><h3>{settingLabel(item.parameter_key)}</h3><span className="client-status-chip" data-tone={statusTone(item.status)}>{localizeStatus(item.status, locale)}</span></div>
                <p className="ws-cards__price">{settingValue(item.parameter_key, item.value_integer)}</p>
                <p>{item.change_reason}</p>
                {canWrite && item.status === "DRAFT" ? <CommerceForm {...form} soft action={activatePlatformParameterAction} keyValue={keys[item.id]!} submit={t("Appliquer", "تطبيق")} extra={{ parameterVersionId: item.id }} /> : null}
              </li>
            ))}
          </ul>
        ) : <p>{t("Aucun réglage changé : les valeurs d’origine s’appliquent.", "لم يتغير أي إعداد: تُطبق القيم الأصلية.")}</p>}
        {canWrite ? (
          <details className="ws-more"><summary>{t("Changer un réglage", "تغيير إعداد")}</summary>
            <CommerceForm {...form} action={createPlatformParameterAction} keyValue={keys.parameter!} submit={t("Enregistrer le brouillon", "حفظ المسودة")}>
              <SettingFields locale={locale} label={settingLabel} />
              <WorkspaceField id="setting-reason" label={t("Pourquoi ce changement ?", "لماذا هذا التغيير؟")} hint={t("10 caractères au moins.", "10 أحرف على الأقل.")} wide><input id="setting-reason" name="changeReason" type="text" required minLength={10} aria-describedby="setting-reason-hint" /></WorkspaceField>
            </CommerceForm>
          </details>
        ) : null}
      </WorkspaceDisclosure>
    </div>
  );
}

function SettingFields({ locale, label }: { locale: Locale; label: (key: string) => string }) {
  const ar = locale === "ar", [key, setKey] = useState("");
  const setting = settings[key];
  return (
    <>
      <WorkspaceField id="setting-key" label={ar ? "الإعداد" : "Réglage"}>
        <select id="setting-key" name="parameterKey" required value={key} onChange={(event) => setKey(event.target.value)}>
          <option value="" disabled>{ar ? "اختاروا" : "Choisir"}</option>
          {Object.keys(settings).map((item) => <option key={item} value={item}>{label(item)}</option>)}
        </select>
      </WorkspaceField>
      <WorkspaceField id="setting-value" label={setting && key !== MARGIN ? `${ar ? "القيمة" : "Valeur"} (${ar ? setting.unitAr : setting.unitFr})` : ar ? "القيمة" : "Valeur"}>
        {key === MARGIN
          ? <PercentInput id="setting-value" name="valueInteger" basisPoints={1500} locale={locale} />
          : <input id="setting-value" name="valueInteger" type="text" inputMode="numeric" pattern="[1-9][0-9]*" dir="ltr" required />}
      </WorkspaceField>
    </>
  );
}

function GrantPromotion({ promotionId, wallets, keyValue, locale, m, auditOrganizationId }: { promotionId: string; wallets: AdminBoxesDashboard["wallets"]; keyValue: string; locale: Locale; m: CommerceMessages; auditOrganizationId: string }) {
  const [walletId, setWalletId] = useState(""), id = `promo-client-${promotionId}`;
  const organizationId = wallets.find((item) => item.wallet_id === walletId)?.organization_id ?? "";
  return (
    <CommerceForm locale={locale} m={m} auditOrganizationId={auditOrganizationId} action={grantCreditPromotionAction} keyValue={keyValue} submit={locale === "ar" ? "طلب الإهداء" : "Demander l’ajout"} extra={{ promotionVersionId: promotionId, organizationId }}>
      <WorkspaceField id={id} label={locale === "ar" ? "العميل" : "Client"} hint={locale === "ar" ? "يؤكده شخص مالي آخر." : "Une autre personne de la finance confirme."}>
        <select id={id} name="walletId" required value={walletId} aria-describedby={`${id}-hint`} onChange={(event) => setWalletId(event.target.value)}>
          <option value="" disabled>{locale === "ar" ? "اختاروا" : "Choisir"}</option>
          {wallets.map((item) => <option key={item.wallet_id} value={item.wallet_id}>{item.organization_name}</option>)}
        </select>
      </WorkspaceField>
    </CommerceForm>
  );
}
