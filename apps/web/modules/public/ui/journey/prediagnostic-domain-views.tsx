"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, CircleHelp, Download, ClipboardList, Info, Lightbulb, Pencil, ShieldAlert, Target } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { getPublicJourneyCopy } from "@/modules/public/data/journey/copy";
import { getDiagnosticDomainCopy } from "@/modules/public/data/journey/diagnostic-domain-copy";
import { activeDomainQuestions, type SpecificDomainId } from "@/modules/public/data/journey/diagnostic-domains";
import { diagnosticOptionIds } from "@/modules/public/data/journey/diagnostic-contract";
import { computeDomainPriorities, type DomainPriority, type TeamSize } from "@/modules/public/data/journey/diagnostic-priorities";
import { buildDiagnosticHandoff } from "@/modules/public/data/journey/diagnostic-handoff";
import type { StoredDiagnostic } from "./diagnostic-storage";
import styles from "./diagnostic-premium.module.css";

function contextLabel(locale: Locale, id: "sector" | "team_size", value: unknown): string {
  const copy = getPublicJourneyCopy(locale).diagnostic;
  const index = diagnosticOptionIds[id].indexOf(String(value));
  const labels = copy.questions[id === "sector" ? 0 : 1]?.[2] ?? [];
  return labels[index] ?? copy.answerNotProvided;
}

function Shell({ locale, title, intro, children }: { locale: Locale; title: string; intro: string; children: ReactNode }) {
  const copy = getPublicJourneyCopy(locale).diagnostic;
  return (
    <main id="contenu-principal" className={`${styles.page} diagnostic-premium-page`} dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}><span className={styles.eyebrowMark} aria-hidden="true" />{copy.eyebrow}</p>
            <h1 className={styles.heroTitle}>{title}</h1>
            <p className={styles.heroIntro}>{intro}</p>
          </div>
          <p className={styles.script} aria-hidden="true">{copy.scriptNote}</p>
        </header>
        {children}
      </div>
      <footer className={styles.pageFooter}>
        <p className={styles.pageFooterBrand}>{copy.footerBrand}</p>
        <p className={styles.pageFooterTag}>{copy.footerTag}</p>
      </footer>
    </main>
  );
}

export function DomainRecapView({ locale, state, domain, onEdit, onBack, onAnalyze }: {
  locale: Locale;
  state: StoredDiagnostic;
  domain: SpecificDomainId;
  onEdit: (step: number) => void;
  onBack: () => void;
  onAnalyze: () => void;
}) {
  const copy = getPublicJourneyCopy(locale).diagnostic;
  const d = getDiagnosticDomainCopy(locale);
  const rows = [
    { key: "domain", label: d.domainQuestion.short, value: d.domains[domain][0], step: 0 },
    { key: "sector", label: copy.questionLabels.sector, value: contextLabel(locale, "sector", state.answers.sector), step: 1 },
    { key: "team_size", label: copy.questionLabels.team_size, value: contextLabel(locale, "team_size", state.answers.team_size), step: 2 },
    ...activeDomainQuestions(domain, state.domainAnswers).map((question, index) => ({
      key: question.id,
      label: d.shortLabels[question.id],
      value: d.options[state.domainAnswers[question.id] ?? ""] ?? copy.answerNotProvided,
      step: 3 + index,
    })),
  ];
  return (
    <Shell locale={locale} title={d.recapTitle} intro={d.recapIntro}>
      <section className={styles.card} aria-labelledby="domain-recap-title">
        <h2 id="domain-recap-title" className={styles.cardEyebrow}>{d.domains[domain][0]}</h2>
        <div className={styles.recapList}>
          {rows.map((row) => (
            <div key={row.key} className={styles.recapRow} data-question={row.key}>
              <span className={styles.recapIcon} aria-hidden="true"><ClipboardList size={18} /></span>
              <span className={styles.recapLabel}>{row.label}</span>
              <span className={styles.recapValue}>{row.value}</span>
              <button type="button" className={styles.recapEdit} aria-label={`${copy.editAnswer} : ${row.label}`} onClick={() => onEdit(row.step)}>
                <Pencil size={14} aria-hidden="true" />{copy.editAnswer}
              </button>
            </div>
          ))}
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.back} onClick={onBack}><ArrowLeft className="rtl-mirror" aria-hidden="true" size={16} />{copy.back}</button>
          <button type="button" className={styles.continue} onClick={onAnalyze}>{d.seePriorities}<ArrowRight className="rtl-mirror" aria-hidden="true" size={18} /></button>
        </div>
      </section>
    </Shell>
  );
}

