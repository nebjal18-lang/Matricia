"use client";

import { PenLine } from "lucide-react";
import { useActionState,useEffect,useId,useRef,useState,type ReactNode } from "react";
import { evaluateWizard,WIZARDS,type WizardKind,type WizardPayload } from "@/modules/franchise/data/wizard/wizard-engine";
import { closeWizardDraft,saveWizardDraft,type WizardActionState } from "@/modules/franchise/screens/wizard/actions";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

export type WizardShellProps = {
  locale: Locale;
  franchiseId: string;
  kind: WizardKind;
  draft: { id: string; stepIndex: number; payload: WizardPayload; rowVersion: number } | null;
  /** Custom content for steps without plain fields (questions, rules, documents…), keyed by step key. */
  renderStep?: (stepKey: string, payload: WizardPayload, update: (patch: WizardPayload) => void) => ReactNode;
  /** Final submission, delegated to the governed command of this assistant. Receives the current payload and draft. */
  submit: (payload: WizardPayload, draft: { id: string; rowVersion: number } | null) => ReactNode;
  /** Choices known only at runtime (categories, questions…), keyed by field key; rendered as a list. */
  options?: Record<string, ReadonlyArray<{ value: string; label: string }>>;
};

const ERRORS: Record<string, [string, string]> = {
  VALIDATION: ["Certaines valeurs sont invalides.", "بعض القيم غير صالحة."],
  UNAUTHENTICATED: ["Votre session a expiré : reconnectez-vous.", "انتهت جلستكم: أعيدوا تسجيل الدخول."],
  FORBIDDEN: ["Cette action n'est pas autorisée pour votre franchise.", "هذا الإجراء غير مسموح لامتيازكم."],
  CONFLICT: ["Ce brouillon a été modifié ailleurs : rechargez la page.", "عُدِّلت هذه المسودة في مكان آخر: أعيدوا تحميل الصفحة."],
  FAILED: ["L'enregistrement a échoué. Réessayez.", "فشل الحفظ. أعيدوا المحاولة."],
};

/**
 * Generic step-by-step assistant: progress, guidance, per-step checks, server draft
 * (resume later) and a final review that lists blockers before submission.
 */
