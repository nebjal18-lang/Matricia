"use client";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { useActionState, useId, useState } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import { Button } from "@/modules/shared/ui/button";
import type { ProviderVatStatus, VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";
import { declareProviderVatStatus } from "./actions";

const field = "block min-h-11 w-full rounded border bg-background p-2";
type Situation = "EXEMPT" | "LEGAL_ENTITY" | "TURNOVER_ABOVE_CEILING" | "OPTION";

export function VatDeclarationForm({
  organizationId,
  locale,
  requestKey,
  today,
  evidence,
}: {
  organizationId: string;
  locale: Locale;
  requestKey: string;
  today: string;
  evidence: ProviderVatStatus["evidence_options"];
}) {
  const [state, action, pending] = useActionState(declareProviderVatStatus, { status: "idle" } as VatStatusActionState);
  const [situation, setSituation] = useState<Situation>("EXEMPT");
  const id = useId();
  const m = providerVatMessages(locale);
  const thisYear = Number(today.slice(0, 4));
  return (
    <form action={action} className="client-stack">
      <input type="hidden" name="organizationId" value={organizationId} />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="idempotencyKey" value={requestKey} />
      <label htmlFor={`${id}-situation`}>
        {m.situation}
        <select id={`${id}-situation`} name="situation" value={situation} onChange={(event) => setSituation(event.target.value as Situation)} className={field}>
          {Object.entries(m.situations).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor={`${id}-from`}>
        {m.effectiveFrom}
        <input id={`${id}-from`} name="effectiveFrom" type="date" required className={field} />
      </label>
      {situation === "OPTION" ? (
        <label htmlFor={`${id}-filed`}>
          {m.optionFiledOn}
          <input id={`${id}-filed`} name="optionFiledOn" type="date" required max={today} className={field} />
        </label>
      ) : null}
      {situation === "EXEMPT" ? (
        <>
          <fieldset className="grid min-w-0 gap-3 sm:grid-cols-2">
            <legend className="font-semibold">{m.turnover}</legend>
            <p className="text-sm sm:col-span-2">{m.turnoverHelp}</p>
            {[thisYear, thisYear - 1, thisYear - 2, thisYear - 3].map((year) => (
              <label key={year} htmlFor={`${id}-${year}`}>
                {m.year(year)}
                <input id={`${id}-${year}`} name={`turnover_${year}`} inputMode="decimal" dir="ltr" pattern="[0-9 ]{1,18}([.,][0-9]{1,2})?" className={field} />
              </label>
            ))}
          </fieldset>
          <label className="flex min-h-11 items-start gap-3">
            <input type="checkbox" name="previouslyLiable" value="yes" />
            <span>{m.previouslyLiable}</span>
          </label>
        </>
      ) : null}
      <label htmlFor={`${id}-evidence`}>
        {m.evidence}
        <select id={`${id}-evidence`} name="evidenceId" required defaultValue="" className={field}>
          <option value="">{m.choose}</option>
          {evidence.map((item) => (
            <option key={item.id} value={item.id}>
              {providerDocumentLabel(item.code, locale)} · {m.version(item.version_number)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-h-11 items-start gap-3">
        <input type="checkbox" name="accuracy" value="yes" required />
        <span>{m.accuracy}</span>
      </label>
      <Button type="submit" className="min-h-11 w-full sm:w-fit" disabled={pending || evidence.length === 0}>
        {pending ? m.pending : m.submit}
      </Button>
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.sent}</p>
      )}
    </form>
  );
}
