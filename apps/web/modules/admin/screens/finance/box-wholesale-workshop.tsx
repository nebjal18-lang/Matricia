"use client";

import { useMemo,useState } from "react";
import type { WholesaleCatalog,WholesaleOffer } from "@/modules/admin/data/wholesale/model";
import { applyMarginBps,sumWholesaleCosts } from "@/modules/admin/data/wholesale/margin";
import { basisPointsToPercent } from "@/modules/shared/lib/format/percent";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatMinor } from "@/modules/shared/lib/subscriptions/model";
import { NameFields } from "@/modules/shared/ui/name-fields";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { createBoxFromWholesaleAction } from "./commerce-actions";
import { CommerceForm } from "./commerce-form";
import type { CommerceMessages } from "./commerce-messages";

const fold = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").toLowerCase();

/** Every word typed must appear in the service, its category or its provider. */
export function matchesOffer(offer: WholesaleOffer, query: string): boolean {
  const words = fold(query).split(/\s+/u).filter(Boolean);
  if (words.length === 0) return true;
  const target = fold([offer.service_name_fr, offer.service_name_ar, offer.category_name_fr, offer.category_name_ar, offer.provider_name].join(" "));
  return words.every((word) => target.includes(word));
}

/** Choose services at wholesale price, see the cost and the proposed price, save the Box as a draft. */
export function BoxWholesaleWorkshop({ locale, catalog, auditOrganizationId, m, createKey }: {
  locale: Locale; catalog: WholesaleCatalog; auditOrganizationId: string | null; m: CommerceMessages; createKey: string;
}) {
  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState(""), [category, setCategory] = useState("");
  const offers = catalog.offers;
  const categories = useMemo(() => [...new Map(offers.map((offer) => [offer.category_code, ar ? offer.category_name_ar : offer.category_name_fr])).entries()].sort((a, b) => a[1].localeCompare(b[1], locale)), [ar, locale, offers]);
  const visible = useMemo(() => offers.filter((offer) => (!category || offer.category_code === category) && matchesOffer(offer, query)), [category, offers, query]);
  const selected = offers.filter((offer) => chosen.has(offer.commitment_id));
  const cost = sumWholesaleCosts(selected.map((offer) => offer.wholesale_unit_price_minor));
  const proposed = applyMarginBps(cost, catalog.margin_bps);
  const currency = selected[0]?.currency ?? "MAD";
  const service = (offer: WholesaleOffer) => (ar ? offer.service_name_ar : offer.service_name_fr);
  const toggle = (id: string) => setChosen((current) => { const next = new Set(current); if (!next.delete(id)) next.add(id); return next; });
  const payload = JSON.stringify(selected.map((offer) => ({
    commitment_id: offer.commitment_id, category_code: offer.category_code, sku_code: offer.sku_code, wholesale_unit_price_minor: offer.wholesale_unit_price_minor,
    provider_organization_id: offer.provider_organization_id, service_name_fr: offer.service_name_fr, service_name_ar: offer.service_name_ar,
  })));

  if (offers.length === 0) return <p role="status" className="client-access-note">{t("Aucun tarif de gros en cours dans cette région.", "لا أسعار جملة سارية في هذه المنطقة.")}</p>;
  return (
    <div className="client-stack">
      <div className="ws-form">
        <WorkspaceField id="wholesale-search" label={t("Chercher un service", "البحث عن خدمة")}><input id="wholesale-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></WorkspaceField>
        <WorkspaceField id="wholesale-category" label={t("Métier", "المجال")}>
          <select id="wholesale-category" value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">{t("Tous", "الكل")}</option>
            {categories.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </WorkspaceField>
      </div>
      {visible.length === 0 ? <p role="status">{t("Aucun service ne correspond.", "لا خدمة مطابقة.")}</p> : (
        <PagedTable
          key={`${query}|${category}`} locale={locale} pageSize={10} label={t("Services au tarif de gros", "خدمات بسعر الجملة")}
          head={<thead><tr><th scope="col">{t("Service", "الخدمة")}</th><th scope="col">{t("Sous-traitant", "المقاول")}</th><th scope="col">{t("Prix de gros", "سعر الجملة")}</th><th scope="col">{t("Prix proposé", "السعر المقترح")}</th><th scope="col">{t("Encore disponibles", "المتبقي")}</th></tr></thead>}
          rows={visible.map((offer) => (
            <tr key={offer.commitment_id} data-selected={chosen.has(offer.commitment_id) || undefined}>
              <th scope="row"><label className="ws-check"><input type="checkbox" checked={chosen.has(offer.commitment_id)} onChange={() => toggle(offer.commitment_id)} /><span>{service(offer)}<small>{ar ? offer.category_name_ar : offer.category_name_fr}</small></span></label></th>
              <td data-label={t("Sous-traitant", "المقاول")}>{offer.provider_name}{offer.franchise_name ? <small>{offer.franchise_name}</small> : null}</td>
              <td data-label={t("Prix de gros", "سعر الجملة")} dir="ltr">{formatMinor(offer.wholesale_unit_price_minor, offer.currency, locale)}</td>
              <td data-label={t("Prix proposé", "السعر المقترح")} dir="ltr">{formatMinor(offer.proposed_pack_price_minor, offer.currency, locale)}</td>
              <td data-label={t("Encore disponibles", "المتبقي")}><bdi>{offer.remaining_units}</bdi> {t("sur", "من")} <bdi>{offer.capacity_units}</bdi></td>
            </tr>
          ))}
        />
      )}

      <section id="box-compose" className="ws-panel" aria-labelledby="box-compose-title">
        <h3 id="box-compose-title">{t("Votre Box", "صندوقكم")}</h3>
        {selected.length === 0 ? <p role="status">{t("Cochez les services à mettre dans la Box.", "حددوا الخدمات التي توضع في الصندوق.")}</p> : (
          <>
            <ul className="ws-lines">
              {selected.map((offer) => <li key={offer.commitment_id}><span>{service(offer)} · {offer.provider_name}</span><button type="button" className="client-text-link" aria-label={`${t("Retirer", "إزالة")} ${service(offer)}`} onClick={() => toggle(offer.commitment_id)}>{t("Retirer", "إزالة")}</button></li>)}
            </ul>
            <dl className="ws-lines" aria-live="polite">
              <div><dt>{t("Coût de gros", "تكلفة الجملة")}</dt><dd dir="ltr">{formatMinor(cost.toString(), currency, locale)}</dd></div>
              <div><dt>{t(`Prix proposé (marge ${basisPointsToPercent(catalog.margin_bps)} %)`, `السعر المقترح (هامش ${basisPointsToPercent(catalog.margin_bps)}٪)`)}</dt><dd dir="ltr"><strong>{formatMinor(proposed.toString(), currency, locale)}</strong></dd></div>
            </dl>
            {auditOrganizationId ? (
              <CommerceForm
                action={createBoxFromWholesaleAction} keyValue={createKey} locale={locale} auditOrganizationId={auditOrganizationId} m={m} submit={t("Enregistrer la Box en brouillon", "حفظ الصندوق كمسودة")}
                extra={{ territoryCode: catalog.territory_code, marginBps: String(catalog.margin_bps), subject: query, offersJson: payload, currency, wholesaleTotalMinor: cost.toString(), proposedTotalMinor: proposed.toString() }}
              >
                <NameFields id="wholesale-box" locale={locale} />
                <WorkspaceField id="wholesale-credits" label={t("Crédits inclus", "الأرصدة المضمنة")} hint={t("0 si la Box ne contient pas de crédits.", "0 إذا كان الصندوق بلا أرصدة.")}><input id="wholesale-credits" name="creditBudget" type="text" inputMode="numeric" pattern="[0-9]+" dir="ltr" defaultValue="0" required aria-describedby="wholesale-credits-hint" /></WorkspaceField>
              </CommerceForm>
            ) : <p className="client-access-note">{t("Choisissez l’entreprise en haut de la page pour enregistrer.", "اختاروا المؤسسة في أعلى الصفحة للحفظ.")}</p>}
          </>
        )}
      </section>
    </div>
  );
}
