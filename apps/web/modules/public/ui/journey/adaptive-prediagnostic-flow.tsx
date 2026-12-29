"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ArrowLeft, ArrowRight, Lock, Monitor, ShieldCheck } from "lucide-react";
import type { Bilingual, DomainId, EvaluationResult, MaturityScore, PresentedQuestion } from "@matricia/prediagnostic-engine";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getPublicJourneyCopy } from "@/modules/public/data/journey/copy";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { diagnosticDomainIds, type DiagnosticDomainId } from "@/modules/public/data/journey/diagnostic-domains";
import { getAdaptivePrediagnosticCopy } from "@/modules/public/data/prediagnostic/copy";
import type { PrediagnosticServiceLabel, PrediagnosticStepResponse } from "@/modules/public/data/prediagnostic/evaluate";
import { buildPrediagnosticHandoff } from "@/modules/public/data/prediagnostic/handoff";
import {
  adaptivePrediagnosticStorageKey as storageKey,
  answeredCount,
  emptyAdaptiveDraft,
  parseAdaptiveDraft,
  stepBack,
  switchToDomain,
  touchDraft,
  type AdaptiveDraft,
} from "./adaptive-prediagnostic-storage";
import { PrediagnosticSaveBlock, type PrediagnosticAccount, type SavePrediagnosticAction } from "./adaptive-prediagnostic-save";
import { Choices } from "./prediagnostic-choices";
import { PrediagnosticScore } from "./prediagnostic-score";
import styles from "./diagnostic-premium.module.css";

export type PrediagnosticSetup = { version: number; sectors: readonly (Bilingual & { code: string })[]; sizes: readonly (Bilingual & { code: string })[] };
type StepAction = (input: unknown) => Promise<PrediagnosticStepResponse>;
type Phase = "loading" | "resume" | "domain" | "sector" | "size" | "flow";
type ErrorCode = "RULES_UNAVAILABLE" | "RULES_CHANGED" | "INVALID_STATE" | "NETWORK";
type Evaluation =
  | { status: "pending"; key: string }
  | { status: "ready"; key: string; evaluation: EvaluationResult; services: Record<string, PrediagnosticServiceLabel>; score: MaturityScore | null }
  | { status: "error"; key: string; code: ErrorCode };
type ResultEvaluation = Extract<EvaluationResult, { kind: "result" }>;

const trustIcons = [Lock, Monitor, ShieldCheck] as const;

function engineInput(locale: Locale, draft: AdaptiveDraft) {
  return {
    locale,
    rulesVersion: draft.rulesVersion,
    domain: draft.domain,
    sector: draft.sector,
    size: draft.size,
    generalAnswers: draft.generalAnswers,
    declinedDomains: draft.declinedDomains,
    answers: draft.answers,
    ...(draft.start ? { start: draft.start } : {}),
  };
}

/**
 * Public adaptive prediagnostic. The visitor only chooses among listed situations; every next question and
 * the result are decided on the server by the published rules. Answers stay on this device as codes.
 */
