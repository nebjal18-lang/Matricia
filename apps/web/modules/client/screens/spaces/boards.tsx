import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import Link from "next/link";
import { ArrowRight, Briefcase, Cloud, FileText, Folder, Goal, MessageSquare, Scale, Search, Target } from "lucide-react";
import type { ReactNode } from "react";
import { HashAwareCta, HashAwareFilterLink } from "@/modules/shared/ui/hash-aware-actions";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { OrganizationTabs } from "./organization-tabs";
import { JourneyGlyph } from "@/modules/shared/ui/journey-glyph";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

function Cta({
  href,
  children,
  soft = false,
  tone,
}: {
  href: string;
  children: ReactNode;
  soft?: boolean;
  tone?: "violet" | "peach" | "mint" | "sky" | undefined;
}) {
  const className = tone && !soft ? "client-kpi-cta" : soft ? "client-soft-link" : "client-ghost-link";
  return (
    <HashAwareLink href={href} className={className} data-tone={tone}>
      {children}
      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
    </HashAwareLink>
  );
}

const PRIORITY_TONES = ["peach", "violet", "sky"] as const;

function FileGlyph({ kind }: { kind: "pdf" | "docx" | "xlsx" | "file" | "message" | "folder" }) {
  const label = kind === "pdf" ? "PDF" : kind === "docx" ? "W" : kind === "xlsx" ? "X" : kind === "message" ? "M" : kind === "folder" ? "D" : "F";
  return <span className="client-file-glyph" data-kind={kind} aria-hidden>{label}</span>;
}

function stepStateLabel(state: "done" | "current" | "todo" | "upcoming", locale: Locale) {
  if (state === "done") return locale === "ar" ? "منجز" : "Terminé";
  if (state === "current") return locale === "ar" ? "قيد الانتظار" : "En attente";
  return locale === "ar" ? "للمعالجة" : "À traiter";
}

export type DiagnosticFinding = {
  id: string;
  title: string;
  severity: string;
  blocking: boolean;
  action: string;
  why: string;
  impact?: string;
  href: string;
  cta?: "plan" | "need";
};

export type DiagnosticOpportunityCard = {
  id: string;
  title: string;
  status: string;
  href: string;
};

export type DiagnosticContinuity = {
  evolution: Array<{ libraryCode: string; score: string; delta: string | null; href: string }>;
  expiredAnswerCount: number;
  expiringAnswerCount: number;
  questionnaireHref: string;
  proposedCount: number;
  reassessmentCount: number;
  assistanceHref: string;
  solutionsHref: string;
};

