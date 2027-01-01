import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight, Briefcase, ChevronRight, ClipboardCheck, FileText, Flag, Gauge, Headset, Layers, RefreshCw, Target, TrendingUp, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { DiagnosticPriority } from "@/modules/client/data/spaces/diagnostics-view";
import { labelDiagnosticSeverity } from "@/modules/client/screens/diagnostics/journey";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-requests-projects.css";
import "@/modules/client/ui/client-documents-messages-finances.css";
import "@/modules/client/ui/client-diagnostics-company.css";

const copy = {
  fr: {
    noFinding: "Ce bilan ne relève aucun point à traiter.",
    unreadable: "Le détail de ce bilan est momentanément indisponible. Réessayez dans un instant.",
    ready: "Vos réponses sont enregistrées. Lancez l’analyse pour connaître vos priorités.",
    start: "Répondez à quelques questions sur votre entreprise : Matricia en déduit vos priorités et les actions à mener.",
    others: (count: number) => count === 1 ? "Voir l’autre priorité" : `Voir les ${count} autres priorités`,
    full: "Voir l’analyse complète",
    noText: "Voir l’explication dans l’analyse",
    noAction: "À définir avec un conseiller",
    blocking: "bloque la suite",
    request: "Voir ma demande",
    result: "Votre résultat",
    points: (open: number, blocking: number) => open === 0 ? "Aucun point à traiter" : `${open} point${open > 1 ? "s" : ""} à traiter${blocking ? `, dont ${blocking} bloquant${blocking > 1 ? "s" : ""}` : ""}`,
    noActivity: "À préciser dans la fiche de votre entreprise",
    noResult: "Aucun bilan calculé pour le moment",
    analysis: "Voir mon analyse",
    progress: (done: number, total: number) => `${done} réponse${done > 1 ? "s" : ""} sur ${total}`,
    refresh: "Actualiser le bilan",
    refreshLead: "Votre situation a changé ? Revoyez vos réponses, vos anciens bilans restent conservés.",
    review: "Revoir mes réponses",
    all: "Tous", complete: "Bilan complet", indicative: "Prédiagnostic en ligne",
    empty: "Aucun bilan complet sur cette page.",
    emptyAll: "Vos bilans apparaîtront ici dès la première analyse.",
    done: "Terminé", old: "Remplacé", open: "Ouvrir",
    columns: ["Bilan", "Résultat", "Statut", "Action"],
    next: "Pour aller plus loin",
    links: { evolution: ["Évolution de mes résultats", "Comparer vos bilans dans le temps"], solutions: ["Solutions adaptées", "Des services selon vos priorités"], assistance: ["Parler à un conseiller", "Relire votre bilan avec Matricia"] },
  },
  ar: {
    noFinding: "لا يرصد هذا التحليل أي نقطة للمعالجة.",
    unreadable: "تفاصيل هذا التحليل غير متاحة مؤقتاً. حاولوا بعد قليل.",
    ready: "إجاباتكم محفوظة. ابدؤوا التحليل لمعرفة أولوياتكم.",
    start: "أجيبوا عن بعض الأسئلة حول مؤسستكم: تستخرج ماتريسيا أولوياتكم والإجراءات المطلوبة.",
    others: (count: number) => `عرض الأولويات الأخرى (${count})`,
    full: "عرض التحليل الكامل",
    noText: "راجعوا التفسير في التحليل",
    noAction: "يُحدد مع مستشار",
    blocking: "يعيق المتابعة",
    request: "عرض طلبي",
    result: "نتيجتكم",
    points: (open: number, blocking: number) => open === 0 ? "لا توجد نقطة للمعالجة" : `نقاط للمعالجة: ${open}${blocking ? `، منها معيقة: ${blocking}` : ""}`,
    noActivity: "يُستكمل في ملف مؤسستكم",
    noResult: "لا يوجد تحليل محسوب حالياً",
    analysis: "عرض تحليلي",
    progress: (done: number, total: number) => `${done} إجابة من ${total}`,
    refresh: "تحديث التحليل",
    refreshLead: "هل تغيّر وضعكم؟ راجعوا إجاباتكم، وتبقى تحليلاتكم السابقة محفوظة.",
    review: "مراجعة إجاباتي",
    all: "الكل", complete: "تحليل كامل", indicative: "تقييم أولي عبر الإنترنت",
    empty: "لا يوجد تحليل كامل في هذه الصفحة.",
    emptyAll: "ستظهر تحليلاتكم هنا بعد أول تحليل.",
    done: "مكتمل", old: "تم استبداله", open: "فتح",
    columns: ["التحليل", "النتيجة", "الحالة", "الإجراء"],
    next: "للمزيد",
    links: { evolution: ["تطور نتائجي", "قارنوا تحليلاتكم عبر الزمن"], solutions: ["حلول ملائمة", "خدمات حسب أولوياتكم"], assistance: ["التحدث إلى مستشار", "مراجعة التحليل مع ماتريسيا"] },
  },
} as const;

