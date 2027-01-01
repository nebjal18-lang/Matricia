"use client";
import { useActionState,useId,type ReactNode } from "react";
import { Boxes,CheckCircle2,PackageCheck,PackageMinus,TriangleAlert,Users } from "lucide-react";
import { businessReference } from "@/modules/shared/lib/format/business-reference";
import { presentDateTime } from "@/modules/admin/data/spaces/present-space-row";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import type { AdminVolumeDashboard } from "@/modules/admin/data/volume/model";
import { formatExactUnits,formatMinorExact } from "@/modules/shared/lib/volume-procurement/model";
import { remainingExactUnits } from "@/modules/shared/lib/volume-procurement/exact";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { allocateAction,consumeAction } from "./actions";
import type { Messages } from "./messages";
import { idle } from "./state";

type Props = { locale: "fr" | "ar"; dashboard: AdminVolumeDashboard; m: Messages; keys: { allocate: string; consume: string }; serviceNames?: Record<string, string> };
const UNITS = String.raw`(?:0|[1-9][0-9]*)(?:\.[0-9]{1,6})?`;

function volumeStatus(status: string, locale: "fr" | "ar") {
  if (status === "LOW_STOCK") return locale === "ar" ? "مخزون منخفض" : "Stock bas";
  return localizeStatus(status, locale);
}

