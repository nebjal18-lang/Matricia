"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { decideNeedQuestionAction, proposeNeedQuestionAction, retireNeedQuestionAction } from "./actions";
import {
  domainLabel, idleState, maxSituations, minSituations, needCopy, needDomains, latestByKey,
  type NeedQuestionRow, type NeedQuestionState, type NeedServiceChoice, type PendingNeedQuestion,
} from "./model";

const field = "min-h-11 rounded-lg border px-2";
const newKey = () => crypto.randomUUID();
const newQuestionKey = () => crypto.randomUUID().replace(/-/gu, "").slice(0, 12);

function Outcome({ state, locale }: { state: NeedQuestionState; locale: Locale }) {
  if (state.status === "idle") return null;
  const results = needCopy(locale).results;
  const message = (state.code && results[state.code]) || (state.status === "success" ? state.code : results.ERROR);
  return state.status === "success"
    ? <p role="status" className="text-sm">{message}</p>
    : <p role="alert" className="text-sm" data-tone="danger">{message}</p>;
}

function statusOf(row: NeedQuestionRow): "PENDING" | "APPROVED" | "REJECTED" | "RETIRED" {
  if (!row.decision) return "PENDING";
  if (row.decision === "REJECTED") return "REJECTED";
  return row.retired ? "RETIRED" : "APPROVED";
}

function Situations({ row, locale }: { row: Pick<NeedQuestionRow, "options">; locale: Locale }) {
  return (
    <ol className="grid gap-1 ps-5 text-sm">
      {row.options.map((option) => <li key={option.serviceCode}>{locale === "ar" ? option.ar : option.fr} <span dir="ltr" className="text-muted-foreground">({option.serviceCode})</span></li>)}
    </ol>
  );
}

