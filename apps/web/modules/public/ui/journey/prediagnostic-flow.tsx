"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, Factory, Lock, Monitor, MoreHorizontal, ShieldCheck, ShoppingCart } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getPublicJourneyCopy } from "@/modules/public/data/journey/copy";
import { diagnosticOptionIds as optionIds } from "@/modules/public/data/journey/diagnostic-contract";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { activeDomainQuestions, diagnosticDomainIds, domainQuestionBank, isSpecificDomain, type DiagnosticDomainId, type DomainTemplateKey } from "@/modules/public/data/journey/diagnostic-domains";
import { buildDiagnosticHandoff } from "@/modules/public/data/journey/diagnostic-handoff";
import { computeDomainPriorities, type TeamSize } from "@/modules/public/data/journey/diagnostic-priorities";
import {
  diagnosticQuestionIds as questionIds,
  diagnosticStepId,
  diagnosticSteps,
  diagnosticStorageKey as storageKey,
  domainAnswersForSave,
  emptyDiagnostic as initial,
  isDiagnosticComplete,
  legacyDiagnosticStorageKeyV2,
  migrateDiagnosticV2,
  parseStoredDiagnostic,
  type DiagnosticAnswer as Answer,
  type DiagnosticQuestionId as QuestionId,
  type DiagnosticStepId,
  type StoredDiagnostic as Stored,
} from "./diagnostic-storage";
import { AnalyzingView, DetailView, HonestStatesView, RecapView, RecoveryStatesView, ResultView, SaveView, computePriorities, type OrganizationOption, type PriorityKey, type SaveState } from "./prediagnostic-phases";
import { DomainRecapView, DomainResultView } from "./prediagnostic-domain-views";
import styles from "./diagnostic-premium.module.css";

const legacyKeys = [legacyDiagnosticStorageKeyV2, "matricia.public-diagnostic", "matricia.public-diagnostic.fr", "matricia.public-diagnostic.ar"];
const legacyQuestionIds = ["goals", "sector", "team_size", "priority_tracking", "sales_tracking", "backup_restore", "decision_trace", "next_action"] as const;
/** Estimation affichée tant que le domaine n'est pas choisi (choix + contexte + 5 questions). */
const estimatedTotal = 8;
type Phase = "questions" | "recap" | "analyzing" | "result" | "detail" | "save" | "honest" | "recovery";

/** Brouillons antérieurs à la v2 (réponses indexées par libellé) : convertis vers v2 puis migrés en v3 « bilan général ». */
function convertLegacy(raw: string, locale: Locale): Stored | null {
  try {
    const value = JSON.parse(raw) as { version?: number; expiresAt?: number; step?: number; answers?: Record<string, Answer>; locale?: Locale };
    if (value.version === 2) return migrateDiagnosticV2(value as Record<string, unknown>);
    if (!value.expiresAt || value.expiresAt <= Date.now() || !value.answers) return null;
    const source = getPublicJourneyCopy(value.locale === "ar" ? "ar" : locale).diagnostic.questions;
    const answers: Partial<Record<QuestionId, Answer>> = {};
    for (const [rawIndex, rawAnswer] of Object.entries(value.answers)) {
      const index = Number(rawIndex), id = legacyQuestionIds[index];
      if (!id || !(typeof rawAnswer === "string" || Array.isArray(rawAnswer) && rawAnswer.every((entry) => typeof entry === "string"))) continue;
      if (id === "next_action") answers[id] = rawAnswer;
      else {
        const labels = source[questionIds.indexOf(id)]?.[2] ?? [];
        const ids = optionIds[id];
        const convert = (label: string) => ids[labels.indexOf(label)] ?? "";
        const converted = Array.isArray(rawAnswer) ? rawAnswer.map(convert).filter(Boolean) : convert(rawAnswer);
        if (Array.isArray(converted) ? converted.length : converted) answers[id] = converted;
      }
    }
    return migrateDiagnosticV2({ version: 2, expiresAt: value.expiresAt, step: Math.min(Math.max(value.step ?? 0, 0), questionIds.length), answers });
  } catch { return null; }
}

const isTemplate = (id: DiagnosticStepId): id is DomainTemplateKey => !(questionIds as readonly string[]).includes(id) && id !== "domain";

