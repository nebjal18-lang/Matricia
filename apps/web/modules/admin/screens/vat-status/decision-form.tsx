"use client";
import { useActionState, useId } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import { Button } from "@/modules/shared/ui/button";
import type { VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";
import { decideProviderVatStatus } from "./actions";

const field = "block min-h-11 w-full rounded border bg-background p-2";

export function VatDecisionForm({
  locale,
  declarationId,
  contentHash,
  requestKey,
  exempt,
}: {
  locale: Locale;
  declarationId: string;
  contentHash: string;
  requestKey: string;
  exempt: boolean;
}) {
  const [state, action, pending] = useActionState(decideProviderVatStatus, { status: "idle" } as VatStatusActionState);
  const id = useId();
  const m = providerVatMessages(locale);
  return (
    <form action={action} className="client-stack">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="declarationId" value={declarationId} />
      <input type="hidden" name="contentHash" value={contentHash} />
      <input type="hidden" name="key" value={requestKey} />
      {exempt ? (
        <label htmlFor={`${id}-until`}>
          {m.validUntil}
          <input id={`${id}-until`} name="validUntil" type="date" className={field} />
        </label>
      ) : (
        <input type="hidden" name="validUntil" value="" />
      )}
      <label htmlFor={`${id}-reference`}>
        {m.reference}
        <input id={`${id}-reference`} name="reference" required minLength={3} maxLength={500} className={field} />
      </label>
      <label htmlFor={`${id}-reason`}>
        {m.decisionReason}
        <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} className={field} />
      </label>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" className="min-h-11" name="decision" value="VALIDATED" disabled={pending}>
          {m.validate}
        </Button>
        <Button type="submit" variant="outline" className="min-h-11" name="decision" value="REJECTED" disabled={pending}>
          {m.reject}
        </Button>
      </div>
      {state.status === "idle" ? null : (
        <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.decided}</p>
      )}
    </form>
  );
}