export function AdaptivePrediagnosticFlow({ locale, setup, evaluateAction, account, saveAction, resumeSave = false }: {
  locale: Locale; setup: PrediagnosticSetup | null; evaluateAction: StepAction;
  account?: PrediagnosticAccount; saveAction?: SavePrediagnosticAction;
  /** Back from sign-in or organisation set-up: reopen the draft directly at its save block. */
  resumeSave?: boolean;
}) {
  const base = getPublicJourneyCopy(locale).diagnostic;
  const copy = getAdaptivePrediagnosticCopy(locale);
  const domains = getDiagnosticDomainCopy(locale);
  const dir = locale === "ar" ? "rtl" : "ltr";
  const text = useCallback((value: Bilingual) => value[locale], [locale]);
  const [draft, setDraft] = useState<AdaptiveDraft>(() => emptyAdaptiveDraft(setup?.version ?? 1));
  const [phase, setPhase] = useState<Phase>("loading");
  const [notice, setNotice] = useState<ErrorCode | null>(null);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [pick, setPick] = useState<string | undefined>(undefined);
  const [retry, setRetry] = useState(0);
  const [focusSave, setFocusSave] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // A server refresh hands a new action reference; the current step must not be evaluated again for it.
  const actionRef = useRef(evaluateAction);
  useEffect(() => { actionRef.current = evaluateAction; }, [evaluateAction]);

  const rulesVersion = setup?.version ?? null;
  // Restores the draft once per rules version: a server refresh of the page must not reopen the resume prompt.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (rulesVersion === null) { setPhase("domain"); return; }
      try {
        const restored = parseAdaptiveDraft(window.localStorage.getItem(storageKey));
        if (restored && restored.rulesVersion !== rulesVersion) {
          window.localStorage.removeItem(storageKey);
          setNotice("RULES_CHANGED");
          setPhase("domain");
        } else if (restored && restored.domain && resumeSave && restored.sector && restored.size) {
          setDraft(restored);
          setFocusSave(true);
          setPhase("flow");
        } else if (restored && restored.domain) {
          setDraft(restored);
          setPhase("resume");
        } else {
          setPhase("domain");
        }
      } catch {
        setStorageAvailable(false);
        setPhase("domain");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [rulesVersion, resumeSave]);

  useEffect(() => {
    if (phase === "loading" || phase === "resume" || !storageAvailable) return;
    try { window.localStorage.setItem(storageKey, JSON.stringify(draft)); }
    catch { window.setTimeout(() => setStorageAvailable(false), 0); }
  }, [draft, phase, storageAvailable]);

  const key = phase === "flow" ? JSON.stringify(engineInput(locale, draft)) : null;
  useEffect(() => {
    if (!key) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setEvaluation({ status: "pending", key });
      actionRef.current(JSON.parse(key) as unknown)
        .then((response) => {
          if (!active) return;
          setEvaluation(response.ok
            ? { status: "ready", key, evaluation: response.evaluation, services: response.services, score: response.score }
            : { status: "error", key, code: response.code });
        })
        .catch(() => { if (active) setEvaluation({ status: "error", key, code: "NETWORK" }); });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [key, retry]);

  const current = evaluation && evaluation.key === key ? evaluation : null;
  const questionId = current?.status === "ready" && current.evaluation.kind === "question" ? current.evaluation.question.id : null;
  const screen = phase === "flow" ? (current?.status === "ready" ? `${current.evaluation.kind}:${questionId ?? ""}` : current?.status ?? "pending") : phase;
  useEffect(() => {
    if (screen === "pending" || screen === "loading") return;
    if (focusSave && screen.startsWith("result")) return;
    headingRef.current?.focus();
  }, [screen, focusSave]);

  const update = useCallback((next: (value: AdaptiveDraft) => AdaptiveDraft) => {
    setPick(undefined);
    setDraft((value) => touchDraft(next(value)));
  }, []);
  const restart = useCallback(() => {
    try { window.localStorage.removeItem(storageKey); } catch { setStorageAvailable(false); }
    setPick(undefined);
    setNotice(null);
    setEvaluation(null);
    setDraft(emptyAdaptiveDraft(setup?.version ?? 1));
    setPhase("domain");
  }, [setup]);
  const back = useCallback(() => {
    const previous = stepBack(draft);
    if (previous === "setup") { setPhase("size"); return; }
    update(() => previous);
  }, [draft, update]);
  const changeTopic = useCallback(() => {
    update((value) => {
      const next = { ...value, domain: null, answers: [], generalAnswers: [], declinedDomains: [], fromGeneral: false };
      delete next.start;
      return next;
    });
    setPhase("domain");
  }, [update]);

  const domainName = (id: DiagnosticDomainId) => domains.domains[id][0];
  const topic = draft.domain && draft.domain !== "general" ? domainName(draft.domain) : copy.generalShort;
  const shell = (content: ReactNode, busy = false) => (
    <main id="contenu-principal" className={`${styles.page} ${styles.questionsPage} diagnostic-premium-page`} dir={dir} aria-busy={busy || undefined} data-prediagnostic="adaptive">
      <div className={styles.shell}>
        <header className={styles.heroCompact}>
          <p className={styles.eyebrow}><span className={styles.eyebrowMark} aria-hidden="true" />{base.eyebrow}</p>
          <p className={styles.heroTitleCompact}>{base.title}</p>
          <p className={styles.heroIntroCompact}>{base.intro}</p>
        </header>
        {content}
      </div>
      <footer className={styles.pageFooterCompact}>
        <p className={styles.pageFooterBrand}>{base.footerBrand}</p>
      </footer>
    </main>
  );
  const rail = (
    <aside className={styles.side}>
      <div className={styles.trustCompact}>
        <p className={styles.trustTitle}>{base.aboutTitle}</p>
        <ul className={styles.trustList}>
          {base.aboutItems.map((item, index) => {
            const Icon = trustIcons[index] ?? ShieldCheck;
            return <li key={item} className={styles.trustItem}><Icon aria-hidden="true" size={16} strokeWidth={2.2} /><span>{item}</span></li>;
          })}
        </ul>
      </div>
    </aside>
  );

  if (phase === "loading") {
    return shell(<p className={styles.loading}>{copy.thinking}</p>, true);
  }

  if (!setup) {
    return shell(
      <section className={styles.card} aria-labelledby="prediagnostic-title">
        <h1 id="prediagnostic-title" ref={headingRef} tabIndex={-1} className={styles.question}>{copy.result.emptyTitle}</h1>
        <p className={styles.note} role="status">{copy.errors.RULES_UNAVAILABLE}</p>
        <div className={styles.stackActions}>
          <Link className={styles.primaryWide} href={`/${locale}/besoin?source=diagnostic`}>{copy.result.describe}</Link>
        </div>
      </section>,
    );
  }

  if (phase === "resume") {
    return shell(
      <section className={styles.card} aria-labelledby="prediagnostic-title">
        <h1 id="prediagnostic-title" ref={headingRef} tabIndex={-1} className={styles.question}>{copy.resume.title}</h1>
        <p className={styles.questionHelp} role="status">{copy.resume.intro(answeredCount(draft))}</p>
        <div className={styles.actions}>
          <button type="button" className={styles.back} onClick={restart}>{copy.resume.fresh}</button>
          <button type="button" className={styles.continue} onClick={() => setPhase(draft.sector && draft.size ? "flow" : draft.sector ? "size" : "sector")}>
            {copy.resume.continue}<ArrowRight className="rtl-mirror" aria-hidden="true" size={18} />
          </button>
        </div>
      </section>,
    );
  }

  if (phase === "domain" || phase === "sector" || phase === "size") {
    const setupStep = {
      domain: {
        short: copy.domainShort, label: domains.domainQuestion.label, help: domains.domainQuestion.help,
        choices: diagnosticDomainIds.map((id) => ({ id, label: domains.domains[id][0], description: domains.domains[id][1] })),
        value: draft.domain ?? undefined,
      },
      sector: { short: copy.sectorQuestion.short, label: copy.sectorQuestion.label, help: copy.sectorQuestion.help, choices: setup.sectors.map((sector) => ({ id: sector.code, label: text(sector) })), value: draft.sector ?? undefined },
      size: { short: copy.sizeQuestion.short, label: copy.sizeQuestion.label, help: copy.sizeQuestion.help, choices: setup.sizes.map((size) => ({ id: size.code, label: text(size) })), value: draft.size ?? undefined },
    }[phase];
    const order: Phase[] = ["domain", "sector", "size"];
    const index = order.indexOf(phase);
    const chosen = pick ?? setupStep.value;
    const proceed = () => {
      if (!chosen) return;
      if (phase === "domain") {
        const domain = chosen as DiagnosticDomainId;
        update((value) => {
          if (value.domain === domain) return value;
          const next = { ...value, domain, answers: [], generalAnswers: [], declinedDomains: [], fromGeneral: false };
          delete next.start;
          return next;
        });
        setPhase(draft.sector && draft.size ? "flow" : "sector");
      } else if (phase === "sector") {
        update((value) => value.sector === chosen ? value : { ...value, sector: chosen, answers: [], generalAnswers: [], declinedDomains: [], fromGeneral: false });
        setPhase("size");
      } else {
        update((value) => value.size === chosen ? value : { ...value, size: chosen, answers: [], generalAnswers: [], declinedDomains: [], fromGeneral: false });
        setPhase("flow");
      }
    };
    return shell(
      <div className={styles.board}>
        <section className={styles.card} aria-labelledby="prediagnostic-title" data-step={phase}>
          <p className={styles.cardEyebrow}>{setupStep.short}</p>
          {notice ? <p className={styles.note} role="status">{copy.errors[notice]}</p> : null}
          {!storageAvailable ? <p className={styles.note} role="status">{copy.storageUnavailable}</p> : null}
          <h1 id="prediagnostic-title" ref={headingRef} tabIndex={-1} className={styles.question}>{setupStep.label}</h1>
          <p className={styles.questionHelp}>{setupStep.help}</p>
          <Choices key={phase} label={setupStep.label} choices={setupStep.choices} value={chosen} multi={false} onChange={(value) => setPick(String(value))} />
          <div className={styles.actions}>
            {index > 0 ? (
              <button type="button" className={styles.back} onClick={() => { setPick(undefined); setPhase(order[index - 1] ?? "domain"); }}>
                <ArrowLeft className="rtl-mirror" aria-hidden="true" size={16} />{base.back}
              </button>
            ) : (
              <Link className={styles.back} href={`/${locale}`}><ArrowLeft className="rtl-mirror" aria-hidden="true" size={16} />{base.back}</Link>
            )}
            <button type="button" className={styles.continue} disabled={!chosen} onClick={proceed}>
              {base.next}<ArrowRight className="rtl-mirror" aria-hidden="true" size={18} />
            </button>
          </div>
        </section>
        {rail}
      </div>,
    );
  }

  if (!current || current.status === "pending") {
    return shell(
      <div className={styles.board}>
        <section className={styles.card} aria-labelledby="prediagnostic-title">
          <h1 id="prediagnostic-title" className={styles.question}>{topic}</h1>
          <p className={styles.loading} role="status">{copy.thinking}</p>
        </section>
        {rail}
      </div>,
      true,
    );
  }

  if (current.status === "error") {
    const recoverable = current.code === "NETWORK";
    return shell(
      <section className={styles.card} aria-labelledby="prediagnostic-title">
        <h1 id="prediagnostic-title" ref={headingRef} tabIndex={-1} className={styles.question}>{topic}</h1>
        <p className={styles.note} role="alert">{copy.errors[current.code]}</p>
        <div className={styles.stackActions}>
          {recoverable ? <button type="button" className={styles.primaryWide} onClick={() => setRetry((value) => value + 1)}>{copy.errors.retry}</button> : null}
          {current.code === "RULES_UNAVAILABLE"
            ? <Link className={styles.primaryWide} href={`/${locale}/besoin?source=diagnostic`}>{copy.result.describe}</Link>
            : <button type="button" className={recoverable ? styles.secondaryWide : styles.primaryWide} onClick={restart}>{copy.result.restart}</button>}
        </div>
      </section>,
    );
  }

  const result = current.evaluation;
  if (result.kind === "question") {
    return shell(
      <div className={styles.board}>
        <QuestionCard
          key={result.question.id}
          locale={locale}
          question={result.question}
          asked={result.asked}
          maxQuestions={result.maxQuestions}
          eyebrow={topic}
          headingRef={headingRef}
          storageAvailable={storageAvailable}
          pick={pick}
          onPick={setPick}
          onBack={back}
          onAnswer={(option) => update((value) => ({
            ...value,
            answers: [...value.answers, { question: result.question.id, option }],
            asked: { ...value.asked, [result.question.id]: { fr: result.question.fr, ar: result.question.ar, options: result.question.options.map((entry) => ({ id: entry.id, fr: entry.fr, ar: entry.ar })) } },
          }))}
        />
        {rail}
      </div>,
    );
  }

  if (result.kind === "domain_found") {
    const found = result.domain;
    return shell(
      <section className={styles.card} aria-labelledby="prediagnostic-title" data-step="domain-found">
        <p className={styles.cardEyebrow}>{copy.generalShort}</p>
        <h1 id="prediagnostic-title" ref={headingRef} tabIndex={-1} className={styles.question}>{copy.domainFound.title(domainName(found))}</h1>
        <p className={styles.questionHelp}>{copy.domainFound.intro}</p>
        <div className={styles.stackActions}>
          <button type="button" className={styles.primaryWide} onClick={() => update((value) => switchToDomain(value, found, result.start))}>{copy.domainFound.explore}</button>
          <button type="button" className={styles.secondaryWide} onClick={() => update((value) => ({ ...value, declinedDomains: [...new Set([...value.declinedDomains, found])] }))}>{copy.domainFound.continue}</button>
          <button type="button" className={styles.back} onClick={back}><ArrowLeft className="rtl-mirror" aria-hidden="true" size={16} />{copy.result.correct}</button>
        </div>
      </section>,
    );
  }

  return shell(
    <ResultView
      locale={locale}
      result={result}
      services={current.services}
      score={current.score}
      draft={draft}
      headingRef={headingRef}
      domainName={domainName}
      onExplore={(domain) => update((value) => switchToDomain(value, domain))}
      onBack={back}
      onChangeTopic={changeTopic}
      onRestart={restart}
      save={account && saveAction ? <PrediagnosticSaveBlock key={key ?? ""} locale={locale} account={account} saveAction={saveAction} state={key ? JSON.parse(key) as unknown : null} focusOnMount={focusSave} /> : null}
    />,
  );
}

function QuestionCard({ locale, question, asked, maxQuestions, eyebrow, headingRef, storageAvailable, pick, onPick, onBack, onAnswer }: {
  locale: Locale; question: PresentedQuestion; asked: number; maxQuestions: number; eyebrow: string; headingRef: RefObject<HTMLHeadingElement | null>;
  storageAvailable: boolean; pick: string | undefined; onPick: (value: string) => void; onBack: () => void; onAnswer: (option: string) => void;
}) {
  const base = getPublicJourneyCopy(locale).diagnostic;
  const copy = getAdaptivePrediagnosticCopy(locale);
  const position = Math.min(asked + 1, maxQuestions);
  const progress = Math.round((position / maxQuestions) * 100);
  const counter = copy.questionCounter(position, maxQuestions);
  return (
    <section className={styles.card} aria-labelledby="prediagnostic-title" data-step={question.id} data-kind={question.kind}>
      <p className={styles.cardEyebrow}>{eyebrow}</p>
      <div className={styles.progressRow}>
        <p className={styles.progressMeta} aria-live="polite">{counter}</p>
        <div className={styles.progressTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label={counter}>
          <span className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      </div>
      {!storageAvailable ? <p className={styles.note} role="status">{copy.storageUnavailable}</p> : null}
      <h1 id="prediagnostic-title" ref={headingRef} tabIndex={-1} className={styles.question}>{question[locale]}</h1>
      <p className={styles.questionHelp}>{copy.adaptiveNote}</p>
      <Choices label={question[locale]} choices={question.options.map((option) => ({ id: option.id, label: option[locale] }))} value={pick} multi={false} onChange={(value) => onPick(String(value))} />
      <p className={styles.autoSaveNote}>{storageAvailable ? base.autoSave : null}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.back} onClick={onBack}><ArrowLeft className="rtl-mirror" aria-hidden="true" size={16} />{base.back}</button>
        <button type="button" className={styles.continue} disabled={!pick} onClick={() => { if (pick) onAnswer(pick); }}>
          {base.next}<ArrowRight className="rtl-mirror" aria-hidden="true" size={18} />
        </button>
      </div>
    </section>
  );
}

function ResultView({ locale, result, services, score, draft, headingRef, domainName, onExplore, onBack, onChangeTopic, onRestart, save }: {
  locale: Locale; result: ResultEvaluation; services: Record<string, PrediagnosticServiceLabel>; score: MaturityScore | null; draft: AdaptiveDraft;
  headingRef: RefObject<HTMLHeadingElement | null>; domainName: (id: DiagnosticDomainId) => string;
  onExplore: (domain: DomainId) => void; onBack: () => void; onChangeTopic: () => void; onRestart: () => void; save: ReactNode;
}) {
  const copy = getAdaptivePrediagnosticCopy(locale).result;
  const asked = draft.asked;
  const questionText = (id: string) => asked[id]?.[locale] ?? null;
  const optionText = (question: string, option: string) => asked[question]?.options.find((entry) => entry.id === option)?.[locale] ?? null;
  const needs = result.needs.filter((need) => services[need.service]);
  const handoff = buildPrediagnosticHandoff(locale, result, services);
  const allAnswers = [...draft.generalAnswers, ...draft.answers];
  const toVerify = result.toVerify.map((entry) => questionText(entry.question)).filter((entry): entry is string => Boolean(entry));
  const related = result.related.filter((link) => services[link.service] && !needs.some((need) => need.service === link.service));
  const general = result.domain === "general";

  return (
    <div className={styles.resultBoard} data-step="result">
      <section className={styles.card} aria-labelledby="prediagnostic-title">
        <p className={styles.cardEyebrow}>{copy.eyebrow}</p>
        <h1 id="prediagnostic-title" ref={headingRef} tabIndex={-1} className={styles.question}>
          {needs.length ? copy.title : general && result.otherDomains.length ? copy.generalTitle : copy.emptyTitle}
        </h1>
        <p className={styles.questionHelp}>{needs.length ? copy.intro : general && result.otherDomains.length ? copy.generalIntro : copy.emptyIntro}</p>

        {score?.dimensions.length ? <PrediagnosticScore locale={locale} score={score} domainName={domainName} /> : null}

        {needs.length ? (
          <ol className={styles.adaptiveNeeds} aria-label={copy.title}>
            {needs.map((need) => {
              const label = services[need.service]!;
              const because = need.evidence.slice(0, 2).map((answer) => optionText(answer.question, answer.option)).filter((entry): entry is string => Boolean(entry));
              const cause = need.relatedTo ? services[need.relatedTo]?.name : undefined;
              return (
                <li key={need.service} className={styles.priorityCard} data-service={need.service} data-level={need.level}>
                  <p className={styles.priorityMeta}>
                    <span className={need.level === "NET" ? styles.priorityBadge : `${styles.priorityBadge} ${styles.priorityBadgeVerify}`}>{need.level === "NET" ? copy.net : copy.probable}</span>
                    {need.urgent ? <span className={`${styles.priorityBadge} ${styles.priorityBadgeAnalyze}`}>{copy.urgent}</span> : null}
                  </p>
                  <h2 className={styles.priorityTitle}>{label.name}</h2>
                  <p className={styles.questionHelp}>{label.libraryName}</p>
                  {cause ? <p className={styles.note}>{copy.rootCause(cause)}</p> : null}
                  {because.length ? (
                    <div>
                      <p className={styles.recapLabel}>{copy.because}</p>
                      <ul className={styles.adaptiveList}>{because.map((entry) => <li key={entry}>{entry}</li>)}</ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        ) : null}

        {general && !needs.length && result.otherDomains.length ? (
          <div className={styles.stackActions}>
            {result.otherDomains.map((entry) => (
              <button key={entry.domain} type="button" className={styles.secondaryWide} onClick={() => onExplore(entry.domain)}>{copy.explore(domainName(entry.domain))}</button>
            ))}
          </div>
        ) : null}

        {related.length ? (
          <div className={styles.adaptiveBlock}>
            <h2>{copy.relatedTitle}</h2>
            <ul className={styles.adaptiveList}>{related.map((link) => <li key={link.service}>{services[link.service]!.name}</li>)}</ul>
          </div>
        ) : null}

        {toVerify.length ? (
          <div className={styles.adaptiveBlock}>
            <h2>{copy.toVerifyTitle}</h2>
            <p className={styles.questionHelp}>{copy.toVerifyIntro}</p>
            <ul className={styles.adaptiveList}>{toVerify.map((entry) => <li key={entry}>{entry}</li>)}</ul>
          </div>
        ) : null}

        {!general && result.otherDomains.length ? (
          <div className={styles.adaptiveBlock}>
            <h2>{copy.otherDomainsTitle}</h2>
            <div className={styles.stackActions}>
              {result.otherDomains.map((entry) => (
                <button key={entry.domain} type="button" className={styles.secondaryWide} onClick={() => onExplore(entry.domain)}>{copy.explore(domainName(entry.domain))}</button>
              ))}
            </div>
          </div>
        ) : null}

        {allAnswers.length ? save : null}

        <div className={styles.stackActions}>
          {needs.length ? (
            <>
              <Link className={styles.primaryWide} href={handoff.href} data-handoff>{copy.request}</Link>
              <p className={styles.questionHelp}>{copy.requestHelp}</p>
            </>
          ) : (
            <Link className={styles.primaryWide} href={`/${locale}/besoin?source=diagnostic`}>{copy.describe}</Link>
          )}
          <button type="button" className={styles.secondaryWide} onClick={onBack}>{copy.correct}</button>
          <button type="button" className={styles.secondaryWide} onClick={onChangeTopic}>{copy.changeTopic}</button>
          <button type="button" className={styles.back} onClick={onRestart}>{copy.restart}</button>
        </div>
      </section>

      {allAnswers.length ? (
        <details className={styles.adaptiveDetails}>
          <summary><span>{copy.yourAnswers}</span><span>{allAnswers.length}</span></summary>
          <dl className={styles.adaptiveAnswers}>
            {allAnswers.map((answer) => (
              <div key={answer.question}>
                <dt>{questionText(answer.question)}</dt>
                <dd>{optionText(answer.question, answer.option)}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
    </div>
  );
}