function PriorityCard({ locale, priority, index }: { locale: Locale; priority: DomainPriority; index: number }) {
  const d = getDiagnosticDomainCopy(locale);
  const chain = priority.key === "verify" ? d.verifyChain : d.chain[priority.key];
  const Icon = priority.severity === "verify" ? CircleHelp : priority.severity === "high" ? AlertTriangle : Target;
  const tone = priority.severity === "high" ? styles.priorityBadgeAnalyze : priority.severity === "medium" ? styles.priorityBadgeMid : priority.severity === "low" ? styles.priorityBadgeLow : styles.priorityBadgeVerify;
  const titleId = `domain-priority-${index}`;
  return (
    <article className={styles.priorityCard} data-expanded="true" data-priority={priority.key} data-anomaly-code={priority.anomalyCode ?? undefined} aria-labelledby={titleId}>
      <div className={styles.priorityBody}>
        <p className={styles.priorityToggleMain}>
          <span className={styles.priorityIndex}>{index + 1}.</span>
          <span className={`${styles.priorityBadge} ${tone}`}><Icon size={14} aria-hidden="true" />{d.severity[priority.severity]}</span>
        </p>
        <h2 id={titleId} className={styles.priorityTitle}>{chain.title}</h2>
        <div className={styles.priorityMeta}>
          <div className={`${styles.priorityBlock} ${styles.priorityBlockMint}`}><ClipboardList size={16} aria-hidden="true" /><div><strong>{d.chainLabels.anomaly}</strong><p>{chain.anomaly}</p></div></div>
          <div className={`${styles.priorityBlock} ${styles.priorityBlockCoral}`}><ShieldAlert size={16} aria-hidden="true" /><div><strong>{d.chainLabels.risk}</strong><p>{chain.risk}</p></div></div>
          <div className={`${styles.priorityBlock} ${styles.priorityBlockViolet}`}><Lightbulb size={16} aria-hidden="true" /><div><strong>{d.chainLabels.recommendation}</strong><p>{chain.recommendation}</p></div></div>
        </div>
        <p className={styles.note}>
          {d.sourceLabel} : {priority.sources.map((source) => `${d.shortLabels[source.id]} — « ${d.options[source.answer] ?? source.answer} »`).join(" · ")}
        </p>
      </div>
    </article>
  );
}

export function DomainResultView({ locale, state, domain, onEdit, onChangeDomain, onSave, onErase }: {
  locale: Locale;
  state: StoredDiagnostic;
  domain: SpecificDomainId;
  onEdit: () => void;
  onChangeDomain: () => void;
  onSave: () => void;
  onErase: () => void;
}) {
  const copy = getPublicJourneyCopy(locale).diagnostic;
  const d = getDiagnosticDomainCopy(locale);
  const teamSize = state.answers.team_size as TeamSize | undefined;
  const priorities = useMemo(() => computeDomainPriorities(domain, state.domainAnswers, teamSize), [domain, state.domainAnswers, teamSize]);
  const handoff = useMemo(() => buildDiagnosticHandoff(locale, { domain, domainAnswers: state.domainAnswers, ...(teamSize ? { teamSize } : {}) }), [locale, domain, state.domainAnswers, teamSize]);
  return (
    <Shell locale={locale} title={d.resultTitle(d.domains[domain][0])} intro={d.resultIntro}>
      <p className={styles.note} data-diagnostic-context>{d.resultContext(contextLabel(locale, "sector", state.answers.sector), contextLabel(locale, "team_size", state.answers.team_size))}</p>
      <div className={styles.resultBoard}>
        <div>
          {priorities.length ? (
            <div className={styles.resultCards}>
              {priorities.map((priority, index) => <PriorityCard key={priority.key} locale={locale} priority={priority} index={index} />)}
            </div>
          ) : (
            <p role="status" className={styles.emptyState}>{d.noPriority}</p>
          )}
        </div>
        <aside className={styles.resultAside}>
          <div className={styles.knowBox}>
            <Info size={18} aria-hidden="true" />
            <div><strong>{copy.goodToKnow}</strong><p>{d.prepareNeedHint}</p></div>
          </div>
          <div className={styles.stackActions}>
            <Link className={styles.primaryWide} href={handoff.href} data-handoff-library={handoff.library ?? undefined} data-handoff="desktop">{d.prepareNeed}<ArrowRight className="rtl-mirror" size={16} aria-hidden="true" /></Link>
            <button type="button" className={styles.secondaryWide} onClick={onSave} data-domain-save="desktop"><Download size={16} aria-hidden="true" />{copy.save}</button>
            <button type="button" className={styles.secondaryWide} onClick={onEdit}><Pencil size={16} aria-hidden="true" />{copy.restart}</button>
            <button type="button" className={styles.secondaryWide} onClick={onChangeDomain}>{d.changeDomain}</button>
          </div>
          <button type="button" className={styles.back} style={{ marginTop: 12 }} onClick={onErase}>{copy.erase}</button>
        </aside>
      </div>
      <div className={styles.mobileBar}>
        <button type="button" className={styles.mobileEdit} onClick={onEdit}><Pencil size={16} aria-hidden="true" />{copy.restart}</button>
        <button type="button" className={styles.secondaryWide} onClick={onSave} data-domain-save="mobile"><Download size={16} aria-hidden="true" />{copy.save}</button>
        <Link className={styles.primaryWide} href={handoff.href} data-handoff-library={handoff.library ?? undefined} data-handoff="mobile">{d.prepareNeed}<ArrowRight className="rtl-mirror" size={16} aria-hidden="true" /></Link>
      </div>
    </Shell>
  );
}
