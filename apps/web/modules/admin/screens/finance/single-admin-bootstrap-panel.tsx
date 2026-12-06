"use client";

import { useActionState } from "react";
import type { SingleAdminBootstrap } from "@/modules/admin/data/single-admin-bootstrap/repository";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { enableSingleAdminBootstrapAction, revokeSingleAdminBootstrapAction, type SingleAdminBootstrapActionState } from "./single-admin-bootstrap-actions";
import { singleAdminBootstrapCopy } from "./single-admin-bootstrap-model";

const idle: SingleAdminBootstrapActionState = { status: "idle" };
const control = "mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-600 dark:bg-slate-900";
const button = "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold";

function Notice({ state, locale }: { state: SingleAdminBootstrapActionState; locale: Locale }) {
  const c = singleAdminBootstrapCopy(locale);
  if (state.status === "success") return <p role="status" className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">{c.saved}</p>;
  if (state.status === "error") return <p role="alert" className="text-sm font-semibold text-red-800 dark:text-red-200">{c.errors[state.reason]}</p>;
  return null;
}

function EnableForm({ locale, idempotencyKey }: { locale: Locale; idempotencyKey: string }) {
  const c = singleAdminBootstrapCopy(locale);
  const [state, action, pending] = useActionState(enableSingleAdminBootstrapAction, idle);
  return <form action={action} className="grid gap-3">
    <input type="hidden" name="locale" value={locale}/>
    <input type="hidden" name="idempotencyKey" value={idempotencyKey}/>
    <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))]">
      <div className="min-w-0"><label htmlFor="single-admin-days" className="text-sm font-semibold">{c.days}</label>
        <input id="single-admin-days" name="days" type="number" inputMode="numeric" min={1} max={30} defaultValue={7} required className={control}/></div>
      <div className="min-w-0"><label htmlFor="single-admin-reason" className="text-sm font-semibold">{c.reason}</label>
        <input id="single-admin-reason" name="reason" minLength={10} maxLength={2000} required aria-describedby="single-admin-reason-hint" className={control}/>
        <p id="single-admin-reason-hint" className="mt-1 text-xs text-muted-foreground">{c.reasonHint}</p></div>
    </div>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirmed" required className="mt-1 size-4"/><span>{c.confirm}</span></label>
    <div><button type="submit" disabled={pending} className={`${button} bg-slate-900 text-white dark:bg-white dark:text-slate-900`}>{pending ? c.pending : c.enable}</button></div>
    <Notice state={state} locale={locale}/>
  </form>;
}

function RevokeForm({ locale, idempotencyKey }: { locale: Locale; idempotencyKey: string }) {
  const c = singleAdminBootstrapCopy(locale);
  const [state, action, pending] = useActionState(revokeSingleAdminBootstrapAction, idle);
  return <form action={action} className="grid gap-3" aria-labelledby="single-admin-revoke-title">
    <h3 id="single-admin-revoke-title" className="text-base font-semibold">{c.revokeTitle}</h3>
    <input type="hidden" name="locale" value={locale}/>
    <input type="hidden" name="idempotencyKey" value={idempotencyKey}/>
    <div className="min-w-0"><label htmlFor="single-admin-revoke-reason" className="text-sm font-semibold">{c.reason}</label>
      <input id="single-admin-revoke-reason" name="reason" minLength={10} maxLength={2000} required aria-describedby="single-admin-revoke-hint" className={control}/>
      <p id="single-admin-revoke-hint" className="mt-1 text-xs text-muted-foreground">{c.reasonHint}</p></div>
    <div><button type="submit" disabled={pending} className={`${button} border border-red-700 text-red-800 dark:border-red-300 dark:text-red-200`}>{pending ? c.pending : c.revoke}</button></div>
    <Notice state={state} locale={locale}/>
  </form>;
}

/** Status, activation and closing of the governed single-administrator mode. */
export function SingleAdminBootstrapPanel({ locale, data, enableKey, revokeKey }: { locale: Locale; data: SingleAdminBootstrap; enableKey: string; revokeKey: string }) {
  const c = singleAdminBootstrapCopy(locale);
  const open = data.bootstrap;
  return <section className="client-card grid gap-4" aria-labelledby="single-admin-title">
    <h2 id="single-admin-title" className="text-lg font-semibold">{c.title}</h2>
    <p className="text-sm leading-6 text-muted-foreground">{c.lead}</p>
    {data.active && open
      ? <>
          <p role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">{c.activeUntil} {formatDateTimeCasablanca(open.expires_at, locale)}</p>
          <RevokeForm locale={locale} idempotencyKey={revokeKey}/>
        </>
      : !data.eligible
        ? <p role="note" className="text-sm leading-6">{c.secondAdmin}</p>
        : open && !open.mine
          ? <p role="note" className="text-sm leading-6">{c.activeOther}</p>
          : <><p className="text-sm leading-6">{c.eligible}</p><EnableForm locale={locale} idempotencyKey={enableKey}/></>}
  </section>;
}
