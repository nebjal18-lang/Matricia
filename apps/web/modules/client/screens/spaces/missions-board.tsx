import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight, Bell, CalendarDays, Check, FileText, FolderOpen, Info, ListChecks, Package, PenLine, Scale, Briefcase } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import type { MissionBoardView, MissionValidation, StepState } from "@/modules/client/data/spaces/missions-view";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-requests-projects.css";

export type { MissionBoardView };

const copy = {
  fr: {
    kinds: { deliverable: "Valider un livrable", milestone: "Valider une étape", amendment: "Répondre à un avenant" },
    noValidation: "Rien à valider pour le moment.",
    more: (n: number) => (n === 1 ? "1 autre élément à valider dans les dossiers ci-dessous." : `${n} autres éléments à valider dans les dossiers ci-dessous.`),
    choose: "Choisir un projet",
    journey: { need: "Demande", offer: "Offre choisie", contract: "Contrat", mission: "Mission", milestones: "Jalons", delivery: "Livraison" },
    states: { done: "Terminé", current: "En cours", todo: "À venir", upcoming: "À venir" },
    tasks: "Étapes du projet",
    noStep: "Aucune étape n’est encore planifiée pour ce projet.",
    review: (n: number) => (n === 0 ? "Le prestataire attend votre validation sur cette étape." : n === 1 ? "1 livrable remis, à examiner avant votre réponse." : `${n} livrables remis, à examiner avant votre réponse.`),
    due: "Échéance",
    next: "Étape suivante",
    detail: "Voir le détail",
    noDecision: "Aucune décision attendue sur ce projet.",
    filesLead: "Livrables et contrat du projet suivi.",
    fileKinds: { deliverable: "Livrable", contract: "Contrat" },
    view: "Voir",
  },
  ar: {
    kinds: { deliverable: "المصادقة على تسليم", milestone: "المصادقة على مرحلة", amendment: "الرد على ملحق" },
    noValidation: "لا شيء للمصادقة عليه حالياً.",
    more: (n: number) => (n === 1 ? "عنصر آخر للمصادقة في الملفات أدناه." : `${n} عناصر أخرى للمصادقة في الملفات أدناه.`),
    choose: "اختيار مشروع",
    journey: { need: "الطلب", offer: "العرض المختار", contract: "العقد", mission: "المهمة", milestones: "المراحل", delivery: "التسليم" },
    states: { done: "منجز", current: "جارٍ", todo: "قادم", upcoming: "قادم" },
    tasks: "مراحل المشروع",
    noStep: "لم تُبرمج أي مرحلة لهذا المشروع بعد.",
    review: (n: number) => (n === 0 ? "ينتظر مقدم الخدمة مصادقتكم على هذه المرحلة." : n === 1 ? "تسليم واحد للمراجعة قبل ردكم." : `${n} تسليمات للمراجعة قبل ردكم.`),
    due: "الأجل",
    next: "المرحلة التالية",
    detail: "عرض التفاصيل",
    noDecision: "لا قرار مطلوب في هذا المشروع.",
    filesLead: "تسليمات وعقد المشروع المتابَع.",
    fileKinds: { deliverable: "تسليم", contract: "عقد" },
    view: "عرض",
  },
} as const;

const VALIDATION_ICONS: Record<MissionValidation["kind"], { Icon: typeof FileText; tone: string }> = {
  deliverable: { Icon: FileText, tone: "coral" },
  milestone: { Icon: ListChecks, tone: "violet" },
  amendment: { Icon: PenLine, tone: "sky" },
};

function Go() {
  return <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />;
}

function Card({ id, title, lead, icon, tone, aside, className = "", children }: { id: string; title: string; lead: string; icon: ReactNode; tone: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`client-card client-pj-card ${className}`} aria-labelledby={`${id}-title`}>
      <header>
        <span className="client-rq-icon" data-tone={tone} aria-hidden>{icon}</span>
        <div><h2 id={`${id}-title`}>{title}</h2><p>{lead}</p></div>
        {aside}
      </header>
      {children}
    </section>
  );
}

function StepDot({ state }: { state: StepState }) {
  return <span className="client-pj-dot" aria-hidden>{state === "done" ? <Check className="size-3.5" /> : null}</span>;
}

