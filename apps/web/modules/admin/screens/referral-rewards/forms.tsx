"use client";
import { useActionState } from "react";
import Link from "@/modules/shared/ui/intent-link";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { decideClientReferralReward,executeClientReferralReward } from "./actions";
import type { ReferralRewardActionState,ReferralRewardQueue } from "./model";
import type { ReferralRewardMessages } from "./messages";
const idle:ReferralRewardActionState={status:"idle"};
function Feedback({state,locale,m}:{state:ReferralRewardActionState;locale:Locale;m:ReferralRewardMessages}){
 const text=state.status==="success"?state.kind==="decision"?m.decisionSaved:m.executionSaved:state.status==="error"?m[state.reason==="UNAUTHENTICATED"?"unauthenticated":state.reason==="MFA_REQUIRED"?"mfa":state.reason==="FORBIDDEN"?"forbidden":state.reason==="CONFLICT"?"conflict":state.reason==="VALIDATION"?"validation":"failed"]:"";
 return <div aria-live="polite"><p role={state.status==="error"?"alert":"status"}>{text}</p>{state.status==="error"&&state.reason==="MFA_REQUIRED"?<Link className="underline" href={`/${locale}/securite/compte`}>{m.security}</Link>:null}</div>;
}
export function ReferralRewardDecisionForm({ locale, row, keyValue, m }: { locale: Locale; row: ReferralRewardQueue["rows"][number]; keyValue: string; m: ReferralRewardMessages }) {
  const [state, action, pending] = useActionState(decideClientReferralReward, idle), id = `reward-${row.source_event_id}-${row.rule_version_id}-reason`;
  return (
    <form action={action} className="ws-form">
      <input name="locale" type="hidden" value={locale} /><input name="sourceEventId" type="hidden" value={row.source_event_id} /><input name="ruleVersionId" type="hidden" value={row.rule_version_id} /><input name="idempotencyKey" type="hidden" value={keyValue} />
      <WorkspaceField wide id={id} label={m.reason}><textarea id={id} name="rationale" minLength={10} maxLength={1000} required rows={2} /></WorkspaceField>
      <div className="ws-form__foot">
        <button type="submit" name="decision" value="APPROVED" className="admin-primary-cta" disabled={pending}>{pending ? m.pending : m.approve}</button>
        <button type="submit" name="decision" value="REJECTED" className="admin-soft-cta" disabled={pending}>{m.reject}</button>
        <Feedback state={state} locale={locale} m={m} />
      </div>
    </form>
  );
}

export function ReferralRewardExecutionForm({ locale, approvalId, keyValue, m }: { locale: Locale; approvalId: string; keyValue: string; m: ReferralRewardMessages }) {
  const [state, action, pending] = useActionState(executeClientReferralReward, idle);
  return (
    <form action={action} className="ws-form">
      <input name="locale" type="hidden" value={locale} /><input name="approvalId" type="hidden" value={approvalId} /><input name="idempotencyKey" type="hidden" value={keyValue} />
      <div className="ws-form__foot"><button type="submit" className="admin-primary-cta" disabled={pending}>{pending ? m.pending : m.execute}</button><Feedback state={state} locale={locale} m={m} /></div>
    </form>
  );
}
