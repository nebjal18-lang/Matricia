"use client";

import { useMemo,useState } from "react";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { codeFromName } from "@/modules/shared/lib/format/code-from-name";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import type { CommerceMessages } from "./commerce-messages";

type BenefitOption = { id: string; code: string; version: number; name_fr: string; name_ar: string; benefit_type: string; fulfillment_mode: string };
type SlotDraft = { key: string; name: string; kind: "MANDATORY" | "OPTIONAL"; minimum: string; maximum: string; benefits: string[] };

const emptySlot = (key: string): SlotDraft => ({ key, name: "", kind: "MANDATORY", minimum: "1", maximum: "1", benefits: [] });

/** The parts of a Box: each one is a subject (accounting, marketing…) with the services the client may choose in it. */
export function OfferSlotsEditor({ locale, m, benefits }: { locale: Locale; m: CommerceMessages; benefits: BenefitOption[] }) {
  const ar = locale === "ar", t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const [slots, setSlots] = useState<SlotDraft[]>([emptySlot("slot-1")]);
  const patch = (key: string, change: Partial<SlotDraft>) => setSlots((current) => current.map((slot) => (slot.key === key ? { ...slot, ...change } : slot)));
  const payload = useMemo(() => JSON.stringify(slots.filter((slot) => slot.name.trim()).map((slot) => ({
    slot_code: codeFromName(slot.name, 40), slot_kind: slot.kind,
    minimum_selections: Number(slot.minimum || "0"), maximum_selections: Number(slot.maximum || "1"),
    allowed_benefit_version_ids: slot.benefits,
  }))), [slots]);

  return (
    <fieldset className="ws-form__wide client-stack">
      <legend>{m.slotsTitle}</legend>
      <p>{m.slotsHint}</p>
      <input type="hidden" name="slotsJson" value={payload} />
      {slots.map((slot, index) => (
        <article key={slot.key} className="ws-panel">
          <div className="ws-cards__head">
            <h4>{t("Partie", "الجزء")} {index + 1}</h4>
            {slots.length > 1 ? <button type="button" className="client-text-link" onClick={() => setSlots((current) => current.filter((item) => item.key !== slot.key))}>{m.removeSlot}</button> : null}
          </div>
          <div className="ws-form">
            <WorkspaceField id={`${slot.key}-name`} label={m.slotCode} hint={t("En lettres latines. Exemple : Comptable.", "بحروف لاتينية. مثال: Comptable.")}>
              <input id={`${slot.key}-name`} type="text" required maxLength={40} value={slot.name} aria-describedby={`${slot.key}-name-hint`} onChange={(event) => patch(slot.key, { name: event.target.value })}
                ref={(field) => { field?.setCustomValidity(slot.name && codeFromName(slot.name, 40).length < 2 ? t("Écrivez au moins 2 lettres latines.", "اكتبوا حرفين لاتينيين على الأقل.") : ""); }} />
            </WorkspaceField>
            <WorkspaceField id={`${slot.key}-kind`} label={m.slotKind}>
              <select id={`${slot.key}-kind`} value={slot.kind} onChange={(event) => patch(slot.key, { kind: event.target.value === "OPTIONAL" ? "OPTIONAL" : "MANDATORY" })}>
                <option value="MANDATORY">{localizeStatus("MANDATORY", locale)}</option>
                <option value="OPTIONAL">{localizeStatus("OPTIONAL", locale)}</option>
              </select>
            </WorkspaceField>
            <WorkspaceField id={`${slot.key}-min`} label={m.slotMin}><input id={`${slot.key}-min`} type="number" min={0} max={99} required dir="ltr" value={slot.minimum} onChange={(event) => patch(slot.key, { minimum: event.target.value })} /></WorkspaceField>
            <WorkspaceField id={`${slot.key}-max`} label={m.slotMax}><input id={`${slot.key}-max`} type="number" min={1} max={99} required dir="ltr" value={slot.maximum} onChange={(event) => patch(slot.key, { maximum: event.target.value })} /></WorkspaceField>
            <fieldset className="ws-form__wide">
              <legend>{m.allowedBenefits}</legend>
              {benefits.length === 0 ? <p>{t("Créez d’abord un service dans « Services d’une Box ».", "أنشئوا أولاً خدمة في «خدمات الصندوق».")}</p> : benefits.map((benefit) => (
                <label key={`${slot.key}-${benefit.id}`} className="ws-check">
                  <input type="checkbox" checked={slot.benefits.includes(benefit.id)} onChange={(event) => patch(slot.key, { benefits: event.target.checked ? [...new Set([...slot.benefits, benefit.id])] : slot.benefits.filter((id) => id !== benefit.id) })} />
                  <span>{ar ? benefit.name_ar : benefit.name_fr} · {localizeStatus(benefit.fulfillment_mode, locale)}</span>
                </label>
              ))}
            </fieldset>
          </div>
        </article>
      ))}
      <button type="button" className="client-ghost-link" onClick={() => setSlots((current) => [...current, emptySlot(`slot-${current.length + 1}-${Date.now()}`)])}>{m.addSlot}</button>
    </fieldset>
  );
}