export function MissionsBoard({ locale, query, view }: { locale: Locale; query: string; organizationName?: string | null; view?: MissionBoardView | undefined }) {
  const c = spaceCopy(locale);
  const t = copy[locale];
  if (!view || (view.projects.length === 0 && view.validations.length === 0)) {
    return (
      <main className="client-page">
        <article className="client-card">
          <WorkspaceHeading id="missions-1" Icon={Briefcase} title={c.misTitle} />
          <p>{locale === "ar" ? "لا توجد مهمة جارية. أكملوا طلبكم للحصول على عروض، ثم اختيار مقدم الخدمة والعقد يفتحان المهمة." : "Aucune mission en cours. Complétez votre demande pour recevoir des devis ; le choix du prestataire et le contrat ouvriront la mission."}</p>
          <div className="client-offer-actions">
            <Link href={`/${locale}/client/demandes${query}`} className="client-rq-open">{c.allRequests}<Go /></Link>
            <Link href={`/${locale}/besoin${query}`} className="client-rq-open">{c.newNeed}<Go /></Link>
          </div>
        </article>
      </main>
    );
  }
  const selected = view.projects.find((project) => project.selected);
  const { decision } = view;
  return (
    <main className="client-page client-pj">
      <Card id="validations" title={c.nextValidations} lead={c.nextValidationsLead} icon={<Bell className="size-5" />} tone="violet">
        {view.validations.length === 0 ? <p className="client-rq-note">{t.noValidation}</p> : (
          <ul className="client-pj-validations">
            {view.validations.map((item) => {
              const { Icon, tone } = VALIDATION_ICONS[item.kind];
              return (
                <li key={item.id}>
                  <span className="client-rq-icon" data-shape="square" data-tone={tone} aria-hidden><Icon className="size-5" /></span>
                  <span><strong>{t.kinds[item.kind]}</strong><span>{item.title}</span><small>{item.detail}</small></span>
                  <HashAwareLink href={item.href} className="client-rq-open">{c.open}<span className="sr-only"> : {item.title}</span><Go /></HashAwareLink>
                </li>
              );
            })}
          </ul>
        )}
        {view.moreValidations > 0 ? <p className="client-rq-note">{t.more(view.moreValidations)}</p> : null}
      </Card>
      {selected ? (
        <div className="client-pj-layout">
          <Card id="suivi" title={c.follow} lead={selected.title} icon={<FolderOpen className="size-5" />} tone="violet" className="client-pj-follow">
            {view.projects.length > 1 ? (
              <nav className="client-pj-projects" aria-label={t.choose}>
                {view.projects.map((project) => <Link key={project.id} href={project.href} scroll={false} aria-current={project.selected ? "true" : undefined}>{project.title}</Link>)}
              </nav>
            ) : null}
            <ol className="client-pj-journey" aria-label={c.follow}>
              {view.journey.map((step) => (
                <li key={step.id} data-state={step.state} aria-current={step.state === "current" ? "step" : undefined}>
                  <StepDot state={step.state} />
                  <span>{t.journey[step.id]}<span className="sr-only"> ({t.states[step.state]})</span></span>
                </li>
              ))}
            </ol>
            <h3>{t.tasks}</h3>
            {view.steps.length === 0 ? <p className="client-rq-note">{t.noStep}</p> : (
              <ol className="client-pj-steps">
                {view.steps.map((step) => (
                  <li key={step.id} data-state={step.state}>
                    <StepDot state={step.state} />
                    <span><strong>{step.title}</strong><small>{step.detail}</small></span>
                    <span className="client-rq-chip" data-tone={step.state === "done" ? "mint" : step.state === "current" ? "violet" : "neutral"}>{t.states[step.state]}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
          <div className="client-pj-side">
            <Card id="decisions" title={c.decisions} lead={c.decisionsLead} icon={<Scale className="size-5" />} tone="coral">
              {decision ? (
                <div className="client-pj-decision">
                  <div className="client-pj-decision-head">
                    <span className="client-rq-icon" data-shape="square" data-tone="violet" aria-hidden><FileText className="size-5" /></span>
                    <h3>{decision.title}</h3>
                    <Link href={decision.href} className="client-rq-open">{t.detail}<Go /></Link>
                  </div>
                  <dl>
                    <div><dt><Package className="size-4" aria-hidden />{c.contextLabel}</dt><dd>{t.review(decision.count)}</dd></div>
                    {decision.due ? <div><dt><CalendarDays className="size-4" aria-hidden />{t.due}</dt><dd>{decision.due}</dd></div> : null}
                    {decision.next ? <div><dt><ListChecks className="size-4" aria-hidden />{t.next}</dt><dd>{decision.next}</dd></div> : null}
                  </dl>
                  <p className="client-pj-notice"><Info className="size-4" aria-hidden />{c.decisionNote}</p>
                </div>
              ) : <p className="client-rq-note">{t.noDecision}</p>}
            </Card>
            <Card id="echanges" title={c.docsExchanges} lead={t.filesLead} icon={<FileText className="size-5" />} tone="violet">
              <ul className="client-pj-files">
                {view.files.map((file) => (
                  <li key={file.id}>
                    <span className="client-rq-icon" data-shape="square" data-tone={file.kind === "contract" ? "mint" : "coral"} aria-hidden>{file.kind === "contract" ? <PenLine className="size-4" /> : <FileText className="size-4" />}</span>
                    <span><strong>{file.title}</strong><small>{t.fileKinds[file.kind]} · {file.detail}</small></span>
                    <Link href={file.href} className="client-rq-open">{t.view}<span className="sr-only"> : {file.title}</span><Go /></Link>
                  </li>
                ))}
              </ul>
              <p className="client-pj-links">
                <Link href={`/${locale}/client/documents${query}`}>{c.docsTab}<Go /></Link>
                <Link href={`/${locale}/messagerie${query}`}>{c.messagesTab}<Go /></Link>
              </p>
            </Card>
          </div>
        </div>
      ) : null}
    </main>
  );
}
