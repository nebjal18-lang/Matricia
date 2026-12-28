import Link from "next/link";
import { ArrowRight, Briefcase, FileText, Goal, Target } from "lucide-react";
import type { ReactNode } from "react";
import { HashAwareCta, HashAwareFilterLink } from "@/modules/shared/ui/hash-aware-actions";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { OrganizationTabs } from "./organization-tabs";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";

export { RequestsBoard } from "./requests-board";
export { MissionsBoard } from "./missions-board";
export { DocumentsBoard } from "./documents-board";
export { FinancesBoard } from "./finances-board";
export { MessagesBoard } from "./messages-board";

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
              <p role="status">{hasSubmittedAssessment ? (locale === "ar" ? "إجاباتكم محفوظة: اعرضوا أولوياتكم أو راجعوا بياناً مسجلاً." : "Vos réponses sont enregistrées : affichez vos priorités ou consultez un bilan enregistré.") : c.diagEmptyLead}</p>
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

export function SpaceActions({ href, label, variant = "primary" }: { href: string; label: string; variant?: "primary" | "soft" | "ghost" }) {
  const className = variant === "ghost" ? "client-ghost-link" : variant === "soft" ? "client-soft-link" : "client-cta";
  return <HashAwareCta href={href} label={label} className={className} withPlus />;
}

export function SpaceFilters({ href, label }: { href: string; label: string }) {
  return <HashAwareFilterLink href={href} label={label} className="client-ghost-link" />;
}
