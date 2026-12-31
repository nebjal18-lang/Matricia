"use client";import Link from "@/modules/shared/ui/intent-link";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { useActionState } from "react";
import { Button } from "@/modules/shared/ui/button";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { markNotificationRead,type NotificationActionState } from "./actions";
import type { NotificationMessages } from "./messages";
const idle:NotificationActionState={status:"idle"};function Feedback({state,m,locale,organizationId,read=false}:{state:NotificationActionState;m:NotificationMessages;locale:Locale;organizationId?:string | undefined;read?:boolean}){
 const value=state.status==="success"?(read?m.readSuccess:m.success):state.status==="error"?(state.reason==="VALIDATION"?m.validation:state.reason==="UNAUTHENTICATED"?m.reauthenticate:state.reason==="MFA_REQUIRED"?m.mfaRequired:state.reason==="FORBIDDEN"?m.forbidden:state.reason==="CONFLICT"?m.conflict:m.failed):"";
 const next=`/${locale}/notifications${organizationId?`?${new URLSearchParams({organizationId})}`:""}`;
 return <div><p role={state.status==="error"?"alert":"status"} aria-live="polite" className={state.status==="error"?"min-h-5 text-sm text-destructive":"min-h-5 text-sm text-primary"}>{value}</p>{state.status==="error"&&state.reason==="UNAUTHENTICATED"?<Link className="inline-flex min-h-11 items-center underline" href={connexionHref(locale,{next})}>{m.signIn}</Link>:null}{state.status==="error"&&state.reason==="MFA_REQUIRED"?<Link className="inline-flex min-h-11 items-center underline" href={`/${locale}/securite/compte?${new URLSearchParams({next})}`}>{m.configureMfa}</Link>:null}</div>
}
export function MarkReadForm({notificationId,rowVersion,locale,keyValue,m,organizationId}:{notificationId:string;rowVersion:number;organizationId?:string;locale:Locale;keyValue:string;m:NotificationMessages}){const[state,action,pending]=useActionState(markNotificationRead,idle);return <form action={action} className="mt-3"><input type="hidden" name="notificationId" value={notificationId}/><input type="hidden" name="expectedRowVersion" value={rowVersion}/><input type="hidden" name="uiLocale" value={locale}/><input type="hidden" name="idempotencyKey" value={keyValue}/><Button variant="outline" disabled={pending} className="min-h-11">{pending?m.pending:m.markRead}</Button><Feedback state={state} m={m} locale={locale} organizationId={organizationId} read/></form>}
