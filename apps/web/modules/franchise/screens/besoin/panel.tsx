"use client";
import { ListChecks,MessageCircleQuestion } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

import { useActionState,useEffect,useId,useRef,useState } from "react";
import { Button } from "@/modules/shared/ui/button";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { decideNeedQuestionAction,proposeNeedQuestionAction,retireNeedQuestionAction } from "./actions";
import {
domainLabel,
idleState,
maxSituations,
minSituations,
needCopy,
needDomains,
latestByKey,
type NeedQuestionRow,
type NeedQuestionState,
type NeedServiceChoice,
type PendingNeedQuestion,
} from "./model";

const newKey = () => crypto.randomUUID();
const newQuestionKey = () => crypto.randomUUID().replace(/-/gu, "").slice(0, 12);

function Outcome({ state, locale }: { state: NeedQuestionState; locale: Locale }) {
  if (state.status === "idle") return null;
  const results = needCopy(locale).results;
  const message = (state.code && results[state.code]) || (state.status === "success" ? state.code : results.ERROR);
  return state.status === "success" ? (
    <p role="status" className="text-sm">
      {message}
    </p>
  ) : (
    <p role="alert" className="text-sm" data-tone="danger">
      {message}
    </p>
  );
}

function statusOf(row: NeedQuestionRow): "PENDING" | "APPROVED" | "REJECTED" | "RETIRED" {
  if (!row.decision) return "PENDING";
  if (row.decision === "REJECTED") return "REJECTED";
  return row.retired ? "RETIRED" : "APPROVED";
}

