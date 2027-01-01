"use client";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { useActionState,useId } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { ProviderVatReviews,VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";
import { proposeVatExemptionRule } from "./actions";


/** Centimes shown as dirhams for editing, without any floating point. */
function dirhams(minor: string) {
  const padded = minor.padStart(3, "0");
  const cents = padded.slice(-2);
  return cents === "00" ? padded.slice(0, -2) : `${padded.slice(0, -2)}.${cents}`;
}

export function VatRuleForm({ locale, rule, requestKey }: { locale: Locale; rule: NonNullable<ProviderVatReviews["exemption_rule"]>; requestKey: string }) {
  const [state, action, pending] = useActionState(proposeVatExemptionRule, { status: "idle" } as VatStatusActionState);
  const id = useId();
  const m = providerVatMessages(locale);
  const numbers = [
    { name: "reversionYears", label: m.reversionYears, value: rule.reversion_years, min: 1, max: 5 },
    { name: "optionYears", label: m.optionYears, value: rule.option_years, min: 1, max: 5 },
    { name: "delayDays", label: m.delayDays, value: rule.option_delay_days, min: 0, max: 999 },
  ];
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={requestKey} />
      <p className="ws-form__wide">{m.newRuleHelp}</p>
      <WorkspaceField id={`${id}-ceiling`} label={m.newCeiling}>
        <input id={`${id}-ceiling`} name="ceiling" required inputMode="decimal" dir="ltr" defaultValue={dirhams(rule.ceiling_minor)} />
</WorkspaceField>
      {numbers.map((item) => (
        <WorkspaceField key={item.name} id={`${id}-${item.name}`} label={item.label}>
          <input id={`${id}-${item.name}`} name={item.name} type="number" required min={item.min} max={item.max} step={1} defaultValue={item.value} />
</WorkspaceField>
      ))}
      <WorkspaceField id={`${id}-from`} label={m.ruleEffectiveFrom}>
        <input id={`${id}-from`} name="effectiveFrom" type="date" required defaultValue={rule.effective_from} />
</WorkspaceField>
      <WorkspaceField id={`${id}-legal`} label={m.legalReference} wide>
        <textarea id={`${id}-legal`} name="legalReference" required minLength={10} maxLength={1000} />
</WorkspaceField>
      <WorkspaceField id={`${id}-change`} label={m.changeReason} wide>
        <textarea id={`${id}-change`} name="changeReason" required minLength={10} maxLength={1000} />
</WorkspaceField>
      <button type="submit" className="admin-primary-cta justify-self-start" disabled={pending}>
        {m.propose}
      </button>
      {state.status === "idle" ? null : <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.proposed}</p>}
    </form>
  );
}
