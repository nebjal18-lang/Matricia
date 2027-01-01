"use client";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { useActionState,useId } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { providerVatMessages } from "@/modules/shared/lib/provider-vat/messages";
import type { VatStatusActionState } from "@/modules/shared/lib/provider-vat/model";
import { decideProviderVatStatus } from "./actions";


export function VatDecisionForm({ locale, declarationId, contentHash, requestKey, exempt }: { locale: Locale; declarationId: string; contentHash: string; requestKey: string; exempt: boolean }) {
  const [state, action, pending] = useActionState(decideProviderVatStatus, { status: "idle" } as VatStatusActionState);
  const id = useId();
  const m = providerVatMessages(locale);
  return (
    <form action={action} className="ws-form">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="declarationId" value={declarationId} />
      <input type="hidden" name="contentHash" value={contentHash} />
      <input type="hidden" name="key" value={requestKey} />
      {exempt ? (
        <WorkspaceField id={`${id}-until`} label={m.validUntil}>
          <input id={`${id}-until`} name="validUntil" type="date" />
</WorkspaceField>
      ) : (
        <input type="hidden" name="validUntil" value="" />
      )}
      <WorkspaceField id={`${id}-reference`} label={m.reference}>
        <input id={`${id}-reference`} name="reference" required minLength={3} maxLength={500} />
</WorkspaceField>
      <WorkspaceField id={`${id}-reason`} label={m.decisionReason} wide>
        <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} />
</WorkspaceField>
      <div className="ws-form__foot">
        <button type="submit" className="admin-primary-cta" name="decision" value="VALIDATED" disabled={pending}>
          {m.validate}
        </button>
        <button type="submit" className="admin-soft-cta" name="decision" value="REJECTED" disabled={pending}>
          {m.reject}
        </button>
      </div>
      {state.status === "idle" ? null : <p role={state.status === "error" ? "alert" : "status"}>{state.status === "error" ? m.errors[state.reason] : m.decided}</p>}
    </form>
  );
}