/** Franchise: proposes a need-evaluation question for the territory. */
export function NeedQuestionForm({ locale, franchiseId, services }: { locale: Locale; franchiseId: string; services: NeedServiceChoice[] }) {
  const c = needCopy(locale);
  const [state, action, pending] = useActionState(proposeNeedQuestionAction, idleState);
  const [key, setKey] = useState(newKey);
  const [questionKey, setQuestionKey] = useState(newQuestionKey);
  const formRef = useRef<HTMLFormElement>(null);
  const id = useId();
  // Fresh keys after each accepted proposal, adjusted during render; the DOM reset stays in the effect.
  const [handled, setHandled] = useState(state);
  if (handled !== state) {
    setHandled(state);
    if (state.status === "success") {
      setKey(newKey());
      setQuestionKey(newQuestionKey());
    }
  }
  useEffect(() => {
    if (state.status === "success") formRef.current?.reset();
  }, [state]);
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-3" data-testid="need-question-form">
      <h2 id={`${id}-title`}>{c.newTitle}</h2>
      <form ref={formRef} action={action} className="grid gap-4 rounded-xl border p-4">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="franchiseId" value={franchiseId} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <input type="hidden" name="questionKey" value={questionKey} />
        <label htmlFor={`${id}-domain`} className="grid gap-1">{c.domain}
          <select id={`${id}-domain`} name="domain" required aria-describedby={`${id}-domain-hint`} className={field} defaultValue="finance">
            {needDomains.map((domain) => <option key={domain} value={domain}>{domainLabel(domain, locale)}</option>)}
          </select>
          <span id={`${id}-domain-hint`} className="text-sm text-muted-foreground">{c.domainHint}</span>
        </label>
        <label htmlFor={`${id}-qfr`} className="grid gap-1">{c.questionFr}
          <input id={`${id}-qfr`} name="questionFr" required minLength={10} maxLength={300} lang="fr" aria-describedby={`${id}-q-hint`} placeholder={c.questionExampleFr} className={field} />
        </label>
        <label htmlFor={`${id}-qar`} className="grid gap-1">{c.questionAr}
          <input id={`${id}-qar`} name="questionAr" required minLength={10} maxLength={300} lang="ar" dir="rtl" aria-describedby={`${id}-q-hint`} className={field} />
          <span id={`${id}-q-hint`} className="text-sm text-muted-foreground">{c.questionHint}</span>
        </label>
        <fieldset className="grid gap-3">
          <legend className="font-medium">{c.situations}</legend>
          <p className="text-sm text-muted-foreground">{c.situationsHint}</p>
          {Array.from({ length: maxSituations }, (_, index) => index + 1).map((index) => {
            const required = index <= minSituations;
            return (
              <div key={index} className="grid gap-2 rounded-lg border p-3">
                <p className="font-medium">{c.situation(index)}{required ? "" : ` (${c.optional})`}</p>
                <label htmlFor={`${id}-sfr${index}`} className="grid gap-1">{c.situationFr}
                  <input id={`${id}-sfr${index}`} name={`situationFr${index}`} required={required} minLength={3} maxLength={200} lang="fr" className={field} />
                </label>
                <label htmlFor={`${id}-sar${index}`} className="grid gap-1">{c.situationAr}
                  <input id={`${id}-sar${index}`} name={`situationAr${index}`} required={required} minLength={3} maxLength={200} lang="ar" dir="rtl" className={field} />
                </label>
                <label htmlFor={`${id}-ssv${index}`} className="grid gap-1">{c.situationService}
                  <select id={`${id}-ssv${index}`} name={`situationService${index}`} required={required} className={field} defaultValue="">
                    <option value="">{c.chooseService}</option>
                    {[...new Set(services.map((service) => service.library))].map((library) => (
                      <optgroup key={library} label={library}>
                        {services.filter((service) => service.library === library).map((service) => <option key={service.code} value={service.code}>{locale === "ar" ? service.nameAr : service.nameFr}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
            );
          })}
        </fieldset>
        <label htmlFor={`${id}-reason`} className="grid gap-1">{c.reason}
          <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={3} aria-describedby={`${id}-reason-hint`} className="rounded-lg border p-2" />
          <span id={`${id}-reason-hint`} className="text-sm text-muted-foreground">{c.reasonHint}</span>
        </label>
        <Button type="submit" disabled={pending}>{c.submit}</Button>
        <Outcome state={state} locale={locale} />
      </form>
    </section>
  );
}

function RetireForm({ row, locale, franchiseId }: { row: NeedQuestionRow; locale: Locale; franchiseId: string }) {
  const c = needCopy(locale);
  const [state, action, pending] = useActionState(retireNeedQuestionAction, idleState);
  const [key] = useState(newKey);
  const id = useId();
  return (
    <form action={action} className="grid gap-2 rounded-lg border p-3" data-testid="need-question-retire">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="franchiseId" value={franchiseId} />
      <input type="hidden" name="idempotencyKey" value={key} />
      <input type="hidden" name="questionKey" value={row.questionKey} />
      <input type="hidden" name="domain" value={row.domain} />
      <input type="hidden" name="questionFr" value={row.questionFr} />
      <input type="hidden" name="questionAr" value={row.questionAr} />
      <p className="font-medium">{c.retireTitle}</p>
      <label htmlFor={`${id}-reason`} className="grid gap-1">{c.retireReason}
        <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={2} className="rounded-lg border p-2" />
      </label>
      <p className="text-sm text-muted-foreground">{c.retireNote}</p>
      <Button type="submit" variant="outline" disabled={pending}>{c.retire}</Button>
      <Outcome state={state} locale={locale} />
    </form>
  );
}

/** Franchise: questions already proposed, with the administrator's answer, and the retirement of the ones online. */
export function NeedQuestionList({ locale, franchiseId, rows: loaded }: { locale: Locale; franchiseId: string; rows: NeedQuestionRow[] | null }) {
  const c = needCopy(locale);
  const rows = loaded ?? [];
  const latestIds = new Set(latestByKey(rows).map((row) => row.id));
  const onlineKeys = new Set(
    latestByKey(rows.filter((row) => row.decision === "APPROVED")).filter((row) => !row.retired).map((row) => row.questionKey),
  );
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-3" data-testid="need-question-list">
      <h2 id={`${id}-title`}>{c.listTitle}</h2>
      {loaded === null ? <p role="alert">{c.unreadable}</p> : rows.length === 0 ? <p>{c.empty}</p> : (
        <ul className="grid gap-3">
          {rows.map((row) => {
            const status = statusOf(row);
            return (
              <li key={row.id} className="grid gap-2 rounded-xl border p-3" data-status={status}>
                <p className="font-medium">{locale === "ar" ? row.questionAr : row.questionFr}</p>
                <p className="text-sm">{domainLabel(row.domain, locale)} · {c.version(row.version)} · <strong>{c.status[status]}</strong></p>
                {row.retired ? null : <Situations row={row} locale={locale} />}
                {row.decisionReason ? <p className="text-sm">{c.decisionReason} : {row.decisionReason}</p> : null}
                {latestIds.has(row.id) && onlineKeys.has(row.questionKey) && status === "APPROVED" ? <RetireForm row={row} locale={locale} franchiseId={franchiseId} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DecideRow({ row, locale }: { row: PendingNeedQuestion; locale: Locale }) {
  const [state, action, pending] = useActionState(decideNeedQuestionAction, idleState);
  const [key] = useState(newKey);
  const id = useId();
  const labels = locale === "ar"
    ? { franchise: "الامتياز", reason: "سبب القرار", approve: row.retired ? "قبول السحب" : "الموافقة والنشر", reject: "الرفض", retire: "طلب سحب", results: { APPROVED: row.retired ? "تم سحب السؤال، ولن يُطرح بعد الآن." : "تم نشر السؤال.", REJECTED: "تم رفض الاقتراح.", FRANCHISE_NEED_QUESTION_SELF_APPROVAL_DENIED: "لا يمكنك قبول اقتراحك بنفسك.", FRANCHISE_NEED_QUESTION_ALREADY_DECIDED: "تم اتخاذ قرار بشأن هذا الاقتراح من قبل.", VALIDATION: "اكتب سبباً من 10 أحرف على الأقل.", ERROR: "لم تنجح العملية." } as Record<string, string> }
    : { franchise: "Franchise", reason: "Motif de la décision", approve: row.retired ? "Accepter le retrait" : "Approuver et publier", reject: "Refuser", retire: "Demande de retrait", results: { APPROVED: row.retired ? "Question retirée : elle n’est plus posée." : "Question mise en ligne.", REJECTED: "Proposition refusée.", FRANCHISE_NEED_QUESTION_SELF_APPROVAL_DENIED: "Vous ne pouvez pas valider votre propre proposition.", FRANCHISE_NEED_QUESTION_ALREADY_DECIDED: "Cette proposition a déjà été décidée.", VALIDATION: "Écrivez un motif d'au moins 10 caractères.", ERROR: "L'opération n'a pas abouti." } as Record<string, string> };
  return (
    <li className="grid gap-2 rounded-xl border p-3" data-testid="need-question-decide-row">
      <p className="font-medium">{row.retired ? `${labels.retire} — ` : ""}{locale === "ar" ? row.questionAr : row.questionFr}</p>
      <p className="text-sm">{labels.franchise} <span dir="ltr">{row.franchiseLabel}</span> · {domainLabel(row.domain, locale)} · {needCopy(locale).version(row.version)}</p>
      {row.retired ? null : <Situations row={row} locale={locale} />}
      <p className="text-sm">{row.reason}</p>
      <form action={action} className="grid gap-2">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="versionId" value={row.id} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <label htmlFor={`${id}-reason`} className="grid gap-1">{labels.reason}
          <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={2} className="rounded-lg border p-2" />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" name="decision" value="APPROVED" disabled={pending}>{labels.approve}</Button>
          <Button type="submit" name="decision" value="REJECTED" variant="outline" disabled={pending}>{labels.reject}</Button>
        </div>
        {state.status === "idle" ? null : state.status === "success"
          ? <p role="status" className="text-sm">{labels.results[state.code ?? ""] ?? labels.results.ERROR}</p>
          : <p role="alert" className="text-sm" data-tone="danger">{labels.results[state.code ?? ""] ?? labels.results.ERROR}</p>}
      </form>
    </li>
  );
}

/** Matricia administrator: franchise proposals waiting for a decision. */
export function NeedQuestionDecisions({ locale, rows }: { locale: Locale; rows: PendingNeedQuestion[] | null }) {
  const id = useId();
  const ar = locale === "ar";
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-3" data-testid="need-question-decisions">
      <h2 id={`${id}-title`}>{ar ? "أسئلة الحاجة المقترحة من الامتيازات" : "Questions de besoin proposées par les franchises"}</h2>
      <p className="text-sm text-muted-foreground">{ar ? "تُنشر كل سؤال بعد موافقة مسؤول آخر غير مقترحها، مع المصادقة الثنائية." : "Chaque question est mise en ligne après l'accord d'un administrateur différent du proposant, avec double authentification."}</p>
      {rows === null ? <p role="alert">{needCopy(locale).unreadable}</p> : rows.length === 0 ? <p>{ar ? "لا يوجد اقتراح في الانتظار." : "Aucune proposition en attente."}</p> : <ul className="grid gap-3">{rows.map((row) => <DecideRow key={row.id} row={row} locale={locale} />)}</ul>}
    </section>
  );
}