export function WizardShell({ locale, franchiseId, kind, draft, renderStep, submit, options }: WizardShellProps) {
  const ar = locale === "ar";
  const t = (fr: string, arText: string) => (ar ? arText : fr);
  const baseId = useId();
  const [payload, setPayload] = useState<WizardPayload>(draft?.payload ?? {});
  const [step, setStep] = useState(draft?.stepIndex ?? 0);
  const [saveState, saveAction, saving] = useActionState<WizardActionState, FormData>(saveWizardDraft, { status: "idle" });
  const [closeState, closeAction, closing] = useActionState<WizardActionState, FormData>(closeWizardDraft, { status: "idle" });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const evaluation = evaluateWizard(kind, payload, step, locale);
  const current = evaluation.steps[evaluation.current]!;
  const definition = WIZARDS[kind].steps[evaluation.current]!;
  const isReview = evaluation.current === evaluation.steps.length - 1;
  const draftId = saveState.status === "saved" ? saveState.draftId : draft?.id ?? "";
  const rowVersion = saveState.status === "saved" ? saveState.rowVersion : draft?.rowVersion ?? null;

  // Move focus to the step heading when the step changes (not on first render).
  const shownStep = evaluation.current;
  const lastFocusedStep = useRef(shownStep);
  useEffect(() => {
    if (lastFocusedStep.current === shownStep) return;
    lastFocusedStep.current = shownStep;
    headingRef.current?.focus();
  }, [shownStep]);

  const update = (patch: WizardPayload) => setPayload((previous) => ({ ...previous, ...patch }));
  const savedFields = (nextStep: number) => (
    <>
      <input type="hidden" name="uiLocale" value={locale} />
      <input type="hidden" name="franchiseId" value={franchiseId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="stepIndex" value={nextStep} />
      <input type="hidden" name="rowVersion" value={rowVersion ?? ""} />
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />
    </>
  );

  if (closeState.status === "closed") {
    return (
      <section className="client-card franchise-wizard" aria-live="polite">
        <h2>{t("Brouillon abandonné", "تم التخلي عن المسودة")}</h2>
        <p>{t("Vous pouvez recommencer cet assistant à tout moment.", "يمكنكم إعادة هذا المساعد في أي وقت.")}</p>
      </section>
    );
  }

  return (
    <section className="client-card franchise-wizard" aria-labelledby={`${baseId}-title`}>
      <header className="franchise-wizard-head">
        <p className="franchise-wizard-kicker">{evaluation.title}</p>
        <ol className="franchise-wizard-progress" aria-label={t("Étapes", "الخطوات")}>
          {evaluation.steps.map((item) => (
            <li key={item.key} data-state={item.index === evaluation.current ? "current" : item.complete && item.index < evaluation.current ? "done" : "todo"} aria-current={item.index === evaluation.current ? "step" : undefined}>
              {item.index <= evaluation.reachable ? (
                <button type="button" onClick={() => setStep(item.index)}>{item.index + 1}. {item.title}</button>
              ) : <span>{item.index + 1}. {item.title}</span>}
            </li>
          ))}
        </ol>
        <p className="sr-only" aria-live="polite">{t(`Étape ${evaluation.current + 1} sur ${evaluation.steps.length} : ${current.title}`, `الخطوة ${evaluation.current + 1} من ${evaluation.steps.length}: ${current.title}`)}</p>
      </header>

      <div className="ws-heading">
        <span className="ws-icon" data-tone="violet" aria-hidden><PenLine className="size-5" /></span>
        <div className="ws-heading__text">
          <h2 id={`${baseId}-title`} ref={headingRef} tabIndex={-1}>{current.title}</h2>
          <p className="franchise-wizard-help">{current.help}</p>
        </div>
      </div>

      {isReview ? (
        <div className="franchise-wizard-review">
          {evaluation.canSubmit ? (
            <p className="franchise-dash-ok">{t("Tout est complet. Vous pouvez envoyer.", "كل شيء مكتمل. يمكنكم الإرسال.")}</p>
          ) : (
            <>
              <p id={`${baseId}-blockers`}>{t("À compléter avant l'envoi :", "يجب إكماله قبل الإرسال:")}</p>
              <ul className="franchise-dash-missing">{evaluation.blockers.map((item) => <li key={item}>{item}</li>)}</ul>
            </>
          )}
          <p className="franchise-dash-note">{evaluation.outcome}</p>
          {evaluation.canSubmit && !saving ? submit(payload, draftId && rowVersion ? { id: draftId, rowVersion } : null) : null}
        </div>
      ) : (
        <div className="franchise-wizard-fields">
          {definition.fields.flatMap((field) => {
            const keys = field.bilingual ? [`${field.key}Fr`, `${field.key}Ar`] : [field.key];
            return keys.map((key) => {
              const label = `${field.label[ar ? 1 : 0]}${field.bilingual ? (key.endsWith("Fr") ? t(" (français)", " (بالفرنسية)") : t(" (arabe)", " (بالعربية)")) : ""}`;
              const value = typeof payload[key] === "string" ? (payload[key] as string) : "";
              const long = (field.minLength ?? 0) >= 10;
              const runtime = options?.[key];
              if (runtime) {
                return (
                  <label key={key} className="franchise-wizard-field">
                    <span>{label}</span>
                    <select value={value} onChange={(event) => update({ [key]: event.target.value })}>
                      <option value="">{t("Choisir…", "اختاروا…")}</option>
                      {runtime.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
                    </select>
                  </label>
                );
              }
              if (field.choices) {
                return (
                  <fieldset key={key} className="franchise-wizard-field franchise-wizard-choices">
                    <legend>{label}</legend>
                    {field.choices.map((choice) => (
                      <label key={choice.value} className="franchise-wizard-choice">
                        <input type="radio" name={`${baseId}-${key}`} value={choice.value} checked={value === choice.value} onChange={() => update({ [key]: choice.value })} />
                        <span><strong>{choice.label[ar ? 1 : 0]}</strong>{choice.hint ? <small>{choice.hint[ar ? 1 : 0]}</small> : null}</span>
                      </label>
                    ))}
                  </fieldset>
                );
              }
              return (
                <label key={key} className="franchise-wizard-field">
                  <span>{label}</span>
                  {long
                    ? <textarea value={value} dir={key.endsWith("Ar") ? "rtl" : key.endsWith("Fr") ? "ltr" : undefined} onChange={(event) => update({ [key]: event.target.value })} rows={3} />
                    : <input value={value} type={key === "email" ? "email" : "text"} dir={key.endsWith("Ar") ? "rtl" : key.endsWith("Fr") || key === "email" ? "ltr" : undefined} onChange={(event) => update({ [key]: event.target.value })} />}
                </label>
              );
            });
          })}
          {renderStep ? renderStep(current.key, payload, update) : null}
          {current.missing.length > 0 ? (
            <p className="franchise-dash-note">{t("Reste à remplir :", "بقي ملء:")} {current.missing.join(ar ? "، " : ", ")}</p>
          ) : null}
        </div>
      )}

      <div className="franchise-wizard-nav">
        {evaluation.current > 0 ? <button type="button" className="franchise-tool" onClick={() => setStep(evaluation.current - 1)}>{t("Retour", "رجوع")}</button> : null}
        {!isReview ? (
          <form action={saveAction} onSubmit={() => { if (current.complete) setStep(evaluation.current + 1); }}>
            {savedFields(current.complete ? evaluation.current + 1 : evaluation.current)}
            <button type="submit" className="franchise-tool franchise-tool-primary" disabled={saving || !current.complete} aria-describedby={!current.complete ? `${baseId}-next-hint` : undefined}>
              {saving ? t("Enregistrement…", "جارٍ الحفظ…") : t("Enregistrer et continuer", "حفظ ومتابعة")}
            </button>
            {!current.complete ? <span id={`${baseId}-next-hint`} className="franchise-dash-note">{t("Complétez les éléments manquants pour continuer.", "أكملوا العناصر الناقصة للمتابعة.")}</span> : null}
          </form>
        ) : null}
        {draftId && rowVersion ? (
          <form action={closeAction}>
            <input type="hidden" name="uiLocale" value={locale} />
            <input type="hidden" name="draftId" value={draftId} />
            <input type="hidden" name="rowVersion" value={rowVersion} />
            <input type="hidden" name="outcome" value="DISCARDED" />
            <button type="submit" className="franchise-tool" disabled={closing}>{t("Abandonner le brouillon", "التخلي عن المسودة")}</button>
          </form>
        ) : null}
      </div>
      <p className="franchise-dash-note" role="status" aria-live="polite">
        {saveState.status === "saved" ? t("Brouillon enregistré : vous pouvez quitter et reprendre plus tard.", "حُفظت المسودة: يمكنكم المغادرة والعودة لاحقاً.") : null}
        {saveState.status === "error" ? ERRORS[saveState.reason]![ar ? 1 : 0] : null}
        {closeState.status === "error" ? ERRORS[closeState.reason]![ar ? 1 : 0] : null}
      </p>
    </section>
  );
}