export function PrediagnosticFlow({ locale, organizations = [], authenticated = false, resumeSave = false, saveAction, saveDomainAction }: { locale: Locale; organizations?: OrganizationOption[]; authenticated?: boolean; resumeSave?: boolean; saveAction?: (state: SaveState, data: FormData) => Promise<SaveState>; saveDomainAction?: (state: SaveState, data: FormData) => Promise<SaveState> }) {
  const copy = getPublicJourneyCopy(locale).diagnostic;
  const d = getDiagnosticDomainCopy(locale);
  const router = useRouter();
  const [state, setState] = useState<Stored>(() => initial());
  const [phase, setPhase] = useState<Phase>("questions");
  const [detailKey, setDetailKey] = useState<PriorityKey>("organization");
  const [analyzeKey, setAnalyzeKey] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const clearStored = useCallback(() => {
    try {
      window.localStorage.removeItem(storageKey);
      for (const key of legacyKeys) {
        window.localStorage.removeItem(key);
        window.sessionStorage.removeItem(key);
      }
    } catch { setStorageAvailable(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        let restored = parseStoredDiagnostic(window.localStorage.getItem(storageKey));
        if (!restored) {
          for (const key of legacyKeys) {
            const raw = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
            if (raw) {
              restored = convertLegacy(raw, locale);
              if (restored) break;
            }
          }
        }
        for (const key of legacyKeys) {
          window.localStorage.removeItem(key);
          window.sessionStorage.removeItem(key);
        }
        if (restored) {
          setState(restored);
          if (isDiagnosticComplete(restored)) setPhase(resumeSave ? "save" : "result");
        }
      } catch { setStorageAvailable(false); }
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [locale, resumeSave]);

  useEffect(() => {
    if (!loaded || !storageAvailable) return;
    try { window.localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch { window.setTimeout(() => { setStorageAvailable(false); setPhase("recovery"); }, 0); }
  }, [state, loaded, storageAvailable]);

  const goQuestions = useCallback((step = 0) => {
    setPhase("questions");
    setState((current) => ({ ...current, step, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 }));
  }, []);
  const eraseAll = useCallback(() => {
    clearStored();
    setState(initial());
    setPhase("questions");
  }, [clearStored]);

  const steps = diagnosticSteps(state);
  const complete = isDiagnosticComplete(state);
  const assistHref = `/${locale}/besoin?source=diagnostic`;

  if (!loaded) {
    return (
      <main id="contenu-principal" className={`${styles.page} diagnostic-premium-page`} dir={locale === "ar" ? "rtl" : "ltr"} aria-busy="true">
        <div className={styles.shell}>
          <p className={styles.eyebrow}><span className={styles.eyebrowMark} aria-hidden="true" />{copy.eyebrow}</p>
          <h1 className={styles.heroTitle}>{copy.title}</h1>
          <p className={styles.loading}>{locale === "fr" ? "Chargement de votre bilan…" : "جارٍ تحميل تقييمكم…"}</p>
        </div>
      </main>
    );
  }

  if (phase === "recap" && isSpecificDomain(state.domain)) {
    return (
      <DomainRecapView
        locale={locale}
        state={state}
        domain={state.domain}
        onEdit={(step) => goQuestions(step)}
        onBack={() => goQuestions(steps.length - 1)}
        onAnalyze={() => { setPhase("result"); router.push(`/${locale}/diagnostic/resultat`); }}
      />
    );
  }

  if (phase === "recap") {
    return (
      <RecapView
        locale={locale}
        answers={state.answers}
        onEdit={(index) => goQuestions(diagnosticStepId(state, questionIds[index]))}
        onBack={() => goQuestions(steps.length - 1)}
        onAnalyze={() => { setAnalyzeKey((value) => value + 1); setPhase("analyzing"); }}
      />
    );
  }

  if (phase === "analyzing") {
    return (
      <AnalyzingView
        key={analyzeKey}
        locale={locale}
        answers={state.answers}
        onDone={() => {
          setPhase("result");
          router.push(`/${locale}/diagnostic/resultat`);
        }}
        onRetry={() => setAnalyzeKey((value) => value + 1)}
        onBack={() => setPhase("recap")}
      />
    );
  }

  if (phase === "detail") {
    return <DetailView locale={locale} priority={detailKey} answers={state.answers} onBack={() => setPhase("result")} />;
  }

  if (phase === "save") {
    const domainSave = domainAnswersForSave(state);
    const domainPayload = domainSave && isSpecificDomain(state.domain)
      ? { answers: JSON.stringify(domainSave), priorityTitles: computeDomainPriorities(state.domain, state.domainAnswers, state.answers.team_size as TeamSize | undefined).map((priority) => priority.key === "verify" ? d.verifyChain.title : d.chain[priority.key].title) }
      : undefined;
    return (
      <SaveView
        locale={locale}
        answers={state.answers}
        domainPayload={domainPayload}
        organizations={organizations}
        authenticated={authenticated}
        saveAction={domainPayload ? saveDomainAction : saveAction}
        onSaved={clearStored}
        onBack={() => setPhase("result")}
      />
    );
  }

  if (phase === "honest") {
    return <HonestStatesView locale={locale} onEdit={() => goQuestions(0)} onAssist={() => router.push(assistHref)} />;
  }

  if (phase === "recovery") {
    return (
      <RecoveryStatesView
        locale={locale}
        onRetry={() => { setStorageAvailable(true); setPhase(complete ? "result" : "questions"); }}
        onContinue={() => setPhase(complete ? "result" : "questions")}
        onReconnect={() => router.push(`/${locale}/connexion?next=${encodeURIComponent(`/${locale}/diagnostic`)}`)}
      />
    );
  }

  if ((phase === "result" || complete) && isSpecificDomain(state.domain)) {
    return (
      <DomainResultView
        locale={locale}
        state={state}
        domain={state.domain}
        onEdit={() => setPhase("recap")}
        onChangeDomain={() => goQuestions(0)}
        onSave={() => setPhase("save")}
        onErase={eraseAll}
      />
    );
  }

  if (phase === "result" || complete) {
    const priorities = computePriorities(state.answers);
    if (!priorities.length) {
      return <HonestStatesView locale={locale} onEdit={() => goQuestions(0)} onAssist={() => router.push(assistHref)} />;
    }
    return (
      <ResultView
        locale={locale}
        answers={state.answers}
        storageAvailable={storageAvailable}
        assistHref={buildDiagnosticHandoff(locale, { domain: "general", domainAnswers: {}, generalPriority: priorities[0] }).href}
        onEdit={() => goQuestions(0)}
        onDetail={(key) => { setDetailKey(key); setPhase("detail"); }}
        onSave={() => setPhase("save")}
        onErase={eraseAll}
      />
    );
  }

  const stepId = steps[state.step];
  if (!stepId) {
    return <RecoveryStatesView locale={locale} onRetry={() => goQuestions(0)} onContinue={() => goQuestions(0)} onReconnect={() => router.push(`/${locale}/connexion`)} />;
  }
  const total = state.domain ? steps.length : estimatedTotal;
  const stepLabel = (id: DiagnosticStepId) => id === "domain" ? d.domainQuestion.short : isTemplate(id) ? d.shortLabels[id] : copy.questionLabels[id];
  const domainContext = isSpecificDomain(state.domain) && isTemplate(stepId) ? d.domainQuestionContext(d.domains[state.domain][0]) : null;
  const followUp = isSpecificDomain(state.domain) && isTemplate(stepId) && domainQuestionBank(state.domain).some((question) => question.id === stepId && question.followUpOf);

  let title: string, help: string, multi = false, icons = false;
  let choices: { id: string; label: string; description?: string }[] = [];
  let answer: Answer | undefined;
  if (stepId === "domain") {
    title = d.domainQuestion.label; help = d.domainQuestion.help;
    choices = diagnosticDomainIds.map((id) => ({ id, label: d.domains[id][0], description: d.domains[id][1] }));
    answer = state.domain ?? undefined;
  } else if (isTemplate(stepId)) {
    title = d.questions[stepId].label; help = d.questions[stepId].help;
    const question = isSpecificDomain(state.domain) ? activeDomainQuestions(state.domain, state.domainAnswers).find((entry) => entry.id === stepId) : undefined;
    choices = (question?.options ?? []).map((id) => ({ id, label: d.options[id] ?? id }));
    answer = state.domainAnswers[stepId];
  } else {
    const question = copy.questions[questionIds.indexOf(stepId)];
    title = String(question?.[0] ?? ""); help = String(question?.[1] ?? "");
    choices = stepId === "next_action" ? [] : optionIds[stepId].map((id, index) => ({ id, label: question?.[2]?.[index] ?? id }));
    multi = stepId === "goals"; icons = stepId === "sector";
    answer = state.answers[stepId];
  }
  const canProceed = choices.length ? Boolean(Array.isArray(answer) ? answer.length : answer) : typeof answer === "string" && answer.trim().length >= 3;
  const setAnswer = (value: Answer) => setState((current) => {
    if (stepId === "domain") {
      const domain = value as DiagnosticDomainId;
      if (domain === current.domain) return current;
      const context = { ...(current.answers.sector ? { sector: current.answers.sector } : {}), ...(current.answers.team_size ? { team_size: current.answers.team_size } : {}) };
      return { ...current, domain, answers: context, domainAnswers: {} };
    }
    if (isTemplate(stepId)) return { ...current, domainAnswers: { ...current.domainAnswers, [stepId]: String(value) } };
    return { ...current, answers: { ...current.answers, [stepId]: value } };
  });
  const progressPct = ((state.step + 1) / total) * 100;
  const trustIcons = [Lock, Monitor, ShieldCheck] as const;

  return (
    <main id="contenu-principal" className={`${styles.page} diagnostic-premium-page`} dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span className={styles.eyebrowMark} aria-hidden="true" />{copy.eyebrow}</p>
            <h1 className={styles.heroTitle}>{copy.title}</h1>
            <p className={styles.heroIntro}>{copy.intro}</p>
          </div>
          <p className={styles.script} aria-hidden="true">{copy.scriptNote}</p>
        </header>

        <div className={styles.board}>
          <section className={styles.card} aria-labelledby="diagnostic-question" data-step={stepId}>
            <div className={styles.cardHead}>
              <p className={styles.cardEyebrow}>{stepLabel(stepId)}{followUp ? ` · ${d.followUpBadge}` : ""}</p>
              <p className={styles.progressMeta} aria-live="polite">{copy.progress(state.step + 1, total)}</p>
            </div>
            <div className={styles.progressTrack} aria-hidden="true"><span className={styles.progressFill} style={{ width: `${progressPct}%` }} /></div>
            <p className={styles.progressPct} style={{ ["--progress" as string]: progressPct }}>{copy.percent(state.step + 1, total)}</p>
            {!storageAvailable ? <p role="status" className={styles.note}>{locale === "fr" ? "La sauvegarde locale est indisponible. Vous pouvez continuer en gardant cette page ouverte." : "الحفظ المحلي غير متاح. يمكنكم المتابعة مع إبقاء الصفحة مفتوحة."}</p> : null}
            {domainContext ? <p className={styles.note} data-domain-context>{domainContext}</p> : null}
            <h2 id="diagnostic-question" className={styles.question}>{title}</h2>
            <p className={styles.questionHelp} id="diagnostic-question-help">{help}</p>
            {choices.length ? (
              <Choices key={stepId} label={title} choices={choices} value={answer} multi={multi} icons={icons} onChange={setAnswer} />
            ) : (
              <textarea aria-labelledby="diagnostic-question" aria-describedby="diagnostic-question-help" className={styles.textarea} autoFocus value={typeof answer === "string" ? answer : ""} onChange={(event) => setAnswer(event.target.value.slice(0, 500))} rows={5} maxLength={500} />
            )}
            <div className={styles.actions}>
              {state.step > 0 ? (
                <button type="button" className={styles.back} onClick={() => setState((current) => ({ ...current, step: current.step - 1 }))}>
                  <ArrowLeft className="rtl-mirror" aria-hidden="true" size={16} />{copy.back}
                </button>
              ) : (
                <Link className={styles.back} href={`/${locale}`}>
                  <ArrowLeft className="rtl-mirror" aria-hidden="true" size={16} />{copy.back}
                </Link>
              )}
              <button
                type="button"
                className={styles.continue}
                disabled={!canProceed}
                onClick={() => {
                  const next = { ...state, step: state.step + 1, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 };
                  setState(next);
                  try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch { setStorageAvailable(false); }
                  if (isDiagnosticComplete(next)) setPhase("recap");
                }}
              >
                {copy.next}
                <ArrowRight className="rtl-mirror" aria-hidden="true" size={18} />
              </button>
            </div>
          </section>

          <aside className={styles.side}>
            <div className={styles.rail}>
              <p className={styles.railTitle}>{copy.railTitle}</p>
              <ol className={styles.steps}>
                {steps.map((id, index) => (
                  <li key={id} className={index === state.step ? `${styles.step} ${styles.stepCurrent}` : index < state.step ? `${styles.step} ${styles.stepDone}` : styles.step} aria-current={index === state.step ? "step" : undefined}>
                    <span className={styles.stepNum}>{index < state.step ? "✓" : index + 1}</span>
                    <strong>
                      {stepLabel(id)}
                      {index === state.step ? <em className={styles.stepStatus}>{copy.currentStep}</em> : null}
                    </strong>
                  </li>
                ))}
              </ol>
            </div>
            <div className={styles.trust}>
              <span className={styles.trustRays} aria-hidden="true" />
              <p className={styles.trustTitle}>{copy.aboutTitle}</p>
              <ul className={styles.trustList}>
                {copy.aboutItems.map((item, index) => {
                  const Icon = trustIcons[index] ?? ShieldCheck;
                  return (
                    <li key={item} className={styles.trustItem}>
                      <Icon aria-hidden="true" size={16} strokeWidth={2.2} />
                      <span>{item}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </aside>
        </div>
      </div>
      <footer className={styles.pageFooter}>
        <p className={styles.pageFooterBrand}>{copy.footerBrand}</p>
        <p className={styles.pageFooterTag}>{copy.footerTag}</p>
      </footer>
    </main>
  );
}

function Choices({ label, choices, value, multi, icons = false, onChange }: { label: string; choices: readonly { id: string; label: string; description?: string }[]; value: Answer | undefined; multi: boolean; icons?: boolean; onChange: (value: Answer) => void }) {
  const selected = Array.isArray(value) ? value : value ? [value] : [];
  const sectorIcons = [Factory, ShoppingCart, Monitor, Building2, MoreHorizontal];
  return (
    <div className={styles.choices} role={multi ? "group" : "radiogroup"} aria-label={label}>
      {choices.map((choice, index) => {
        const checked = selected.includes(choice.id);
        const Icon = icons ? sectorIcons[index] ?? MoreHorizontal : null;
        return (
          <button
            key={choice.id}
            type="button"
            role={multi ? undefined : "radio"}
            aria-pressed={multi ? checked : undefined}
            aria-checked={multi ? undefined : checked}
            tabIndex={multi || checked || !selected.length && index === 0 ? 0 : -1}
            className={checked ? `${styles.choice} ${styles.choiceSelected}` : styles.choice}
            data-choice={choice.id}
            onKeyDown={(event) => {
              if (multi || !["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const direction = event.key === "Home" ? -index : event.key === "End" ? choices.length - 1 - index : ["ArrowDown", "ArrowRight"].includes(event.key) ? 1 : -1;
              const nextIndex = (index + direction + choices.length) % choices.length;
              onChange(choices[nextIndex]!.id);
              event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("[role=radio]")[nextIndex]?.focus();
            }}
            onClick={() => multi ? onChange(checked ? selected.filter((item) => item !== choice.id) : [...selected, choice.id]) : onChange(choice.id)}
          >
            {Icon ? (
              <span className={styles.choiceLabel}>
                <Icon className={styles.choiceIcon} aria-hidden="true" size={18} strokeWidth={1.8} />
                <span>{choice.label}</span>
              </span>
            ) : choice.description ? (
              <span className={styles.choiceLabel} style={{ flexDirection: "column", alignItems: "flex-start" }}>
                <span>{choice.label}</span>
                <small className={styles.questionHelp} style={{ margin: 0 }}>{choice.description}</small>
              </span>
            ) : (
              <span>{choice.label}</span>
            )}
            <span className={styles.choiceRadio} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