function Situations({ row, locale }: { row: Pick<NeedQuestionRow, "options">; locale: Locale }) {
  return (
    <ol className="ws-steps">
      {row.options.map((option) => (
        <li key={option.serviceCode}>
          {locale === "ar" ? option.ar : option.fr} · <strong>{(locale === "ar" ? option.serviceAr : option.serviceFr) ?? needCopy(locale).unnamedService}</strong>
        </li>
      ))}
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
    <div data-testid="need-question-form">
      <WorkspaceDisclosure id={`${id}-title`} Icon={MessageCircleQuestion} title={c.newTitle} detail={locale === "ar" ? "حالتان على الأقل، تقود كل واحدة إلى خدمة." : "Deux situations au moins, chacune menant à un service."}>
      <form ref={formRef} action={action} className="ws-form">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="franchiseId" value={franchiseId} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <input type="hidden" name="questionKey" value={questionKey} />
        <label htmlFor={`${id}-domain`} className="ws-field">
          {c.domain}
          <select id={`${id}-domain`} name="domain" required aria-describedby={`${id}-domain-hint`} defaultValue="finance">
            {needDomains.map((domain) => (
              <option key={domain} value={domain}>
                {domainLabel(domain, locale)}
              </option>
            ))}
          </select>
          <span id={`${id}-domain-hint`}>
            {c.domainHint}
          </span>
        </label>
        <label htmlFor={`${id}-qfr`} className="ws-field">
          {c.questionFr}
          <input id={`${id}-qfr`} name="questionFr" required minLength={10} maxLength={300} lang="fr" aria-describedby={`${id}-q-hint`} placeholder={c.questionExampleFr} />
        </label>
        <label htmlFor={`${id}-qar`} className="ws-field">
          {c.questionAr}
          <input id={`${id}-qar`} name="questionAr" required minLength={10} maxLength={300} lang="ar" dir="rtl" aria-describedby={`${id}-q-hint`} />
          <span id={`${id}-q-hint`}>
            {c.questionHint}
          </span>
        </label>
        <fieldset className="ws-form__wide">
          <legend>{c.situations}</legend>
          <p>{c.situationsHint}</p>
          {Array.from({ length: maxSituations }, (_, index) => index + 1).map((index) => {
            const required = index <= minSituations;
            return (
              <div key={index} className="ws-form ws-row" role="group" aria-label={c.situation(index)}>
                <p className="ws-form__wide">
                  {c.situation(index)}
                  {required ? "" : ` (${c.optional})`}
                </p>
                <label htmlFor={`${id}-sfr${index}`} className="ws-field">
                  {c.situationFr}
                  <input id={`${id}-sfr${index}`} name={`situationFr${index}`} required={required} minLength={3} maxLength={200} lang="fr" />
                </label>
                <label htmlFor={`${id}-sar${index}`} className="ws-field">
                  {c.situationAr}
                  <input id={`${id}-sar${index}`} name={`situationAr${index}`} required={required} minLength={3} maxLength={200} lang="ar" dir="rtl" />
                </label>
                <label htmlFor={`${id}-ssv${index}`} className="ws-field">
                  {c.situationService}
                  <select id={`${id}-ssv${index}`} name={`situationService${index}`} required={required} defaultValue="">
                    <option value="">{c.chooseService}</option>
                    {[...new Set(services.map((service) => service.library))].map((library) => (
                      <optgroup key={library} label={library}>
                        {services
                          .filter((service) => service.library === library)
                          .map((service) => (
                            <option key={service.code} value={service.code}>
                              {locale === "ar" ? service.nameAr : service.nameFr}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
            );
          })}
        </fieldset>
        <label htmlFor={`${id}-reason`} className="ws-field ws-form__wide">
          {c.reason}
          <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={3} aria-describedby={`${id}-reason-hint`} />
          <span id={`${id}-reason-hint`}>
            {c.reasonHint}
          </span>
        </label>
        <Button type="submit" disabled={pending}>
          {c.submit}
        </Button>
        <Outcome state={state} locale={locale} />
      </form>
      </WorkspaceDisclosure>
    </div>
  );
}

function RetireForm({ row, locale, franchiseId }: { row: NeedQuestionRow; locale: Locale; franchiseId: string }) {
  const c = needCopy(locale);
  const [state, action, pending] = useActionState(retireNeedQuestionAction, idleState);
  const [key] = useState(newKey);
  const id = useId();
  return (
    <form action={action} className="ws-form" data-testid="need-question-retire">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="franchiseId" value={franchiseId} />
      <input type="hidden" name="idempotencyKey" value={key} />
      <input type="hidden" name="questionKey" value={row.questionKey} />
      <input type="hidden" name="domain" value={row.domain} />
      <input type="hidden" name="questionFr" value={row.questionFr} />
      <input type="hidden" name="questionAr" value={row.questionAr} />
      <p className="ws-form__wide"><strong>{c.retireTitle}</strong></p>
      <label htmlFor={`${id}-reason`} className="ws-field ws-form__wide">
        {c.retireReason}
        <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={2} />
      </label>
      <p>{c.retireNote}</p>
      <Button type="submit" variant="outline" disabled={pending}>
        {c.retire}
      </Button>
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
    latestByKey(rows.filter((row) => row.decision === "APPROVED"))
      .filter((row) => !row.retired)
      .map((row) => row.questionKey),
  );
  const id = useId();
  return (
    <section aria-labelledby={`${id}-title`} className="client-card" data-testid="need-question-list">
      <WorkspaceHeading id={`${id}-title`} Icon={ListChecks} tone="peach" title={c.listTitle} detail={rows.length === 0 && loaded !== null ? c.empty : c.lead} />
      {loaded === null ? (
        <p role="alert">{c.unreadable}</p>
      ) : rows.length === 0 ? null : (
        <ul className="ws-cards" data-wide="true">
          {rows.map((row) => {
            const status = statusOf(row);
            return (
              <li key={row.id} data-status={status}>
                <div className="ws-cards__head">
                  <h3>{locale === "ar" ? row.questionAr : row.questionFr}</h3>
                  <span className="client-status-chip" data-tone={status === "APPROVED" ? "mint" : status === "REJECTED" ? "coral" : "sky"}>{c.status[status]}</span>
                </div>
                <p>{domainLabel(row.domain, locale)}</p>
                {row.retired ? null : <Situations row={row} locale={locale} />}
                {row.decisionReason ? (
                  <p className="text-sm">
                    {c.decisionReason} : {row.decisionReason}
                  </p>
                ) : null}
                {latestIds.has(row.id) && onlineKeys.has(row.questionKey) && status === "APPROVED" ? <RetireForm row={row} locale={locale} franchiseId={franchiseId} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DecideRow({ row, franchiseLabel, locale }: { row: PendingNeedQuestion; franchiseLabel: string; locale: Locale }) {
  const [state, action, pending] = useActionState(decideNeedQuestionAction, idleState);
  const [key] = useState(newKey);
  const id = useId();
  const labels =
    locale === "ar"
      ? {
          franchise: "الامتياز",
          reason: "سبب القرار",
          approve: row.retired ? "قبول السحب" : "الموافقة والنشر",
          reject: "الرفض",
          retire: "طلب سحب",
          propose: "سؤال جديد",
          subject: "الموضوع",
          why: "سبب الطلب",
          results: {
            APPROVED: row.retired ? "تم سحب السؤال، ولن يُطرح بعد الآن." : "تم نشر السؤال.",
            REJECTED: "تم رفض الاقتراح.",
            FRANCHISE_NEED_QUESTION_SELF_APPROVAL_DENIED: "لا يمكنك قبول اقتراحك بنفسك.",
            FRANCHISE_NEED_QUESTION_ALREADY_DECIDED: "تم اتخاذ قرار بشأن هذا الاقتراح من قبل.",
            VALIDATION: "اكتب سبباً من 10 أحرف على الأقل.",
            ERROR: "لم تنجح العملية.",
          } as Record<string, string>,
        }
      : {
          franchise: "Franchise",
          reason: "Motif de la décision",
          approve: row.retired ? "Accepter le retrait" : "Approuver et publier",
          reject: "Refuser",
          retire: "Demande de retrait",
          propose: "Nouvelle question",
          subject: "Sujet",
          why: "Pourquoi",
          results: {
            APPROVED: row.retired ? "Question retirée : elle n’est plus posée." : "Question mise en ligne.",
            REJECTED: "Proposition refusée.",
            FRANCHISE_NEED_QUESTION_SELF_APPROVAL_DENIED: "Vous ne pouvez pas valider votre propre proposition.",
            FRANCHISE_NEED_QUESTION_ALREADY_DECIDED: "Cette proposition a déjà été décidée.",
            VALIDATION: "Écrivez un motif d'au moins 10 caractères.",
            ERROR: "L'opération n'a pas abouti.",
          } as Record<string, string>,
        };
  return (
    <li data-testid="need-question-decide-row">
      <div className="ws-cards__head">
        <h3>{locale === "ar" ? row.questionAr : row.questionFr}</h3>
        <span className="client-status-chip" data-tone={row.retired ? "coral" : "sky"}>{row.retired ? labels.retire : labels.propose}</span>
      </div>
      <dl className="ws-lines">
        <div><dt>{labels.franchise}</dt><dd><bdi>{franchiseLabel}</bdi></dd></div>
        <div><dt>{labels.subject}</dt><dd>{domainLabel(row.domain, locale)}</dd></div>
        <div><dt>{labels.why}</dt><dd>{row.reason}</dd></div>
      </dl>
      {row.retired ? null : <Situations row={row} locale={locale} />}
      <form action={action} className="client-stack">
        <input type="hidden" name="locale" value={locale} />
        <input type="hidden" name="versionId" value={row.id} />
        <input type="hidden" name="idempotencyKey" value={key} />
        <label htmlFor={`${id}-reason`} className="ws-field ws-form__wide">
          {labels.reason}
          <textarea id={`${id}-reason`} name="reason" required minLength={10} maxLength={1000} rows={2} />
        </label>
        <div className="ws-actions">
          <button type="submit" name="decision" value="APPROVED" className="admin-primary-cta" disabled={pending}>
            {labels.approve}
          </button>
          <button type="submit" name="decision" value="REJECTED" className="admin-soft-cta" disabled={pending}>
            {labels.reject}
          </button>
        </div>
        {state.status === "idle" ? null : state.status === "success" ? (
          <p role="status" className="text-sm">
            {labels.results[state.code ?? ""] ?? labels.results.ERROR}
          </p>
        ) : (
          <p role="alert" className="text-sm" data-tone="danger">
            {labels.results[state.code ?? ""] ?? labels.results.ERROR}
          </p>
        )}
      </form>
    </li>
  );
}

/** Matricia administrator: franchise proposals waiting for a decision. */
export function NeedQuestionDecisions({ locale, rows, franchiseLabels }: { locale: Locale; rows: PendingNeedQuestion[] | null; franchiseLabels: Readonly<Record<string, string>> }) {
  const id = useId();
  const ar = locale === "ar";
  return (
    <section aria-labelledby={`${id}-title`} className="client-card" data-testid="need-question-decisions">
      <WorkspaceHeading id={`${id}-title`} Icon={MessageCircleQuestion} tone="peach" title={ar ? "أسئلة الحاجة المقترحة من الامتيازات" : "Questions de besoin proposées par les franchises"} detail={ar
          ? "يُنشر كل سؤال بعد موافقة مسؤول غير مقترحه، مع المصادقة الثنائية."
          : "Chaque question est mise en ligne après l’accord d’un administrateur différent du proposant, avec double authentification."} />
      {rows === null ? (
        <p role="alert">{needCopy(locale).unreadable}</p>
      ) : rows.length === 0 ? (
        <p>{ar ? "لا يوجد اقتراح في الانتظار." : "Aucune proposition en attente."}</p>
      ) : (
        <ul className="ws-cards" data-wide="true">
          {rows.map((row) => (
            <DecideRow key={row.id} row={row} franchiseLabel={franchiseLabels[row.id] ?? (ar ? "امتياز غير متاح" : "Franchise indisponible")} locale={locale} />
          ))}
        </ul>
      )}
    </section>
  );
}