const TONES = ["coral", "violet", "sky"] as const;
/** The mockup shows three priorities; the rest stays one click away. */
const SHOWN = 3;

export type DiagnosticFilter = "all" | "complete" | "indicative";
export type DiagnosticHistoryRow = { id: string; title: string; score: string; rating: string; current: boolean; href: string };

export function DiagnosticsBoard({ locale, latest, detailFailed = false, priorities, openCount, blockingCount, activity, hasSubmittedAssessment, draft, analysis, notice, history, filter, filterHrefs, historyFailed = false, indicativeHistory, indicativeCount, pagination, hrefs }: {
  locale: Locale;
  latest: { score: string; rating: string; date: string; href: string } | null;
  detailFailed?: boolean;
  priorities: DiagnosticPriority[];
  openCount: number;
  blockingCount: number;
  activity: string | null;
  hasSubmittedAssessment: boolean;
  draft: { answered: number; total: number; href: string } | null;
  /** The « Voir mes priorités » form (#analyse). First while nothing is computed yet, last afterwards. */
  analysis?: ReactNode;
  notice?: ReactNode;
  history: DiagnosticHistoryRow[];
  filter: DiagnosticFilter;
  filterHrefs: Record<DiagnosticFilter, string>;
  historyFailed?: boolean;
  indicativeHistory?: ReactNode;
  indicativeCount: number;
  pagination?: ReactNode;
  hrefs: { questionnaire: string; evolution: string; solutions: string; assistance: string; profile: string };
}) {
  const c = spaceCopy(locale);
  const t = copy[locale];
  const others = Math.max(0, priorities.length - SHOWN);
  const emptyAll = filter === "all" && !historyFailed && history.length === 0 && indicativeCount === 0;
  const facts = [
    { id: "activity", tone: "violet", Icon: Briefcase, label: c.activity, value: activity ?? t.noActivity },
    { id: "result", tone: "sky", Icon: Gauge, label: t.result, value: latest ? `${latest.score}/100 · ${latest.rating}` : t.noResult },
    ...(latest && !detailFailed ? [{ id: "attention", tone: "coral", Icon: Flag, label: c.attention, value: t.points(openCount, blockingCount) }] : []),
  ];
  const links = [
    { id: "evolution", tone: "violet", Icon: TrendingUp, href: hrefs.evolution },
    { id: "solutions", tone: "mint", Icon: Layers, href: hrefs.solutions },
    { id: "assistance", tone: "coral", Icon: Headset, href: hrefs.assistance },
  ] as const;
  return (
    <main className="client-page client-rq client-dg">
      {notice}
      <div className="client-dg-layout">
        <div className="client-dg-main">
          <section className="client-card client-pj-card" aria-labelledby="diag-priorities">
            <header>
              <span className="client-rq-icon" data-tone="coral" aria-hidden><Target className="size-5" /></span>
              <div><h2 id="diag-priorities">{c.diagNow}</h2>{priorities.length ? <p>{c.diagNowLead}</p> : null}</div>
              {latest ? <p className="client-dg-score"><strong dir="ltr">{latest.score}/100</strong><small>{latest.date}</small></p> : null}
            </header>
            {priorities.length ? (
              <ol className="client-dg-priorities">
                {priorities.slice(0, SHOWN).map((row, index) => {
                  const tone = TONES[index % TONES.length];
                  return (
                    <li key={row.id} data-tone={tone}>
                      <div className="client-dg-priority-head">
                        <span className="client-dg-number" aria-hidden>{index + 1}</span>
                        <h3>{row.title}</h3>
                        <Link href={row.href} className="client-dg-cta">{row.cta === "need" ? c.describeNeed : row.cta === "request" ? t.request : c.seePlan}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
                      </div>
                      <dl>
                        <div><dt>{c.constat}</dt><dd>{row.finding ?? t.noText}</dd></div>
                        <div><dt>{c.impact}</dt><dd>{row.severity ? labelDiagnosticSeverity(locale, row.severity) : t.noText}{row.blocking ? ` · ${t.blocking}` : ""}</dd></div>
                        <div><dt>{c.recommended}</dt><dd>{row.action ?? (row.why ? row.title : t.noAction)}</dd></div>
                        <div><dt>{c.why}</dt><dd>{row.why ?? t.noText}</dd></div>
                      </dl>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="client-dg-empty">
                <p role="status">{latest ? (detailFailed ? t.unreadable : t.noFinding) : hasSubmittedAssessment ? t.ready : t.start}</p>
                {latest ? null : hasSubmittedAssessment ? <HashAwareLink href="#analyse" className="client-kpi-cta" data-tone="violet">{c.computeAnalysis}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></HashAwareLink> : draft ? null : <Link href={hrefs.questionnaire} className="client-kpi-cta" data-tone="violet">{c.startQuestionnaire}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>}
              </div>
            )}
            {latest ? <p className="client-pj-links"><Link href={latest.href}>{others ? t.others(others) : t.full}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link></p> : null}
          </section>
          {latest ? null : analysis}
          <section className="client-card client-pj-card client-dg-history" aria-labelledby="diag-history-title">
            <header><span className="client-rq-icon" data-tone="sky" aria-hidden><FileText className="size-5" /></span><div><h2 id="diag-history-title">{c.myRuns}</h2><p>{c.myRunsLead}</p></div></header>
            <nav className="client-dc-tabs" aria-label={c.myRuns}>
              {(["all", "complete", "indicative"] as const).map((item) => <Link key={item} href={filterHrefs[item]} aria-current={filter === item ? "page" : undefined}>{t[item]}</Link>)}
            </nav>
            {emptyAll ? <p className="client-dc-empty" role="status">{t.emptyAll}</p> : <>
              {filter !== "indicative" && history.length ? (
                <table className="client-rq-table" role="table">
                  <thead role="rowgroup"><tr role="row">{t.columns.map((column) => <th key={column} role="columnheader" scope="col">{column}</th>)}</tr></thead>
                  <tbody role="rowgroup">{history.map((row) => (
                    <tr key={row.id} role="row">
                      <td role="cell"><span className="client-rq-need"><span className="client-rq-doc" aria-hidden><ClipboardCheck className="size-4" /></span><strong>{row.title}</strong></span></td>
                      <td role="cell" data-label={t.columns[1]}><span><bdi dir="ltr">{row.score}/100</bdi> · {row.rating}</span></td>
                      <td role="cell" data-label={t.columns[2]}><span className="client-rq-chip" data-tone={row.current ? "mint" : undefined}>{row.current ? t.done : t.old}</span></td>
                      <td role="cell"><Link href={row.href} className="client-rq-open" aria-label={`${t.open} : ${row.title}`}>{t.open}</Link></td>
                    </tr>
                  ))}</tbody>
                </table>
              ) : null}
              {filter !== "indicative" && !history.length && !historyFailed ? <p className="client-dc-empty" role="status">{t.empty}</p> : null}
              {filter !== "complete" && (indicativeCount > 0 || filter === "indicative") ? <div className="client-dg-indicative">{indicativeHistory}</div> : null}
            </>}
            {pagination}
          </section>
          {latest ? analysis : null}
        </div>
        <aside className="client-dc-side">
          <section className="client-card client-pj-card" aria-labelledby="diag-understood">
            <header><span className="client-rq-icon" aria-hidden><UserRound className="size-5" /></span><div><h2 id="diag-understood">{c.understood}</h2></div></header>
            <ul className="client-dg-facts">{facts.map(({ id, tone, Icon, label, value }) => <li key={id}><span className="client-rq-icon" data-shape="square" data-tone={tone} aria-hidden><Icon className="size-5" /></span><span><strong>{label}</strong><small>{value}</small></span></li>)}</ul>
            <div className="client-dg-actions">
              <Link href={hrefs.profile} className="client-rq-open" aria-label={`${c.modify} : ${c.activity}`}>{c.modify}</Link>
              {latest ? <Link href={latest.href} className="client-rq-open" data-solid>{t.analysis}</Link> : null}
            </div>
          </section>
          {draft || latest ? (
            <section className="client-card client-pj-card client-dg-resume" aria-labelledby="diag-resume">
              <header><span className="client-rq-icon" data-tone="mint" aria-hidden><RefreshCw className="size-5" /></span><div><h2 id="diag-resume">{draft ? c.resume : t.refresh}</h2></div></header>
              <p className="client-fi-text">{draft ? c.resumeLead : t.refreshLead}</p>
              {draft && draft.total > 0 ? <><progress max={draft.total} value={draft.answered} aria-label={c.resume} /><small>{t.progress(draft.answered, draft.total)}</small></> : null}
              <Link href={draft?.href ?? hrefs.questionnaire} className="client-rq-open">{draft ? c.continue : t.review}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
            </section>
          ) : null}
          <section className="client-card client-pj-card" aria-labelledby="diag-next">
            <header><div><h2 id="diag-next">{t.next}</h2></div></header>
            <ul className="client-fi-options">
              {links.map(({ id, tone, Icon, href }) => <li key={id}><Link href={href}><span className="client-rq-icon" data-shape="square" data-tone={tone} aria-hidden><Icon className="size-5" /></span><span><strong>{t.links[id][0]}</strong><small>{t.links[id][1]}</small></span><ChevronRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>)}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
