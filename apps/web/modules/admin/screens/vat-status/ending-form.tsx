"use client";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { useActionState,useId } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";
import { endProviderVatExemption } from "./actions";


export function VatEndingForm({ locale, declarationId, contentHash, requestKey, today }: { locale: Locale; declarationId: string; contentHash: string; requestKey: string; today: string }) {
  const [state, action, pending] = useActionState(endProviderVatExemption, { status: "idle" } as VatStatusActionState);
  const id = useId();
  const m = providerVatMessages(locale);
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="declarationId" value={declarationId} />
      <input type="hidden" name="contentHash" value={contentHash} />
      <input type="hidden" name="key" value={requestKey} />
      <WorkspaceField id={`${id}-ends`} label={m.endsOn}>
        <input id={`${id}-ends`} name="endsOn" type="date" required min={today} />
</WorkspaceField>
      <WorkspaceField id={`${id}-reference`} label={m.reference}>
        <input id={`${id}-reference`} name="reference" required minLength={3} maxLength={500} />
</WorkspaceField>
      <WorkspaceField id={`${id}-reason`} label={m.endReason} wide>
        <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} />
</WorkspaceField>
      <button type="submit" className="admin-primary-cta justify-self-start" disabled={pending}>
        {m.confirmEnd}
      </button>
      {state.status === "idle" ? null : <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.ended}</p>}
    </form>
  );
}
