"use client";
import { useActionState, useId } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { ProviderVatReviews, VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";
import { Button } from "@/modules/shared/ui/button";
import { proposeVatExemptionRule } from "./actions";

const field = "block min-h-11 w-full rounded border bg-background p-2";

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
    <form action={action} className="client-stack">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="key" value={requestKey} />
      <p>{m.newRuleHelp}</p>
      <label htmlFor={`${id}-ceiling`}>
        {m.newCeiling}
        <input id={`${id}-ceiling`} name="ceiling" required inputMode="decimal" dir="ltr" defaultValue={dirhams(rule.ceiling_minor)} className={field} />
      </label>
      {numbers.map((item) => (
        <label key={item.name} htmlFor={`${id}-${item.name}`}>
          {item.label}
          <input id={`${id}-${item.name}`} name={item.name} type="number" required min={item.min} max={item.max} step={1} defaultValue={item.value} className={field} />
        </label>
      ))}
      <label htmlFor={`${id}-from`}>
        {m.ruleEffectiveFrom}
        <input id={`${id}-from`} name="effectiveFrom" type="date" required defaultValue={rule.effective_from} className={field} />
      </label>
      <label htmlFor={`${id}-legal`}>
        {m.legalReference}
        <textarea id={`${id}-legal`} name="legalReference" required minLength={10} maxLength={1000} className={field} />
      </label>
      <label htmlFor={`${id}-change`}>
        {m.changeReason}
        <textarea id={`${id}-change`} name="changeReason" required minLength={10} maxLength={1000} className={field} />
      </label>
      <Button type="submit" className="min-h-11 w-full sm:w-fit" disabled={pending}>
        {m.propose}
      </Button>
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.proposed}</p>
      )}
    </form>
  );
}
