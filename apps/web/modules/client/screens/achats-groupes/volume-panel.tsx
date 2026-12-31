"use client";

import Link from "@/modules/shared/ui/intent-link";
import { Bookmark,CheckCircle2,Handshake,PackageOpen,Undo2,Users } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import { useActionState,useId,type ReactNode } from "react";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Label } from "@/modules/shared/ui/label";
import { Textarea } from "@/modules/shared/ui/textarea";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { hasExactUnits,sumExactUnits } from "@/modules/shared/lib/volume-procurement/exact";
import { formatExactUnits,formatMinorExact,type VolumeDashboard } from "@/modules/shared/lib/volume-procurement/model";
import { allocateProviderUnits,consumeServiceUnits,reserveServiceUnits,type VolumeActionState } from "./actions";
import type { VolumeMessages } from "./messages";

const idle: VolumeActionState = { status: "idle" };
const control = "min-h-11 w-full rounded-md border bg-background px-3 text-base";

export function VolumePanel({ dashboard: sourceDashboard, locale, m, keys }: { dashboard: VolumeDashboard; locale: Locale; m: VolumeMessages; keys: [string, string, string] }) {
  const prefix = useId();
  const [reserveState, reserveAction, reservePending] = useActionState(reserveServiceUnits, idle);
  const [allocateState, allocateAction, allocatePending] = useActionState(allocateProviderUnits, idle);
  const [consumeState, consumeAction, consumePending] = useActionState(consumeServiceUnits, idle);
  const serverCapabilities = sourceDashboard.capabilities ?? { canReserve: true, canAllocate: false, canConsume: false };
  const dashboard = { ...sourceDashboard, capabilities: { ...serverCapabilities, canConsume: serverCapabilities.canConsume && sourceDashboard.allocations.length > 0 } };
  const total = (field: "availableUnits" | "reservedUnits" | "committedUnits" | "consumedUnits" | "releasedUnits") => sumExactUnits(dashboard.pools.map((pool) => pool[field]));
  const noPoolAccess = dashboard.pools.length === 0 && !dashboard.capabilities.canReserve && !dashboard.capabilities.canAllocate && !dashboard.capabilities.canConsume;
  const poolsEmpty = dashboard.pools.length === 0;

  // Reserving needs an open group with units left: without one the form could only be sent empty.
  const canReserve = Boolean(dashboard.capabilities.canReserve && dashboard.organizationId && dashboard.pools.some((pool) => pool.status !== "EXHAUSTED" && hasExactUnits(pool.availableUnits)));
  const canAct = canReserve || dashboard.capabilities.canAllocate || dashboard.capabilities.canConsume;

  if (noPoolAccess) return <WorkspaceEmpty Icon={Users} title={m.accessLimited} />;
  const ar = locale === "ar";

  return (
    <div className="client-stack">
      {poolsEmpty ? (
        <WorkspaceEmpty Icon={PackageOpen} title={m.empty} detail={ar ? "تتفاوض ماتريسيا على سعر واحد لعدة مؤسسات. يظهر العرض هنا عند فتحه." : "Matricia négocie un prix pour plusieurs entreprises à la fois. L’offre apparaît ici dès son ouverture."}>
          <Link href={`/${locale}/besoin`} className="client-cta">{ar ? "وصف احتياج" : "Décrire un besoin"}</Link>
        </WorkspaceEmpty>
      ) : (
        <>
          <WorkspaceFigures title={m.totals ?? ""} items={[
            { id: "available", label: m.available ?? "", value: <bdi>{formatExactUnits(total("availableUnits"), locale)}</bdi>, tone: "mint", Icon: PackageOpen },
            { id: "reserved", label: m.reserved ?? "", value: <bdi>{formatExactUnits(total("reservedUnits"), locale)}</bdi>, tone: "peach", Icon: Bookmark },
            { id: "committed", label: m.committed ?? "", value: <bdi>{formatExactUnits(total("committedUnits"), locale)}</bdi>, tone: "violet", Icon: Handshake },
            { id: "consumed", label: m.consumed ?? "", value: <bdi>{formatExactUnits(total("consumedUnits"), locale)}</bdi>, tone: "violet", Icon: CheckCircle2 },
            { id: "released", label: m.released ?? "", value: <bdi>{formatExactUnits(total("releasedUnits"), locale)}</bdi>, tone: "coral", Icon: Undo2 },
          ]} />
          <section className="client-card" aria-labelledby={`${prefix}-pools`}>
            <WorkspaceHeading id={`${prefix}-pools`} Icon={Users} title={m.pools ?? ""} />
            <ul className="ws-cards">
              {dashboard.pools.map((pool, index) => (
                <li key={pool.id}>
                  <div className="ws-cards__head"><h3>{ar ? `مجموعة ${index + 1}` : `Groupe ${index + 1}`}</h3><span className="client-status-chip" data-tone="violet">{workflowStatusLabel(pool.status, locale)}</span></div>
                  <dl className="ws-lines">
                    <Metric label={m.contracted ?? ""} value={formatExactUnits(pool.contractedUnits, locale)} />
                    <Metric label={m.available ?? ""} value={formatExactUnits(pool.availableUnits, locale)} />
                    <Metric label={m.reserved ?? ""} value={formatExactUnits(pool.reservedUnits, locale)} />
                    <Metric label={m.consumed ?? ""} value={formatExactUnits(pool.consumedUnits, locale)} />
                    <Metric label={m.windowEnd ?? ""} value={formatDateCasablanca(pool.windowEnd, locale)} />
                  </dl>
                </li>
              ))}
            </ul>
          </section>
          <section className="client-card" aria-labelledby={`${prefix}-reservations`}>
            <WorkspaceHeading id={`${prefix}-reservations`} Icon={Bookmark} tone="peach" title={m.reservations ?? ""} {...(dashboard.reservations.length ? {} : { detail: ar ? "لا حجز بعد." : "Aucune réservation pour le moment." })} />
            {dashboard.reservations.length ? (
              <ul className="client-feed">
                {dashboard.reservations.map((reservation) => (
                  <li key={reservation.id}><span><strong>{reservation.benefitReference}</strong><small><bdi>{formatExactUnits(reservation.consumedUnits, locale)}/{formatExactUnits(reservation.reservedUnits, locale)}</bdi></small></span><span className="client-status-chip" data-tone="sky">{workflowStatusLabel(reservation.status, locale)}</span></li>
                ))}
              </ul>
            ) : null}
          </section>
        </>
      )}

      {dashboard.capabilities.canAllocate ? (
        <>
          <section className="client-card" aria-labelledby={`${prefix}-commitments`}>
            <WorkspaceHeading id={`${prefix}-commitments`} Icon={Handshake} title={m.commitments ?? ""} {...(dashboard.commitments.length ? {} : { detail: m.empty ?? "" })} />
            {dashboard.commitments.length ? (
              <ul className="ws-cards">
                {dashboard.commitments.map((commitment, index) => (
                  <li key={commitment.id}>
                    <div className="ws-cards__head"><h3>{ar ? `التزام ${index + 1}` : `Engagement ${index + 1}`}</h3><span className="client-status-chip" data-tone="violet">{workflowStatusLabel(commitment.status, locale)}</span></div>
                    <dl className="ws-lines">
                      <Metric label={m.capacity ?? ""} value={formatExactUnits(commitment.capacityUnits, locale)} />
                      <Metric label={m.remaining ?? ""} value={formatExactUnits(commitment.remainingUnits, locale)} />
                      <Metric label={m.committed ?? ""} value={formatExactUnits(commitment.committedUnits, locale)} />
                      <Metric label={m.consumed ?? ""} value={formatExactUnits(commitment.consumedUnits, locale)} />
                    </dl>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
          <section className="client-card" aria-labelledby={`${prefix}-allocations`}>
            <WorkspaceHeading id={`${prefix}-allocations`} Icon={Users} tone="peach" title={m.allocations ?? ""} {...(dashboard.allocations.length ? {} : { detail: m.empty ?? "" })} />
            {dashboard.allocations.length ? (
              <ul className="client-feed">
                {dashboard.allocations.map((allocation) => <li key={allocation.id}><span><strong><bdi>{formatExactUnits(allocation.allocatedUnits, locale)}</bdi></strong><small><bdi dir="ltr">{formatMinorExact(allocation.unitPriceMinor, allocation.currency, locale)}</bdi></small></span></li>)}
              </ul>
            ) : null}
          </section>
        </>
      ) : null}

      {canAct ? (
      <section className="client-stack" aria-label={m.commands}>
          {canReserve && dashboard.organizationId ? (
            <Command title={m.reserve}>
              <form action={reserveAction} className="ws-form">
                <Hidden locale={locale} keyValue={keys[0]} organizationId={dashboard.organizationId} />
                <Select
                  id={`${prefix}-pool`}
                  label={m.pool}
                  name="poolId"
                  values={dashboard.pools
                    .filter((pool) => pool.status !== "EXHAUSTED" && hasExactUnits(pool.availableUnits))
                    .map((pool) => [pool.id, `${workflowStatusLabel(pool.status, locale)} · ${formatExactUnits(pool.availableUnits, locale)}`])}
                />
                <Text id={`${prefix}-benefit`} label={m.benefit} name="benefitReference" />
                <Text id={`${prefix}-units`} label={m.units} name="units" />
                <Field id={`${prefix}-expiry`} label={m.expires}>
                  <Input id={`${prefix}-expiry`} name="expiresAt" type="datetime-local" required className={control} />
                </Field>
                <Submit pending={reservePending} label={m.reserve} m={m} />
                <Feedback state={reserveState} m={m} />
              </form>
            </Command>
          ) : null}
          {dashboard.capabilities.canAllocate ? (
            <Command title={m.allocate}>
              <form action={allocateAction} className="ws-form">
                <Hidden locale={locale} keyValue={keys[1]} />
                <Select
                  id={`${prefix}-reservation`}
                  label={m.reservation}
                  name="reservationId"
                  values={dashboard.reservations.filter((reservation) => reservation.status === "RESERVED").map((reservation) => [reservation.id, reservation.benefitReference])}
                />
                <Select
                  id={`${prefix}-commitment`}
                  label={m.commitment}
                  name="providerCommitmentId"
                  values={dashboard.commitments
                    .filter((commitment) => hasExactUnits(commitment.remainingUnits))
                    .map((commitment) => [commitment.id, `${workflowStatusLabel(commitment.status, locale)} · ${formatExactUnits(commitment.remainingUnits, locale)}`])}
                />
                <Text id={`${prefix}-allocated-units`} label={m.units} name="units" />
                <Field id={`${prefix}-rule`} label={m.rule}>
                  <Textarea id={`${prefix}-rule`} name="ruleSnapshot" defaultValue="{}" required dir="ltr" />
                </Field>
                <Submit pending={allocatePending} label={m.allocate} m={m} />
                <Feedback state={allocateState} m={m} />
              </form>
            </Command>
          ) : null}
          {dashboard.capabilities.canConsume ? (
            <Command title={m.consume}>
              <form action={consumeAction} className="ws-form">
                <Hidden locale={locale} keyValue={keys[2]} />
                <Select
                  id={`${prefix}-consume-reservation`}
                  label={m.reservation}
                  name="reservationId"
                  values={dashboard.reservations
                    .filter((reservation) => ["COMMITTED", "PARTIALLY_CONSUMED"].includes(reservation.status))
                    .map((reservation) => [reservation.id, reservation.benefitReference])}
                />
                <Select
                  id={`${prefix}-allocation`}
                  label={m.allocation}
                  name="allocationId"
                  values={dashboard.allocations.map((allocation) => [
                    allocation.id,
                    `${formatExactUnits(allocation.allocatedUnits, locale)} · ${formatMinorExact(allocation.unitPriceMinor, allocation.currency, locale)}`,
                  ])}
                />
                <Text id={`${prefix}-consumed-units`} label={m.units} name="units" />
                <Submit pending={consumePending} label={m.consume} m={m} />
                <Feedback state={consumeState} m={m} />
              </form>
            </Command>
          ) : null}
      </section>
      ) : null}
    </div>
  );
}

function Feedback({ state, m }: { state: VolumeActionState; m: VolumeMessages }) {
  const value = state.status === "success" ? m.success : state.status === "error" ? (m[state.reason.toLowerCase()] ?? m.failed) : "";
  return (
    <p role={state.status === "error" ? "alert" : "status"} aria-live="polite" className={state.status === "error" ? "min-h-5 text-sm text-destructive" : "min-h-5 text-sm text-primary"}>
      {value}
    </p>
  );
}
function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="ws-field">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
function Select({ id, label, name, values }: { id: string; label: string; name: string; values: Array<[string, string]> }) {
  return (
    <Field id={id} label={label}>
      <select id={id} name={name} required className={control}>
        <option value="">—</option>
        {values.map(([value, labelValue]) => (
          <option key={value} value={value}>
            {labelValue}
          </option>
        ))}
      </select>
    </Field>
  );
}
function Hidden({ locale, keyValue, organizationId }: { locale: Locale; keyValue: string; organizationId?: string }) {
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={keyValue} />
      {organizationId ? <input type="hidden" name="clientOrganizationId" value={organizationId} /> : null}
    </>
  );
}
function Submit({ pending, label, m }: { pending: boolean; label: string; m: VolumeMessages }) {
  return (
    <Button type="submit" disabled={pending} className="justify-self-start">
      {pending ? m.processing : label}
    </Button>
  );
}
function Command({ title, children }: { title: string; children: ReactNode }) {
  return (
    <WorkspaceDisclosure Icon={Handshake} title={title}>{children}</WorkspaceDisclosure>
  );
}
function Text({ id, label, name }: { id: string; label: string; name: string }) {
  return (
    <Field id={id} label={label}>
      <Input id={id} name={name} required className={control} dir="ltr" inputMode="decimal" />
    </Field>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd dir="ltr">{value}</dd>
    </div>
  );
}
