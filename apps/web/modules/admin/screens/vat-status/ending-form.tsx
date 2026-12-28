"use client";
import { useActionState, useId } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";
import { Button } from "@/modules/shared/ui/button";
import { endProviderVatExemption } from "./actions";

const field = "block min-h-11 w-full rounded border bg-background p-2";

export function VatEndingForm({
  locale,
  declarationId,
  contentHash,
  requestKey,
  today,
}: {
  locale: Locale;
  declarationId: string;
  contentHash: string;
  requestKey: string;
  today: string;
}) {
  const [state, action, pending] = useActionState(endProviderVatExemption, { status: "idle" } as VatStatusActionState);
  const id = useId();
  const m = providerVatMessages(locale);
  return (
    <form action={action} className="client-stack">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="declarationId" value={declarationId} />
      <input type="hidden" name="contentHash" value={contentHash} />
      <input type="hidden" name="key" value={requestKey} />
      <label htmlFor={`${id}-ends`}>
        {m.endsOn}
        <input id={`${id}-ends`} name="endsOn" type="date" required min={today} className={field} />
      </label>
      <label htmlFor={`${id}-reference`}>
        {m.reference}
        <input id={`${id}-reference`} name="reference" required minLength={3} maxLength={500} className={field} />
      </label>
      <label htmlFor={`${id}-reason`}>
        {m.endReason}
        <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} className={field} />
      </label>
      <Button type="submit" className="min-h-11 w-full sm:w-fit" disabled={pending}>
        {m.confirmEnd}
      </Button>
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.ended}</p>
      )}
    </form>
  );
}