export function AdminVolumePanel({ locale, dashboard, m, keys, serviceNames = {} }: Props) {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const units = (value: string) => <bdi>{formatExactUnits(value, locale)}</bdi>;
  const { summary } = dashboard;
  const open = dashboard.reservations.filter((item) => item.status === "RESERVED");
  const consumable = dashboard.allocations.filter((item) => remainingExactUnits(item.allocated_units, item.consumed_units) !== "0");
  return (
    <>
      <WorkspaceFigures title={m.title} items={[
        { id: "pools", label: m.pools, value: <bdi>{summary.pool_count}</bdi>, note: t(`${summary.active_pool_count} actif(s)`, `${summary.active_pool_count} نشط`), tone: "violet", Icon: Boxes, href: "#stocks" },
        { id: "low", label: m.lowStock, value: <bdi>{summary.low_stock_count}</bdi>, tone: summary.low_stock_count > 0 ? "coral" : "mint", Icon: TriangleAlert, href: "#stocks" },
        { id: "open", label: t("Réservations ouvertes", "حجوزات مفتوحة"), value: <bdi>{summary.open_reservation_count}</bdi>, tone: "peach", Icon: PackageCheck, href: "#reservations" },
        { id: "members", label: t("Clients", "العملاء"), value: <bdi>{summary.client_count}</bdi>, note: t(`${summary.provider_count} sous-traitant(s)`, `${summary.provider_count} من المقاولين`), tone: "mint", Icon: Users },
      ]} />
      <section id="stocks" tabIndex={-1} className="client-card scroll-mt-24" aria-labelledby="volume-pools">
        <WorkspaceHeading id="volume-pools" Icon={Boxes} title={m.pools} detail={t("Ce qui reste disponible, service par service.", "ما تبقى متاحا، خدمة بخدمة.")} />
        {dashboard.pools.length === 0 ? (
          <WorkspaceEmpty Icon={Boxes} title={t("Aucun stock ouvert", "لا مخزون مفتوح")} detail={t("Préparez un accord, puis activez-le : son stock apparaîtra ici.", "حضروا اتفاقا ثم فعلوه: سيظهر مخزونه هنا.")} />
        ) : (
            <PagedTable locale={locale} label={m.pools} pageSize={10}
              head={<thead><tr><th scope="col">{t("Service", "الخدمة")}</th><th scope="col">{t("Prévu", "المتعاقد")}</th><th scope="col">{m.available}</th><th scope="col">{m.reserved}</th><th scope="col">{m.consumed}</th><th scope="col">{t("Jusqu’au", "إلى غاية")}</th><th scope="col">{t("État", "الحالة")}</th></tr></thead>}
              rows={dashboard.pools.map((pool) => (
                <tr key={pool.id}>
                  <th scope="row"><bdi>{serviceNames[pool.sku_code] ?? businessReference(pool.sku_code)}</bdi><small className="ws-cell-note">{t("Accord", "اتفاق")} <bdi>{businessReference(pool.agreement_code)}</bdi></small></th>
                  <td>{units(pool.contracted_units)}</td>
                  <td>{units(pool.available_units)}</td>
                  <td>{units(pool.reserved_units)}</td>
                  <td>{units(pool.consumed_units)}</td>
                  <td>{presentDateTime(pool.window_end, locale)}</td>
                  <td><span className="client-status-chip" data-tone={pool.status === "LOW_STOCK" ? "peach" : "mint"}>{volumeStatus(pool.status, locale)}</span></td>
                </tr>
              ))} />
        )}
      </section>
      <section id="reservations" tabIndex={-1} className="client-card scroll-mt-24" aria-labelledby="volume-reservations">
        <WorkspaceHeading id="volume-reservations" Icon={PackageCheck} tone="peach" title={t("Réservations", "الحجوزات")} detail={t("Les quantités mises de côté pour des clients.", "الكميات المحجوزة للعملاء.")} />
        {dashboard.reservations.length === 0 ? <p>{t("Aucune réservation en cours.", "لا حجز جار.")}</p> : (
            <PagedTable locale={locale} label={m.reservations} pageSize={10}
              head={<thead><tr><th scope="col">{t("Service", "الخدمة")}</th><th scope="col">{m.reserved}</th><th scope="col">{t("Confié", "المسند")}</th><th scope="col">{m.consumed}</th><th scope="col">{t("Expire le", "ينتهي في")}</th><th scope="col">{t("État", "الحالة")}</th></tr></thead>}
              rows={dashboard.reservations.map((item) => {
                const pool = dashboard.pools.find((row) => row.id === item.pool_id);
                return (
                  <tr key={item.id}>
                    <th scope="row"><bdi>{pool ? (serviceNames[pool.sku_code] ?? businessReference(pool.sku_code)) : reference(item.id)}</bdi><small className="ws-cell-note">{t("Réservation", "حجز")} <bdi>{reference(item.id)}</bdi></small></th>
                    <td>{units(item.reserved_units)}</td>
                    <td>{units(item.allocated_units)}</td>
                    <td>{units(item.consumed_units)}</td>
                    <td>{presentDateTime(item.expires_at, locale)}</td>
                    <td><span className="client-status-chip">{volumeStatus(item.status, locale)}</span></td>
                  </tr>
                );
              })} />
        )}
      </section>
      <WorkspaceDisclosure id="allocation" Icon={CheckCircle2} tone="mint" title={t("Confier une réservation à un sous-traitant", "إسناد حجز إلى مقاول")} detail={open.length ? t(`${open.length} réservation(s) à confier.`, `${open.length} حجز للإسناد.`) : t("Rien à confier pour le moment.", "لا شيء للإسناد حاليا.")}>
        {open.length === 0 || dashboard.commitments.length === 0 ? <p>{t("Il faut une réservation ouverte et un sous-traitant engagé.", "يلزم حجز مفتوح ومقاول ملتزم.")}</p> : (
          <CommandForm action={allocateAction} locale={locale} keyValue={keys.allocate} m={m} submit={t("Confier", "إسناد")}>
            {(id) => (
              <>
                <WorkspaceField id={`${id}-reservation`} label={m.reservation}>
                  <select id={`${id}-reservation`} name="reservationId" required>{open.map((item) => <option key={item.id} value={item.id}>{reference(item.id)} · {m.remaining} {formatExactUnits(remainingExactUnits(item.reserved_units, item.allocated_units), locale)}</option>)}</select>
                </WorkspaceField>
                <WorkspaceField id={`${id}-commitment`} label={t("Sous-traitant engagé", "المقاول الملتزم")}>
                  <select id={`${id}-commitment`} name="providerCommitmentId" required>
                    {dashboard.commitments.map((item) => <option key={item.id} value={item.id}>{reference(item.id)} · {m.remaining} {formatExactUnits(item.remaining_units, locale)} · {m.quality} {new Intl.NumberFormat(locale === "ar" ? "ar-MA" : "fr-MA", { style: "percent", maximumFractionDigits: 0 }).format(item.quality_score_basis_points / 10000)} · {formatMinorExact(item.unit_price_minor, item.currency, locale)}</option>)}
                  </select>
                </WorkspaceField>
              </>
            )}
          </CommandForm>
        )}
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="consommation" Icon={PackageMinus} tone="coral" title={m.consumption} detail={consumable.length ? t(`${consumable.length} quantité(s) confiée(s) à consommer.`, `${consumable.length} كمية مسندة للاستهلاك.`) : t("Rien à consommer pour le moment.", "لا شيء للاستهلاك حاليا.")}>
        {consumable.length === 0 ? <p>{t("Confiez d’abord une réservation à un sous-traitant.", "أسندوا أولا حجزا إلى مقاول.")}</p> : (
          <CommandForm action={consumeAction} locale={locale} keyValue={keys.consume} m={m} submit={t("Enregistrer", "حفظ")}>
            {(id) => (
              <WorkspaceField id={`${id}-allocation`} label={t("Quantité confiée", "الكمية المسندة")}>
                <select id={`${id}-allocation`} name="allocationId" required>{consumable.map((item) => <option key={item.id} value={item.id}>{m.reservation} {reference(item.reservation_id)} · {m.remaining} {formatExactUnits(remainingExactUnits(item.allocated_units, item.consumed_units), locale)} · {formatMinorExact(item.unit_price_minor, item.currency, locale)}</option>)}</select>
              </WorkspaceField>
            )}
          </CommandForm>
        )}
      </WorkspaceDisclosure>
    </>
  );
}

function reference(value: string) {
  return value.slice(-6).toUpperCase();
}

function CommandForm({ action: command, locale, keyValue, m, submit, children }: { action: typeof allocateAction; locale: "fr" | "ar"; keyValue: string; m: Messages; submit: string; children: (id: string) => ReactNode }) {
  const [state, action, pending] = useActionState(command, idle);
  const id = useId();
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      {children(id)}
      <WorkspaceField id={`${id}-units`} label={locale === "ar" ? "الكمية" : "Quantité"}>
        <input id={`${id}-units`} name="units" type="text" inputMode="decimal" dir="ltr" pattern={UNITS} required />
      </WorkspaceField>
      <div className="ws-form__foot">
        <button type="submit" className="client-cta" disabled={pending}>{submit}</button>
        {state.status === "idle" ? null : (
          <p role={state.status === "error" ? "alert" : "status"}>
            {state.status === "success" ? m.success : state.reason === "VALIDATION" ? m.validation : state.reason === "FORBIDDEN" ? m.forbidden : m.unavailable}
          </p>
        )}
      </div>
    </form>
  );
}