export function DiagnosticsBoard({
  locale,
  questionnaireHref,
  evolutionHref,
  analyseHref,
  score,
  ratingLabel,
  libraryScores,
  findings,
  opportunities,
  runs,
  hasSubmittedAssessment,
  organizationName,
  continuity,
}: {
  locale: Locale;
  questionnaireHref: string;
  evolutionHref: string;
  /** Target for « Calculer la santé globale » — CompleteForm #analyse, not evolution. */
  analyseHref?: string;
  score: string | null;
  ratingLabel: string | null;
  libraryScores: Array<{ key: string; score: string }>;
  findings: DiagnosticFinding[];
  opportunities: DiagnosticOpportunityCard[];
  runs: Array<{ id: string; title: string; href: string }>;
  hasSubmittedAssessment: boolean;
  organizationName?: string | null;
  continuity?: DiagnosticContinuity;
}) {
  const c = spaceCopy(locale);
  const computeHref = analyseHref ?? `${questionnaireHref.replace(/\/questionnaires(?=\?|$)/, "/diagnostics").split("#")[0]}#analyse`;
  const priorities = findings.map((row) => ({
        id: row.id,
        title: row.title,
        constat: `${row.severity}${row.blocking ? ` · ${locale === "ar" ? "إجراء مطلوب" : "Action requise"}` : ""}`,
        impact: row.impact ?? (row.blocking ? (locale === "ar" ? "يعيق التقدم الحالي" : "Bloque l’avancement actuel") : (locale === "ar" ? "يتطلب متابعة" : "À surveiller")),
        action: row.action,
        why: row.why,
        href: row.href,
        cta: row.cta ?? "plan" as const,
      }));
  const shownRuns = runs;
  const understood = {
        activity: organizationName?.trim() || c.activity,
        objectives: findings[0]?.action || c.objectives,
        attention: (findings.find((row) => row.blocking) ?? findings[0])?.title || c.attention,
      };
  return (
    <main className="client-page">
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header>
            <h2>
              <Target className="size-4" aria-hidden />
              {c.diagNow}
            </h2>
            {score ? (
              <p>
                <strong dir="ltr">{score}/100</strong>
                {ratingLabel ? ` · ${ratingLabel}` : ""}
              </p>
            ) : (
              <p>{c.diagNowLead}</p>
            )}
          </header>
          {libraryScores.length > 0 ? (
            <dl className="client-fact-grid">
              {libraryScores.map((item) => (
                <div key={item.key}>
                  <small>{item.key}</small>
                  <span dir="ltr">{item.score}/100</span>
                </div>
              ))}
            </dl>
          ) : null}
          {priorities.length === 0 ? (
            <div className="client-offer-actions">
              <p role="status">{hasSubmittedAssessment ? (locale === "ar" ? "لا يوجد تشخيص كامل على هذه الصفحة بعد. احسبوا الصحة العامة أو راجعوا بياناً مسجلاً." : "Aucun diagnostic complet sur cette page. Calculez la santé globale ou consultez un bilan enregistré.") : c.diagEmptyLead}</p>
              <Cta href={questionnaireHref} soft>
                {hasSubmittedAssessment ? c.continue : c.startQuestionnaire}
              </Cta>
              {hasSubmittedAssessment ? <Cta href={computeHref}>{c.computeAnalysis}</Cta> : null}
              {shownRuns.length > 0 ? <Cta href={shownRuns[0]!.href} soft>{c.resume}</Cta> : null}
            </div>
          ) : (
            priorities.map((row, index) => {
              const tone = PRIORITY_TONES[index % PRIORITY_TONES.length];
              return (
                <div key={row.id} className="client-priority-card" data-tone={tone}>
                  <div className="client-priority-head">
                    <strong>
                      <span className="client-num" data-tone={tone}>
                        {index + 1}
                      </span>
                      {row.title}
                    </strong>
                    <Cta href={row.href} soft tone={tone}>
                      {row.cta === "need" ? c.describeNeed : c.seePlan}
                    </Cta>
                  </div>
                  <dl className="client-fact-grid">
                    <div>
                      <small>{c.constat}</small>
                      <span>{row.constat}</span>
                    </div>
                    <div>
                      <small>{c.impact}</small>
                      <span>{row.impact}</span>
                    </div>
                    <div>
                      <small>{c.recommended}</small>
                      <span>{row.action}</span>
                    </div>
                    <div>
                      <small>{c.why}</small>
                      <span>{row.why}</span>
                    </div>
                  </dl>
                </div>
              );
            })
          )}
        </article>
        <div className="client-stack">
          <article className="client-card">
            <header>
              <h2>{c.understood}</h2>
            </header>
            <p>{c.understoodLead}</p>
            <ul className="client-feed">
              <li>
                <span className="client-feed-icon" data-tone="violet">
                  <Briefcase className="size-4" aria-hidden />
                </span>
                <span>
                  <strong>{c.activity}</strong>
                  <small>{understood.activity}</small>
                </span>
              </li>
              <li>
                <span className="client-feed-icon" data-tone="sky">
                  <Target className="size-4" aria-hidden />
                </span>
                <span>
                  <strong>{c.objectives}</strong>
                  <small>{understood.objectives}</small>
                </span>
              </li>
              <li>
                <span className="client-feed-icon" data-tone="mint">
                  <Goal className="size-4" aria-hidden />
                </span>
                <span>
                  <strong>{c.attention}</strong>
                  <small>{understood.attention}</small>
                </span>
              </li>
            </ul>
            <div className="client-offer-actions">
              <Cta href={questionnaireHref}>{c.modify}</Cta>
              <Cta href={computeHref} soft>
                {c.validate}
              </Cta>
            </div>
          </article>
          <article className="client-card client-resume-card">
            <header>
              <h2>{c.resume}</h2>
            </header>
            <p>{c.resumeLead}</p>
            <Cta href={questionnaireHref} soft>
              {c.continue}
            </Cta>
            <div className="client-quote-art" aria-hidden />
          </article>
          <article className="client-card">
            <header>
              <h2>{c.myRuns}</h2>
            </header>
            <p>{c.myRunsLead}</p>
            {shownRuns.length === 0 ? (
              <Cta href={questionnaireHref} soft>
                {c.startQuestionnaire}
              </Cta>
            ) : (
              <ul className="client-feed">
                {shownRuns.map((run) => (
                  <li key={run.id}>
                    <Link href={run.href}>
                      <FileText className="size-4" aria-hidden />
                      <span>{run.title}</span>
                      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Cta href={evolutionHref} soft>
              {locale === "ar" ? "تطور التشخيصات" : "Évolution des diagnostics"}
            </Cta>
          </article>
          {continuity ? (
            <article className="client-card">
              <header><h2>{c.continuity}</h2></header>
              {continuity.evolution.length > 0 ? (
                <ul className="client-feed">
                  {continuity.evolution.map((item) => (
                    <li key={item.libraryCode}>
                      <Link href={item.href}>
                        <span>
                          <strong dir="ltr">{item.libraryCode}</strong>
                          <small dir="ltr">{item.score}/100 · {item.delta ?? c.firstEvolution}</small>
                        </span>
                        <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              {continuity.expiredAnswerCount > 0 ? (
                <p role="alert">
                  <bdi dir="ltr">{continuity.expiredAnswerCount}</bdi> · {c.revalidateExpired}
                </p>
              ) : continuity.expiringAnswerCount > 0 ? (
                <p role="status">
                  <bdi dir="ltr">{continuity.expiringAnswerCount}</bdi> · {c.expiringAnswers}
                </p>
              ) : null}
              {continuity.reassessmentCount > 0 ? (
                <p role="status">
                  <bdi dir="ltr">{continuity.reassessmentCount}</bdi> · {c.profileChange}
                </p>
              ) : null}
              {continuity.proposedCount > 0 ? (
                <p role="status">
                  <bdi dir="ltr">{continuity.proposedCount}</bdi> · {c.proposedAssistance}
                </p>
              ) : null}
              <div className="client-offer-actions">
                {continuity.expiredAnswerCount > 0 || continuity.expiringAnswerCount > 0 ? <Cta href={continuity.questionnaireHref}>{c.revalidateExpired}</Cta> : null}
                <Cta href={continuity.solutionsHref} soft>{c.compareSolutions}</Cta>
                <Cta href={continuity.assistanceHref} soft>{c.openAssistance}</Cta>
              </div>
            </article>
          ) : null}
          {opportunities.length > 0 ? (
            <article className="client-card">
              <header><h2>{locale === "ar" ? "فرص قابلة للتحويل" : "Opportunités convertibles"}</h2></header>
              <ul className="client-feed">
                {opportunities.map((item) => (
                  <li key={item.id}><Link href={item.href}><span>{item.title}</span><small>{item.status}</small><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
                ))}
              </ul>
            </article>
          ) : null}
        </div>
      </section>
      <article className="client-quote-banner">
        <div>
          <h2>{c.pace}</h2>
          <p>{c.paceLead}</p>
        </div>
        <blockquote>{c.quote}</blockquote>
      </article>
    </main>
  );
}


export function RequestsBoard({ locale, query, compareHref, rows, searchQuery, statusFilter }: { locale: Locale; query: string; compareHref: string; searchQuery?: string; statusFilter?: string; rows: Array<{ id: string; title: string; status: string; last: string; next: string; href: string; tone: "violet" | "sky" | "mint" | "peach" }>; organizationName?: string | null }) {
  const c = spaceCopy(locale);
  const list = rows;
  const kpis = [
        { id: "k1", title: c.toComplete, detail: (() => { const n = rows.filter((row) => row.tone === "violet" || row.tone === "peach").length; if (!n) return c.emptyBoard; const draft = rows.find((row) => row.tone === "violet"); return draft ? `${n} · ${draft.next}` : String(n); })(), href: rows.find((row) => row.tone === "violet")?.href ?? `/${locale}/client/demandes${query}`, tone: "peach" as const },
        { id: "k2", title: c.offersToCompare, detail: rows.filter((row) => row.tone === "mint").length ? String(rows.filter((row) => row.tone === "mint").length) : c.emptyBoard, href: compareHref, tone: "violet" as const },
        { id: "k3", title: c.questions, detail: c.msgTitle, href: `/${locale}/messagerie${query}`, tone: "mint" as const },
      ];
  return (
    <main className="client-page">
      <section className="client-space-kpis">
        {kpis.map((kpi) => (
          <Link key={kpi.id} href={kpi.href} className="client-card client-insight">
            <span className="client-feed-icon" data-tone={kpi.tone}><FileText className="size-4" aria-hidden /></span>
            <div><h3>{kpi.title}{kpi.id !== "k3" && (searchQuery || statusFilter) ? <small className="block">{locale === "fr" ? "Résultat filtré" : "نتيجة مُصفّاة"}</small> : null}</h3><p>{kpi.detail}</p></div>
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </Link>
        ))}
      </section>
      <section className="client-board client-board-compare">
        <article className="client-card" id="filtres">
          <header>
            <h2>{c.allRequests}</h2>
            <form method="get" className="client-table-tools">
              {new URLSearchParams(query).get("organizationId")?<input type="hidden" name="organizationId" value={new URLSearchParams(query).get("organizationId")!}/>:null}
              <label className="client-top-search">
                <Search className="size-4" aria-hidden />
                <span className="sr-only">{c.searchRequest}</span>
                <input name="q" defaultValue={searchQuery} maxLength={200} placeholder={c.searchRequest} />
              </label>
              <label className="client-status-filter">
                <span className="sr-only">{c.allStatuses}</span>
                <select defaultValue={statusFilter??""} name="statut">
                  <option value="">{c.allStatuses}</option>
                  {Object.entries(getClientRfqMessages(locale).statuses).map(([code,label])=><option key={code} value={code}>{label}</option>)}
                </select>
              </label>
              <button type="submit" className="client-ghost-link">{locale==='fr'?'Rechercher':'بحث'}</button>
            </form>
          </header>
          {list.length === 0 ? (
            <p>{c.emptyBoard}</p>
          ) : (
            <div className="client-table-wrap" role="region" tabIndex={0} aria-label={c.allRequests}>
              <table className="client-space-table">
                <thead><tr><th>{c.need}</th><th>{c.status}</th><th>{c.lastAction}</th><th>{c.nextStep}</th><th /></tr></thead>
                <tbody>
                  {list.map((row) => (
                    <tr key={row.id}>
                      <td><span className="client-doc-cell"><FileGlyph kind="file" />{row.title}</span></td>
                      <td><span className="client-status-chip" data-tone={row.tone}>{row.status}</span></td>
                      <td>{row.last}</td>
                      <td>{row.next}</td>
                      <td><Cta href={row.href}>{c.open}</Cta></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
        <article className="client-card client-compare-aside">
          <header><h2><Scale className="size-4" aria-hidden />{c.compareOffers}</h2></header>
          <p>{c.compareLead}</p>
          <Cta href={compareHref} soft>{c.compareCta}</Cta>
          <div className="client-quote-art" aria-hidden />
          <blockquote>{c.quote}</blockquote>
        </article>
      </section>
      <article className="client-card client-priority-head">
        <div>
          <h2>{c.fromDiag}</h2>
          <p>{c.fromDiagLead}</p>
        </div>
        <Cta href={`/${locale}/client/diagnostics${query}`} soft>{c.usePriority}</Cta>
      </article>
    </main>
  );
}

export type MissionBoardView = {
  validations: Array<{ id: string; title: string; detail: string; href: string }>;
  steps: Array<{ id: string; title: string; detail: string; state: "done" | "current" | "todo" | "upcoming" }>;
  decision: { title: string; context: string; impact: string; href: string } | null;
  files: Array<{ id: string; title: string; href: string; kind: "pdf" | "docx" | "xlsx" | "file" | "message" | "folder" }>;
};

export function MissionsBoard({ locale, query, view }: { locale: Locale; query: string; organizationName?: string | null; view?: MissionBoardView }) {
  const c = spaceCopy(locale);
  const data = {
    validations: view?.validations ?? [],
    steps: view?.steps ?? [],
    decision: view?.decision ?? null,
    files: view?.files ?? [],
  };
  const entirelyEmpty = data.validations.length === 0 && data.steps.length === 0 && !data.decision && data.files.length === 0;
  if (entirelyEmpty) {
    return (
      <main className="client-page">
        <article className="client-card">
          <header><h2>{c.misTitle}</h2></header>
          <p>{locale === "ar" ? "لا توجد مهمة جارية. أكملوا طلبكم للحصول على عروض، ثم اختيار مقدم الخدمة والعقد يفتحان المهمة." : "Aucune mission en cours. Complétez votre demande pour recevoir des devis ; le choix du prestataire et le contrat ouvriront la mission."}</p>
          <div className="client-offer-actions">
            <Cta href={`/${locale}/client/demandes${query}`}>{c.allRequests}</Cta>
            <Cta href={`/${locale}/besoin${query}`} soft>{c.newNeed}</Cta>
          </div>
        </article>
      </main>
    );
  }
  return (
    <main className="client-page">
      <article className="client-card">
        <header><h2>{c.nextValidations}</h2></header>
        <p>{c.nextValidationsLead}</p>
        {data.validations.length === 0 ? <p>{c.emptyBoard}</p> : (
          <div className="client-validation-grid">
            {data.validations.map((item) => (
              <div key={item.id} className="client-validation-card">
                <span className="client-feed-icon" data-tone="peach"><FileText className="size-4" aria-hidden /></span>
                <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                <Cta href={item.href}>{c.open}</Cta>
              </div>
            ))}
          </div>
        )}
      </article>
      <section className="client-board client-board-compare">
        <article className="client-card">
          <header><h2>{c.follow}</h2></header>
          <p>{c.followLead}</p>
          {data.steps.length === 0 ? <p>{c.emptyBoard}</p> : (
            <>
              <ol className="client-journey">
                {data.steps.map((step, index) => (
                  <li key={step.id} data-state={step.state}><span><JourneyGlyph index={index} /></span><small>{step.title}</small></li>
                ))}
              </ol>
              <ul className="client-feed">
                {data.steps.map((step) => (
                  <li key={`${step.id}-row`}>
                    <span className="client-feed-icon" data-tone={step.state === "done" ? "mint" : step.state === "current" ? "violet" : "peach"} />
                    <span><strong>{step.title}</strong><small>{step.detail}</small></span>
                    <em data-tone={step.state === "done" ? "mint" : step.state === "current" ? "violet" : "peach"}>{stepStateLabel(step.state, locale)}</em>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>
        <div className="client-stack">
          <article className="client-card">
            <header><h2>{c.decisions}</h2></header>
            <p>{c.decisionsLead}</p>
            {data.decision ? (
              <>
                <h3>{data.decision.title}</h3>
                <p><strong>{c.contextLabel}.</strong> {data.decision.context}</p>
                <p><strong>{c.impactLabel}.</strong> {data.decision.impact}</p>
                <p className="client-decision-note">{c.decisionNote}</p>
                <Cta href={data.decision.href}>{c.open}</Cta>
              </>
            ) : <p>{c.emptyBoard}</p>}
          </article>
          <article className="client-card">
            <header>
              <h2>{c.docsExchanges}</h2>
            </header>
            <nav className="client-tabs" aria-label={c.docsExchanges}>
              <HashAwareLink href="#dossier-docs" aria-current="page">{c.all}</HashAwareLink>
              <Link href={`/${locale}/client/documents${query}`}>{c.docsTab}</Link>
              <Link href={`/${locale}/messagerie${query}`}>{c.messagesTab}</Link>
            </nav>
            {data.files.length === 0 ? <p>{c.emptyBoard}</p> : (
              <ul className="client-feed" id="dossier-docs">
                {data.files.map((file) => (
                  <li key={file.id}><Link href={file.href}><FileGlyph kind={file.kind} /><span>{file.title}</span><em>{c.open}</em></Link></li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </section>
      <article className="client-quote-banner client-collab-banner">
        <div>
          <h2>{c.collaboration}</h2>
          <p>{c.collaborationLead}</p>
        </div>
        <blockquote>{locale === "ar" ? "أبعد اليوم، من أجل الغد." : "Plus loin aujourd’hui, pour demain."}</blockquote>
      </article>
    </main>
  );
}

export type DocumentBoardRow = {
  id: string;
  title: string;
  folder: string;
  status: string;
  access: string;
  href: string;
  kind: "pdf" | "docx" | "xlsx" | "file" | "message" | "folder";
  tone: "violet" | "sky" | "mint" | "peach";
};

export function DocumentsBoard({ locale, query, children, documents, toHandle, recent }: { locale: Locale; query: string; children?: ReactNode; organizationName?: string | null; documents?: DocumentBoardRow[]; toHandle?: Array<{ id: string; title: string; href: string; tone: "violet" | "sky" | "mint" | "peach"; action: "examine" | "confirm" | "reply" }>; recent?: DocumentBoardRow[] }) {
  const c = spaceCopy(locale);
  const rows = documents ?? [];
  const handle = toHandle ?? [];
  const recentRows = recent ?? rows;
  const actionLabel = { examine: c.examine, confirm: c.confirm, reply: c.reply } as const;
  return (
    <main className="client-page">
      <p className="client-safety">{c.safety}</p>
      <section className="client-board client-board-compare">
        <article className="client-card">
          {rows.length === 0 ? <p>{c.emptyBoard}</p> : (
            <div className="client-table-wrap" role="region" tabIndex={0} aria-label={c.docsTitle}>
              <table className="client-space-table">
                <thead><tr><th>{c.docsTitle}</th><th>{c.folder}</th><th>{c.status}</th><th>{locale === "ar" ? "الوصول" : "Accès"}</th><th>{c.actionCol}</th></tr></thead>
                <tbody>
                  {rows.map((doc) => (
                    <tr key={doc.id}>
                      <td><span className="client-doc-cell"><FileGlyph kind={doc.kind} />{doc.title}</span></td>
                      <td>{doc.folder}</td>
                      <td><span className="client-status-chip" data-tone={doc.tone}>{doc.status}</span></td>
                      <td>{doc.access}</td>
                      <td><Cta href={doc.href}>{c.open}</Cta></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
        <div className="client-stack">
          <article className="client-card">
            <header className="client-priority-head"><h2>{c.toHandle}</h2><Link href={`/${locale}/client/missions${query}`} className="client-text-link">{c.seeAllToHandle}</Link></header>
            {handle.length === 0 ? <p>{c.emptyBoard}</p> : (
              <ul className="client-feed">
                {handle.map((item) => (
                  <li key={item.id}><Link href={item.href}><span className="client-feed-icon" data-tone={item.tone}><FileText className="size-4" aria-hidden /></span><span>{item.title}</span><em>{actionLabel[item.action]}</em></Link></li>
                ))}
              </ul>
            )}
          </article>
          <article className="client-card">
            <div className="client-drop" role="note">
              <Cloud className="size-6" aria-hidden />
              <p>{c.drop}</p>
              <small>{c.formats}</small>
            </div>
            <p className="client-access-note">{locale === "ar" ? "إيداع الملفات يتم من تفاصيل الطلب أو المهمة المعنية." : "Le dépôt de fichiers se fait depuis le dossier de demande ou de mission concerné."}</p>
            <p className="client-verified">{c.verified}</p>
          </article>
        </div>
      </section>
      <article className="client-card">
        <header className="client-priority-head">
          <h2>{c.recent}</h2>
          <Link href={`/${locale}/client/documents${query}`} className="client-text-link">{c.seeAllToHandle}</Link>
        </header>
        <nav className="client-tabs" aria-label={c.recent}>
          <HashAwareLink href="#documents-recents" aria-current="page">{c.all}</HashAwareLink>
          <Link href={`/${locale}/client/demandes${query}`}>{c.requestsTab}</Link>
          <Link href={`/${locale}/client/missions${query}`}>{c.missionsTab}</Link>
          <Link href={`/${locale}/client/contrats${query}`}>{c.contractsTab}</Link>
          <Link href={`/${locale}/client/documents${query}`}>{c.docsTab}</Link>
        </nav>
        {recentRows.length === 0 ? <p>{c.emptyBoard}</p> : (
          <ul className="client-feed" id="documents-recents">
            {recentRows.map((doc) => (
              <li key={doc.id}><Link href={doc.href}><FileGlyph kind={doc.kind} /><span><strong>{doc.title}</strong><small>{doc.folder}</small></span><span className="client-status-chip" data-tone={doc.tone}>{doc.status}</span><em>{c.open}</em></Link></li>
            ))}
          </ul>
        )}
      </article>
      {children ? <details className="client-ops"><summary>{c.opsDocs}</summary>{children}</details> : null}
    </main>
  );
}

export function FinancesBoard({ locale, query, rows, omitRegister = false }: { locale: Locale; query: string; organizationName?: string | null; rows?: Array<{ id: string; title: string; folder: string; status: string; next: string; href: string; tone: "violet" | "sky" | "mint" | "peach" }>; omitRegister?: boolean }) {
  const c = spaceCopy(locale);
  const list = rows ?? [];
  return (
    <main className="client-page">
      <section className="client-space-kpis client-finance-lanes" aria-label={c.finTitle}>
        <article className="client-card client-kpi-card" data-finance="matricia">
          <span className="client-feed-icon" data-tone="violet"><FileText className="size-4" aria-hidden /></span>
          <h2>{c.invoices}</h2>
          <p>{c.invoiceLead}</p>
          <Cta href={`/${locale}/client/abonnement${query}`} tone="violet">{locale === "fr" ? "Voir mon abonnement" : "عرض اشتراكي"}</Cta>
        </article>
        <article className="client-card client-kpi-card" data-finance="provider">
          <span className="client-feed-icon" data-tone="peach"><FileText className="size-4" aria-hidden /></span>
          <h2>{c.payments}</h2>
          <p>{c.paymentLead}</p>
          <Cta href={`/${locale}/client/missions${query}`} tone="peach">{locale === "fr" ? "Voir mes missions" : "عرض مهامي"}</Cta>
        </article>
        <article className="client-card client-kpi-card" data-finance="credits">
          <span className="client-feed-icon" data-tone="mint"><FileText className="size-4" aria-hidden /></span>
          <h2>{c.credits}</h2>
          <p>{c.creditLead}</p>
          <Cta href={`/${locale}/client/credits${query}`} tone="mint">{locale === "fr" ? "Voir mes crédits" : "عرض رصيدي"}</Cta>
        </article>
      </section>
      <section className="client-board client-board-compare">
        {omitRegister ? null : <article className="client-card">
          <header className="client-priority-head"><h2>{c.finDocs}</h2><Link href={`/${locale}/client/abonnement${query}`} className="client-text-link">{c.seeAllToHandle}</Link></header>
          <p>{c.finDocsLead}</p>
          {list.length === 0 ? <p>{c.emptyBoard}</p> : (
            <div className="client-table-wrap" role="region" tabIndex={0} aria-label={c.finDocs}>
              <table className="client-space-table">
                <thead><tr><th>{c.docsTitle}</th><th>{c.folder}</th><th>{c.status}</th><th>{c.nextAction}</th><th>{c.actionCol}</th></tr></thead>
                <tbody>
                  {list.map((row) => (
                    <tr key={row.id}>
                      <td><span className="client-doc-cell"><FileGlyph kind="file" />{row.title}</span></td>
                      <td>{row.folder}</td>
                      <td><span className="client-status-chip" data-tone={row.tone}>{row.status}</span></td>
                      <td>{row.next}</td>
                      <td><Cta href={row.href}>{c.open}</Cta></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Link href={`/${locale}/client/abonnement${query}`} className="client-text-link">{c.seeAllFin}</Link>
        </article>}
        <div className="client-stack">
          <article className="client-card">
            <header><h2>{c.understand}</h2></header>
            <p>{c.understandLead}</p>
            <p>{c.understandNote}</p>
            <p>{c.questionHelp}</p>
          </article>
          <article className="client-card">
            <header><h2>{c.options}</h2></header>
            <ul className="client-feed">
              <li><Link href={`/${locale}/client/abonnement${query}`}><span>{c.manageSub}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
              <li><Link href={`/${locale}/client/credits${query}`}><span>{c.seeCredits}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
              <li><Link href={`/${locale}/client/achats-groupes${query}`}><span>{c.volume}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
            </ul>
          </article>
        </div>
      </section>
    </main>
  );
}

function CompanyFooter({ locale, query }: { locale: Locale; query: string }) {
  const c = spaceCopy(locale);
  return (
    <footer className="client-space-footer">
      <p>Matricia — {c.footerLine}</p>
      <nav>
        <Link href={`/${locale}/contact${query}`}>{c.help}</Link>
        <Link href={`/${locale}/confidentialite`}>{c.privacy}</Link>
        <Link href={`/${locale}/conditions`}>{c.terms}</Link>
      </nav>
    </footer>
  );
}

export function CompanySetup({ locale, children }: { locale: Locale; children: ReactNode }) {
  const c = spaceCopy(locale);
  return (
    <main className="client-page" data-client-layout="company">
      <section className="client-card space-y-4 p-5 sm:p-7" aria-labelledby="company-setup-title">
        <p className="text-sm font-semibold text-primary">{c.orgSetupStep}</p>
        <h2 id="company-setup-title">{c.orgSetupTitle}</h2>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">{c.orgSetupLead}</p>
        <div className="flex flex-wrap gap-3">
          <Cta href="#creer" tone="violet">{c.createBusiness}</Cta>
          <Cta href={`/${locale}/organisation/rattachements`} soft>{c.joinBusiness}</Cta>
        </div>
      </section>
      <section id="creer" className="client-card space-y-4 p-5 sm:p-7" aria-labelledby="company-create-title">
        <h2 id="company-create-title">{c.createBusiness}</h2>
        <p className="text-sm leading-6 text-muted-foreground">{c.createBusinessLead}</p>
        {children}
      </section>
      <CompanyFooter locale={locale} query="" />
    </main>
  );
}

export function CompanyBoard({ locale, query, organizationName, profileHref }: { locale: Locale; query: string; organizationName: string; profileHref?: string }) {
  const c = spaceCopy(locale);
  return (
    <main className="client-page" data-client-layout="company">
      <OrganizationTabs locale={locale} query={query} active="profile" />
      <section className="client-card space-y-4 p-5 sm:p-7" aria-labelledby="company-profile-title">
        <div>
          <h2 id="company-profile-title">{c.orgProfile}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{c.orgProfileLead}</p>
        </div>
        <dl className="client-fact-grid">
          <div><dt>{c.orgDisplayName}</dt><dd className="mt-1 break-words font-semibold">{organizationName}</dd></div>
        </dl>
        {profileHref ? <Cta href={profileHref} tone="violet">{c.openBusinessFile}</Cta> : null}
      </section>
      <section className="client-board" aria-label={c.orgActions}>
        <article className="client-card space-y-3 p-5">
          <h2>{c.people}</h2>
          <p className="text-sm leading-6 text-muted-foreground">{c.peopleLead}</p>
          <div className="flex flex-wrap gap-3">
            <Cta href={`/${locale}/organisation/roles${query}`}>{c.manageAccess}</Cta>
            <Cta href={`/${locale}/organisation/roles${query}#invitations`} soft>{c.invitations}</Cta>
          </div>
        </article>
        <article className="client-card space-y-3 p-5">
          <h2>{c.accountAndPrefs}</h2>
          <p className="text-sm leading-6 text-muted-foreground">{c.accountAndPrefsLead}</p>
          <ul className="client-feed">
            <li><Link href={`/${locale}/securite/compte${query}`}><span>{c.accountSec}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
            <li><Link href={`/${locale}/securite/sessions${query}`}><span>{c.sessions}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
            <li><Link href={`/${locale}/notifications${query}`}><span>{c.notif}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
            <li><Link href={`/${locale}/confidentialite/demandes`}><span>{c.dataRequests}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
          </ul>
        </article>
      </section>
      <section className="client-card flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="text-sm text-muted-foreground">{c.otherBusinessLead}</p>
        <Cta href={`/${locale}/organisation/rattachements${query}`} soft>{c.joinBusiness}</Cta>
      </section>
      <CompanyFooter locale={locale} query={query} />
    </main>
  );
}

export function MessagesBoard({ locale, query, search, children, threads,serverFiltered=false,inboxError=false,inboxFooter }: { locale: Locale; query: string; search?: string; children: ReactNode; threads?: Array<{ id: string; title: string; meta: string; href: string }>; organizationName?: string | null;serverFiltered?:boolean;inboxError?:boolean;inboxFooter?:ReactNode }) {
  const c = spaceCopy(locale);
  const liveThreads = threads ?? [];
  const needle = (search ?? "").trim().toLocaleLowerCase();
  const inbox = liveThreads.filter((item) => serverFiltered || !needle || `${item.title} ${item.meta}`.toLocaleLowerCase().includes(needle));
  const organizationId = new URLSearchParams(query.replace(/^\?/, "")).get("organizationId");
  return (
    <main className="client-page">
      <div className="client-msg-grid">
        <article className="client-card">
          <form className="client-top-search" action={`/${locale}/messagerie`} method="get" role="search">
            {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
            <Search className="size-4" aria-hidden />
            <label><span className="sr-only">{c.searchThread}</span><input name="q" defaultValue={search} placeholder={c.searchThread} /></label>
          </form>
          <nav className="client-tabs" aria-label={c.msgTitle}>
            <Link href={`/${locale}/messagerie${query}`} aria-current={search ? undefined : "page"}>{c.all}</Link>
            <Link href={`/${locale}/notifications${query}`}>{c.unread}</Link>
            <Link href={`/${locale}/client/demandes${query}`}>{c.linked}</Link>
          </nav>
          <ul className="client-feed" id="messages-inbox">
            {inboxError ? <li><p role="alert">{locale==="fr"?"Les fils sont momentanément indisponibles. Réessayez.":"المحادثات غير متاحة مؤقتاً. حاولوا مجدداً."}</p></li> : inbox.length === 0 ? <li><span>{locale === "fr" ? "Aucun échange pour le moment. Les conversations apparaîtront ici depuis une demande ou une mission." : "لا توجد مراسلات حالياً. ستظهر المحادثات هنا انطلاقاً من طلب أو مهمة."}</span></li> : inbox.map((item) => (
              <li key={item.id}><Link href={item.href}><span className="client-feed-icon" data-tone={"tone" in item ? item.tone : "violet"}>{("kind" in item && item.kind === "folder") ? <Folder className="size-4" aria-hidden /> : <MessageSquare className="size-4" aria-hidden />}</span><span><strong>{item.title}</strong><small>{item.meta}</small></span><em>{item.meta}</em></Link></li>
            ))}
          </ul>
          {inboxFooter}
        </article>
        <article className="client-card client-msg-thread">
          {children}
        </article>
        <article className="client-card">
          <header><h2>{c.context}</h2></header>
          <p>{inbox.length === 0 ? (locale === "fr" ? "Sélectionnez une conversation ou ouvrez une demande pour voir le contexte du dossier." : "اختاروا محادثة أو افتحوا طلباً لعرض سياق الملف.") : c.msgLead}</p>
          <ul className="client-feed">
            <li><Link href={`/${locale}/client/demandes${query}`}><Folder className="size-4" aria-hidden /><span>{c.openTheFolder}</span></Link></li>
            <li><Link href={`/${locale}/client/documents${query}`}><FileGlyph kind="file" /><span>{c.docsTitle}</span></Link></li>
          </ul>
          <p className="client-access-note">{c.accessNote}</p>
        </article>
      </div>
    </main>
  );
}

export function SpaceActions({ href, label, variant = "primary" }: { href: string; label: string; variant?: "primary" | "soft" | "ghost" }) {
  const className = variant === "ghost" ? "client-ghost-link" : variant === "soft" ? "client-soft-link" : "client-cta";
  return <HashAwareCta href={href} label={label} className={className} withPlus />;
}

export function SpaceFilters({ href, label }: { href: string; label: string }) {
  return <HashAwareFilterLink href={href} label={label} className="client-ghost-link" />;
}
