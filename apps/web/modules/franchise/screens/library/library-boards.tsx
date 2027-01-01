import { franchiseHomePriorities } from "@/modules/franchise/data/library/home-priorities";
import { coveragePercent,libraryTranslationCoverage } from "@/modules/franchise/data/library/translation-coverage";
import { plural } from "@/modules/shared/lib/format/plural";
import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight,Beaker,Layers,BookOpen,CheckCircle2,ClipboardList,FileText,Globe,LineChart,Lock,MessageSquare,Scale,Send,Users,Plus, Route, ListChecks, History, SlidersHorizontal } from "lucide-react";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { franchiseAnswerTypeLabel } from "@/modules/franchise/data/labels/codes";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { catalogStatusLabel,catalogStatusTone,type FranchiseCatalogRow,type FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { networkStateLabel } from "@/modules/franchise/data/network/filters";
import { StatusChip } from "./library-chips";
import { FranchiseRowMenu,validationChipLabel,validationChipTone,workflowChipLabel } from "./library-chrome";
import { FranchiseCategoryCreateForm,FranchiseHierarchySubmitForm,FranchisePublishReleaseForm,FranchiseSubcategoryCreateForm } from "./catalog-commands";
export { StatusChip };

const pipelineIcons = [ClipboardList, FileText, Scale, Beaker, Send, Globe, Users] as const;
const pipelineTones = ["violet", "peach", "mint", "sky", "peach", "mint", "violet"] as const;
const kpiIcons = [FileText, Send, MessageSquare, BookOpen] as const;
const kpiTones = ["violet", "peach", "mint", "sky"] as const;

/** Une publication est désignée par son rang, jamais par sa clé technique (ex. MATRICIA_GOLD_MASTER_BASELINE_V1_COM). */
function releaseTitle(rank: number, locale: Locale) {
  return locale === "ar" ? `نشر المكتبة رقم ${rank}` : `Publication n° ${rank}`;
}

export function nextAction(status: string, locale: Locale) {
  const c = libraryCopy(locale);
  if (status === "DRAFT") return c.completeDraft;
  if (status === "REJECTED" || status === "CHANGES_REQUESTED") return c.seeComments;
  if (["IN_REVIEW", "FRANCHISE_REVIEW", "CENTRAL_REVIEW"].includes(status)) return c.waitReturn;
  if (status === "PUBLISHED" || status === "APPROVED") return c.simulate;
  return c.submit;
}

export function kindLabel(kind: FranchiseCatalogRow["kind"], locale: Locale) {
  const c = libraryCopy(locale);
  if (kind === "SERVICE") return c.serviceKind;
  if (kind === "QUESTIONNAIRE") return c.questionnaireKind;
  return c.ruleKind;
}

export function LanguageMarks({ item }: { item: FranchiseCatalogRow }) {
  const hasFr = Boolean(item.nameFr);
  const hasAr = Boolean(item.nameAr);
  if (!hasFr && !hasAr)
    return (
      <span className="franchise-langs">
        <span className="client-access-note">—</span>
      </span>
    );
  return (
    <span className="franchise-langs">
      {hasFr ? <span className="franchise-lang">FR</span> : null}
      {hasAr ? (
        <span className="franchise-lang" data-tone="mint">
          AR
        </span>
      ) : null}
    </span>
  );
}

export function KindChip({ kind, locale }: { kind: FranchiseCatalogRow["kind"]; locale: Locale }) {
  return (
    <em className="franchise-kind-chip" data-kind={kind}>
      {kindLabel(kind, locale)}
    </em>
  );
}

function KindIcon({ kind }: { kind: FranchiseCatalogRow["kind"] }) {
  if (kind === "QUESTIONNAIRE") return <FileText className="size-4" aria-hidden />;
  if (kind === "RULE") return <Scale className="size-4" aria-hidden />;
  return <ClipboardList className="size-4" aria-hidden />;
}

export function FranchiseLibraryHomeBoard({ locale, query, workspace }: { locale: Locale; query: string; workspace: FranchiseLibraryWorkspace }) {
  const c = libraryCopy(locale);
  const queue = [...workspace.questionnaires, ...workspace.services, ...workspace.rules].filter((item) => item.status !== "ARCHIVED" && item.status !== "RETIRED").slice(0, 8);
  const treatItems = queue.slice(0, 5).map((item, index) => ({
    href: item.href,
    title: item.title,
    tone: (["peach", "sky", "violet", "mint", "peach"] as const)[index] ?? "peach",
  }));
  const activity = [
    ...workspace.questionnaires,
    ...workspace.services,
    ...workspace.rules,
    ...workspace.releases.map((item) => ({
      id: item.id,
      title: locale === "ar" ? "نشر المكتبة" : "Publication de la bibliothèque",
      status: item.status,
      href: `/${locale}/franchise/validations${query}`,
      kind: "QUESTIONNAIRE" as const,
    })),
  ].slice(0, 5);
  const kpis = [
    { label: c.drafts, help: c.draftsHelp, value: workspace.counts.drafts, href: `/${locale}/franchise/validations/brouillons${query}` },
    { label: c.inReview, help: c.inReviewHelp, value: workspace.counts.inReview, href: `/${locale}/franchise/validations/en-cours${query}` },
    { label: c.returns, help: c.returnsHelp, value: workspace.counts.returns, href: `/${locale}/franchise/validations/corrections${query}` },
    { label: c.published, help: c.publishedHelp, value: workspace.counts.published, href: `/${locale}/franchise/validations/publications${query}` },
  ];
  return (
    <main className="client-page franchise-home-page">
      {(workspace.mandates?.length ?? 0) > 1 ? (
        <nav aria-label={locale === "ar" ? "اختيار التفويض" : "Choisir le mandat"} className="flex flex-wrap gap-3">
          {workspace.mandates?.map((mandate, index) => (
            <Link
              key={mandate.id}
              aria-current={mandate.id === workspace.mandate.franchiseId ? "page" : undefined}
              className="franchise-tool"
              href={`/${locale}/franchise/accueil?organizationId=${mandate.organizationId}&franchiseId=${mandate.id}`}
            >
              {locale === "ar" ? `التفويض ${index + 1} · ${mandate.type === "IT" ? "تقنية المعلومات" : "قياسي"}` : `Mandat ${index + 1} · ${mandate.type === "IT" ? "Informatique" : "Standard"}`}
            </Link>
          ))}
        </nav>
      ) : null}
      <p className="franchise-home-lead-mobile">{c.homeLeadMobile}</p>
      <section className="client-card franchise-home-now" aria-labelledby="franchise-home-now">
        <h2 id="franchise-home-now">{c.doNow}</h2>
        <ul className="franchise-home-now-list">
          {franchiseHomePriorities(workspace.counts, locale, query).map((item) => (
            <li key={item.key} data-tone={item.tone}>
              <span>
                <strong>{item.title}</strong>
                <small>{item.detail}</small>
              </span>
              <Link href={item.href} className="franchise-tool franchise-tool-primary">
                {item.action}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="franchise-treat franchise-home-kpis">
        {kpis.map((item, index) => {
          const Icon = kpiIcons[index] ?? FileText;
          return (
            <Link key={item.label} href={item.href} className="franchise-kpi-tile" data-tone={kpiTones[index]}>
              <span className="franchise-kpi-icon">
                <Icon className="size-4" aria-hidden />
              </span>
              <span>
                <strong dir="ltr">{item.value}</strong>
                <small>{item.label}</small>
                <small className="franchise-kpi-help">{item.help}</small>
              </span>
              <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
            </Link>
          );
        })}
      </section>
      <article className="client-card franchise-home-journey">
        <WorkspaceHeading id="library-section-1" Icon={Route} title={c.journey}><Link href={`/${locale}/franchise/services/nouveau${query}`} className="franchise-tool franchise-tool-primary franchise-create-content">
            {c.createContent}
          </Link>
        </WorkspaceHeading>
        <ol className="franchise-pipeline franchise-pipeline-full">
          {c.steps.map(([title, text], index) => {
            const Icon = pipelineIcons[index] ?? ClipboardList;
            return (
              <li key={title}>
                <span className="franchise-pipe-row">
                  <span className="franchise-pipe-icon" data-tone={pipelineTones[index]}>
                    <Icon className="size-4" />
                  </span>
                  {index < c.steps.length - 1 ? <span className="franchise-pipe-arrow" aria-hidden /> : null}
                </span>
                <strong>
                  {index + 1}. {title}
                </strong>
                <small>{text}</small>
              </li>
            );
          })}
        </ol>
        <ol className="franchise-pipeline franchise-pipeline-mobile">
          {c.mobileSteps.map(([title, text], index) => {
            const Icon = [ClipboardList, Users, CheckCircle2, LineChart][index] ?? ClipboardList;
            return (
              <li key={title} data-active={index === 0 ? "true" : undefined}>
                <span className="franchise-pipe-row">
                  <span className="franchise-pipe-icon" data-tone={index === 0 ? "violet" : "sky"}>
                    <Icon className="size-4" />
                  </span>
                  {index < c.mobileSteps.length - 1 ? <span className="franchise-pipe-arrow" aria-hidden /> : null}
                </span>
                <strong>
                  {index + 1}. {title}
                </strong>
                <small>{text}</small>
              </li>
            );
          })}
        </ol>
      </article>
      <section className="franchise-home-grid">
        <article className="client-card">
          <WorkspaceHeading id="library-section-2" Icon={ListChecks} tone="coral" title={c.queue}><Link href={`/${locale}/franchise/actions${query}`} className="client-soft-link">
              {c.seeAll}
            </Link>
          </WorkspaceHeading>
          {queue.length === 0 ? (
            <p>{c.emptyQueue}</p>
          ) : (
            <>
              <ul className="franchise-mobile-queue">
                {queue.map((item) => (
                  <li key={`m-${item.id}`}>
                    <span className="franchise-kpi-icon" data-tone={catalogStatusTone(item.status)}>
                      <KindIcon kind={item.kind} />
                    </span>
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {workflowChipLabel(item.status, locale)} · {item.versionLabel ?? "v1"}
                      </small>
                    </span>
                    <em className="client-status-chip" data-tone={validationChipTone(item.status)}>
                      {validationChipLabel(item.status, locale)}
                    </em>
                    <Link href={item.href} className="client-soft-link" aria-label={item.title}>
                      <ArrowRight className="size-4 rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
              <div tabIndex={0} className="client-table-wrap client-compare franchise-home-queue-table">
                <table className="client-space-table">
                  <thead>
                    <tr>
                      <th>{c.element}</th>
                      <th>{c.kind}</th>
                      <th>{c.linked}</th>
                      <th>{c.version}</th>
                      <th>{c.languages}</th>
                      <th>{c.validation}</th>
                      <th>{c.state}</th>
                      <th>{c.next}</th>
                      <th>
                        <span className="sr-only">{c.rowActions}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="franchise-row-title">
                            <span className="franchise-kpi-icon" data-tone="violet">
                              <KindIcon kind={item.kind} />
                            </span>
                            <strong>{item.title}</strong>
                          </span>
                        </td>
                        <td>
                          <KindChip kind={item.kind} locale={locale} />
                        </td>
                        <td>{item.subcategory ?? item.category ?? "—"}</td>
                        <td>{item.versionLabel ?? "—"}</td>
                        <td>
                          <LanguageMarks item={item} />
                        </td>
                        <td>
                          <em className="client-status-chip" data-tone={validationChipTone(item.status)}>
                            {validationChipLabel(item.status, locale)}
                          </em>
                        </td>
                        <td>
                          <em className="client-status-chip" data-tone={catalogStatusTone(item.status)}>
                            {workflowChipLabel(item.status, locale)}
                          </em>
                        </td>
                        <td>
                          <Link href={item.href}>{nextAction(item.status, locale)}</Link>
                        </td>
                        <td>
                          <FranchiseRowMenu href={item.href} label={item.title} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <header className="client-priority-head franchise-section-head">
            <h2>{c.quick}</h2>
          </header>
          <div className="franchise-toolbar">
            <Link href={`/${locale}/franchise/services/nouveau${query}`} className="franchise-tool franchise-tool-primary">
              <ClipboardList className="size-4" aria-hidden /> {c.createService}
            </Link>
            <Link href={`/${locale}/franchise/questions${query}`} className="franchise-tool franchise-tool-peach">
              <FileText className="size-4" aria-hidden /> {c.createQuestion}
            </Link>
            <Link href={`/${locale}/franchise/questionnaires/nouveau${query}`} className="franchise-tool">
              <FileText className="size-4" aria-hidden /> {c.createQuestionnaire}
            </Link>
            <Link href={`/${locale}/franchise/regles/nouvelle${query}`} className="franchise-tool franchise-tool-mint">
              <Scale className="size-4" aria-hidden /> {c.createRule}
            </Link>
            <Link href={`/${locale}/franchise/regles${query}#simulation`} className="franchise-tool">
              <Beaker className="size-4" aria-hidden /> {c.simulate}
            </Link>
          </div>
          <p className="client-access-note">{c.clientsNote}</p>
        </article>
        <aside className="franchise-home-rail">
          <article className="client-card">
            <header className="client-priority-head">
              <h2>{c.treatNow}</h2>
              <Link href={`/${locale}/franchise/validations${query}`} className="client-soft-link">
                {c.seeAll}
              </Link>
            </header>
            <ul className="franchise-dot-list">
              {treatItems.length === 0 ? (
                <li>
                  <span className="client-access-note">{c.noActivity}</span>
                </li>
              ) : (
                treatItems.map((item) => (
                  <li key={`${item.href}-${item.title}`}>
                    <span className="franchise-dot" data-tone={item.tone} />
                    <strong>{item.title}</strong>
                    <Link href={item.href} className="client-soft-link" aria-label={item.title}>
                      <ArrowRight className="size-4 rtl:rotate-180" />
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </article>
          <article className="client-card franchise-reminders">
            <header>
              <h2>{c.reminders}</h2>
            </header>
            <ul className="franchise-dot-list">
              {c.reminderItems.map((item) => (
                <li key={item}>
                  <span className="franchise-dot" data-tone="peach" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
          <article className="client-card" id="activite">
            <header className="client-priority-head">
              <h2>{c.activity}</h2>
              <Link href={`/${locale}/franchise/validations/historique${query}`} className="client-soft-link">
                {c.seeAll}
              </Link>
            </header>
            {activity.length === 0 ? (
              <p>{c.noActivity}</p>
            ) : (
              <ol className="franchise-activity">
                {activity.map((item) => (
                  <li key={item.id}>
                    <span className="franchise-dot" data-tone={catalogStatusTone(item.status)} />
                    <span>
                      <strong>{item.title}</strong>
                      <small>{catalogStatusLabel(item.status, locale)}</small>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </article>
        </aside>
      </section>
    </main>
  );
}

export function FranchiseLibraryStructureBoard({
  locale,
  query,
  workspace,
  view,
  commandIdentity,
  organizationId = null,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  view: "categories" | "version" | "historique";
  commandIdentity: { idempotencyKey: string; correlationId: string };
  organizationId?: string | null;
}) {
  const c = libraryCopy(locale);
  const ar = locale === "ar";
  const { mandate, categories, releases, counts } = workspace;
  const base = `/${locale}/franchise/bibliotheque`;
  const tabs = [
    { id: "categories", label: ar ? "الفئات" : "Catégories" },
    { id: "version", label: ar ? "الإصدار الحالي" : "Version en cours" },
    { id: "historique", label: ar ? "سجل النشر" : "Publications" },
  ] as const;
  const scope = { locale, libraryId: mandate.libraryId, franchiseId: mandate.franchiseId, organizationId, commandIdentity };
  // Only drafts can be sent to Matricia: the others have no form to show.
  const drafts = categories.flatMap((category) => [
    ...(category.status === "DRAFT" ? [{ item: category, type: "CATEGORY" as const }] : []),
    ...category.children.filter((child) => child.status === "DRAFT").map((child) => ({ item: child, type: "SUBCATEGORY" as const })),
  ]);
  return (
    <main className="client-page" data-franchise-nested={view}>
      <nav className="client-tabs" aria-label={c.libraryTitle}>
        {tabs.map((tab) => (
          <Link key={tab.id} href={`${base}/${tab.id}${query}`} aria-current={view === tab.id ? "page" : undefined}>
            {tab.label}
          </Link>
        ))}
      </nav>
      {view === "categories" ? (
        <>
          <section className="client-card" aria-labelledby="structure-categories">
            <WorkspaceHeading id="structure-categories" Icon={BookOpen} title={ar ? "الفئات" : "Catégories"} detail={ar ? "كيف يجد العميل خدماتكم." : "Comment un client retrouve vos services."} />
            {categories.length === 0 ? (
              <p className="client-access-note">{c.emptyCategories}</p>
            ) : (
              <ul className="client-feed">
                {categories.map((category) => (
                  <li key={category.id}>
                    <span>
                      <strong>{category.title}</strong>
                      <small>{category.children.map((child) => child.title).join(" · ") || (ar ? "بدون فئة فرعية" : "Sans sous-catégorie")}</small>
                    </span>
                    <StatusChip status={category.status ?? mandate.libraryStatus} locale={locale} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {drafts.length > 0 ? (
            <section className="client-card" aria-labelledby="structure-drafts">
              <WorkspaceHeading id="structure-drafts" Icon={Send} tone="coral" title={ar ? "للإرسال إلى Matricia" : "À envoyer à Matricia"} detail={ar ? "تظهر الفئة للعملاء بعد المصادقة عليها." : "Une catégorie apparaît chez les clients une fois validée."} />
              <div className="client-stack">
                {drafts.map(({ item, type }) => (
                  <FranchiseHierarchySubmitForm key={item.id} {...scope} objectType={type} item={item} />
                ))}
              </div>
            </section>
          ) : null}
          <WorkspaceDisclosure
            id="new-category"
            Icon={Plus}
            tone="coral"
            title={c.createCategory}
            detail={ar ? "مجموعة خدمات جديدة." : "Un nouveau groupe de services."}
            open={categories.length === 0}
          >
            <FranchiseCategoryCreateForm {...scope} />
          </WorkspaceDisclosure>
          <WorkspaceDisclosure id="new-subcategory" Icon={Plus} tone="peach" title={c.createSubcategory} detail={ar ? "تفصيل داخل فئة موجودة." : "Un détail dans une catégorie existante."}>
            <FranchiseSubcategoryCreateForm {...scope} categories={categories} />
          </WorkspaceDisclosure>
        </>
      ) : null}
      {view === "version" ? (
        <>
          <WorkspaceFigures
            title={ar ? "الإصدار الحالي" : "Version en cours"}
            items={[
              { id: "version", label: ar ? "الإصدار" : "Version", value: <bdi>{mandate.libraryRowVersion || 1}</bdi>, note: mandate.libraryName, tone: "violet", Icon: Lock },
              { id: "published", label: ar ? "عناصر منشورة" : "Éléments publiés", value: <bdi>{counts.published}</bdi>, tone: "mint", Icon: CheckCircle2, href: `/${locale}/franchise/validations/publications${query}` },
              { id: "drafts", label: ar ? "مسودات" : "Brouillons", value: <bdi>{counts.drafts + counts.returns}</bdi>, tone: "peach", Icon: FileText, href: `/${locale}/franchise/validations${query}` },
              { id: "review", label: ar ? "لدى ماتريسيا" : "Chez Matricia", value: <bdi>{counts.inReview}</bdi>, tone: "coral", Icon: Send, href: `/${locale}/franchise/validations/en-cours${query}` },
            ]}
          />
          <section className="client-card" aria-labelledby="structure-version">
            <WorkspaceHeading id="structure-version" Icon={Lock} tone="mint" title={ar ? "نشر إصدار جديد" : "Publier une nouvelle version"} detail={c.publishedImmutable}>
              <StatusChip status={mandate.libraryStatus} locale={locale} />
            </WorkspaceHeading>
            <ol className="ws-steps">
              <li>
                <span>{ar ? "أنهوا مسوداتكم." : "Terminez vos brouillons."}</span>
              </li>
              <li>
                <span>{ar ? "أرسلوا كل عنصر إلى Matricia للمصادقة." : "Envoyez chaque élément à Matricia pour validation."}</span>
              </li>
              <li>
                <span>{ar ? "أكدوا النشر أدناه: يرى العملاء الإصدار الجديد." : "Confirmez la publication ci-dessous : les clients voient alors la nouvelle version."}</span>
              </li>
            </ol>
            <FranchisePublishReleaseForm locale={locale} workspace={workspace} commandIdentity={commandIdentity} organizationId={organizationId} />
            <div className="ws-actions">
              <Link href={`/${locale}/franchise/validations${query}`} className="client-cta">
                {ar ? "إنهاء المسودات" : "Terminer mes brouillons"}
              </Link>
            </div>
          </section>
        </>
      ) : null}
      {view === "historique" ? (
        <section className="client-card" aria-labelledby="structure-history">
          <WorkspaceHeading id="structure-history" Icon={BookOpen} title={ar ? "سجل النشر" : "Publications"} detail={ar ? "كل إصدار نُشر لمكتبتكم، من الأحدث إلى الأقدم." : "Chaque version publiée de votre bibliothèque, de la plus récente à la plus ancienne."} />
          {releases.length === 0 ? (
            <p className="client-access-note">{c.noActivity}</p>
          ) : (
            <ol className="ws-timeline">
              {releases.map((item, index) => (
                <li key={item.id} data-state={index === 0 ? "current" : "done"}>
                  <span>
                    <strong>{releaseTitle(releases.length - index, locale)}</strong>
                    <small>{networkStateLabel(item.status, locale)}</small>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}
    </main>
  );
}

export function FranchiseQuestionsBoard({
  locale,
  questions,
  questionnaires = [],
  query = "",
  search = "",
  total = questions.length,
}: {
  locale: Locale;
  query?: string;
  search?: string;
  total?: number;
  questions: FranchiseLibraryWorkspace["questions"];
  questionnaires?: FranchiseLibraryWorkspace["questionnaires"];
}) {
  const c = libraryCopy(locale);
  const ar = locale === "ar";
  const path = `/${locale}/franchise/questions`;
  const scope = [...new URLSearchParams(query.replace(/^\?/, ""))].filter(([name]) => name !== "q" && name !== "page");
  return (
    <section className="client-card" aria-labelledby="question-bank">
      <WorkspaceHeading
        id="question-bank"
        Icon={ClipboardList}
        title={c.questionBank}
        detail={ar ? `عدد الأسئلة: ${total}. افتحوا السؤال لتغيير صياغته أو خياراته.` : `${total} question${total > 1 ? "s" : ""}. Ouvrez-en une pour changer son texte ou ses choix.`}
      >
        <Link href={`/${locale}/franchise/questionnaires${query}#question`} className="client-cta">
          {c.addQuestion}
        </Link>
      </WorkspaceHeading>
      <form className="ws-search" method="get" action={path} role="search">
        {scope.map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <input
          type="search"
          name="q"
          defaultValue={search}
          maxLength={120}
          placeholder={ar ? "كلمة من السؤال" : "Un mot de la question"}
          aria-label={ar ? "بحث في الأسئلة" : "Chercher une question"}
        />
        <button type="submit" className="client-ghost-link">
          {ar ? "بحث" : "Rechercher"}
        </button>
      </form>
      {questions.length === 0 ? (
        <p className="client-access-note">{search ? (ar ? "لا توجد نتيجة لهذا البحث." : "Aucun résultat pour cette recherche.") : c.emptyQuestions}</p>
      ) : (
        <PagedList
          locale={locale}
          pageSize={25}
          label={c.questionBank}
          className="client-feed"
          items={questions.map((item) => {
            const questionnaire = questionnaires.find((row) => row.id === item.questionnaireId)?.title;
            return (
              <li key={item.id}>
                <span>
                  <strong>
                    <Link href={`${path}/${item.id}${query}`}>{item.label}</Link>
                  </strong>
                  <small>{[franchiseAnswerTypeLabel(item.answerType, locale), questionnaire].filter(Boolean).join(" · ")}</small>
                </span>
                <StatusChip status={item.status} locale={locale} />
              </li>
            );
          })}
        />
      )}
    </section>
  );
}

function queueBucket(status: string): "todo" | "waiting" | "corrections" | "done" {
  if (status === "DRAFT") return "todo";
  if (["IN_REVIEW", "FRANCHISE_REVIEW", "CENTRAL_REVIEW", "LOCAL_TEST"].includes(status)) return "waiting";
  if (status === "REJECTED" || status === "CHANGES_REQUESTED") return "corrections";
  return "done";
}

export function FranchiseWorkQueueBoard({
  locale,
  query,
  workspace,
  bucket = "todo",
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  bucket?: "todo" | "waiting" | "corrections" | "done";
}) {
  const c = libraryCopy(locale);
  const all = [...workspace.questionnaires, ...workspace.services, ...workspace.rules].filter((item) => item.status !== "ARCHIVED" && item.status !== "RETIRED");
  const counts = {
    todo: all.filter((item) => queueBucket(item.status) === "todo").length,
    waiting: all.filter((item) => queueBucket(item.status) === "waiting").length,
    corrections: all.filter((item) => queueBucket(item.status) === "corrections").length,
    done: all.filter((item) => queueBucket(item.status) === "done").length,
  };
  const rows = all.filter((item) => queueBucket(item.status) === bucket);
  const activity = all.slice(0, 5);
  const tabs = [
    { id: "todo" as const, label: c.queueTodo, value: counts.todo, tone: "violet" as const },
    { id: "waiting" as const, label: c.queueWaiting, value: counts.waiting, tone: "peach" as const },
    { id: "corrections" as const, label: c.queueCorrections, value: counts.corrections, tone: "peach" as const },
    { id: "done" as const, label: c.queueDone, value: counts.done, tone: "mint" as const },
  ];
  function bucketHref(id: typeof bucket) {
    const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
    if (id === "todo") params.delete("bucket");
    else params.set("bucket", id);
    const next = params.toString();
    return `/${locale}/franchise/actions${next ? `?${next}` : ""}`;
  }
  return (
    <main className="client-page">
      <section className="franchise-treat">
        {tabs.map((tab) => (
          <Link key={tab.id} href={bucketHref(tab.id)} className="franchise-kpi-tile" data-tone={tab.tone} data-active={bucket === tab.id ? "true" : undefined}>
            <span className="franchise-kpi-icon" data-tone={tab.tone}>
              <FileText className="size-4" aria-hidden />
            </span>
            <span>
              <strong>{tab.label}</strong>
              <small dir="ltr">{tab.value}</small>
            </span>
          </Link>
        ))}
      </section>
      <section className="franchise-home-grid">
        <article className="client-card">
          <header className="client-priority-head">
            <h2>
              {c.queueItems} <small dir="ltr">({rows.length})</small>
            </h2>
            <span className="franchise-sort-chip">
              {c.queueSort} · {c.queueSortDue}
            </span>
          </header>
          {rows.length === 0 ? (
            <p>{c.emptyQueue}</p>
          ) : (
            <div tabIndex={0} className="client-table-wrap client-compare">
              <table className="client-space-table">
                <thead>
                  <tr>
                    <th>{c.kind}</th>
                    <th>{c.element}</th>
                    <th>{c.version}</th>
                    <th>{c.languages}</th>
                    <th>{c.state}</th>
                    <th>{c.queueDue}</th>
                    <th>{c.next}</th>
                    <th>
                      <span className="sr-only">{c.rowActions}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <KindChip kind={item.kind} locale={locale} />
                      </td>
                      <td>
                        <span className="franchise-row-title">
                          <span className="franchise-kpi-icon" data-tone="violet">
                            <KindIcon kind={item.kind} />
                          </span>
                          <span>
                            <strong>{item.title}</strong>
                            <small>{item.subcategory ?? item.category ?? workspace.mandate.libraryName}</small>
                          </span>
                        </span>
                      </td>
                      <td>{item.versionLabel ?? "—"}</td>
                      <td>
                        <LanguageMarks item={item} />
                      </td>
                      <td>
                        <em className="client-status-chip" data-tone={catalogStatusTone(item.status)}>
                          {workflowChipLabel(item.status, locale)}
                        </em>
                      </td>
                      <td>
                        <span className="franchise-due">—</span>
                      </td>
                      <td>
                        <span className="franchise-next-cell">
                          <small>{nextAction(item.status, locale)}</small>
                          <Link href={item.href} className="franchise-tool">
                            {c.openItem}
                          </Link>
                        </span>
                      </td>
                      <td>
                        <FranchiseRowMenu href={item.href} label={item.title} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="franchise-queue-foot">
            <p className="franchise-mandate-banner" role="note">
              <strong>{c.queueReminder}</strong>
              <small>
                {c.queueReminderBody} {workspace.mandate.libraryName}
              </small>
            </p>
            <p className="franchise-ask-panel">
              <MessageSquare className="size-4" aria-hidden />
              <span>
                <strong>{c.queueAsk}</strong>
                <small>{c.queueAskBody}</small>
              </span>
            </p>
          </div>
        </article>
        <aside className="franchise-home-rail">
          <article className="client-card" id="activite">
            <WorkspaceHeading id="library-section-3" Icon={History} tone="peach" title={c.activity}><Link href={`/${locale}/franchise/validations/historique${query}`} className="client-soft-link">
                {c.seeAll}
              </Link>
            </WorkspaceHeading>
            {activity.length === 0 ? (
              <p>{c.noActivity}</p>
            ) : (
              <ol className="franchise-activity">
                {activity.map((item) => (
                  <li key={item.id}>
                    <span className="franchise-dot" data-tone={catalogStatusTone(item.status)} />
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {catalogStatusLabel(item.status, locale)} · {workspace.mandate.libraryName}
                      </small>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </article>
          <article className="client-card">
            <WorkspaceHeading id="library-section-4" Icon={SlidersHorizontal} title={c.queueFilterTitle} />
            <form className="franchise-filters" action={`/${locale}/franchise/actions`} method="get">
              <label>
                <span className="sr-only">{c.kind}</span>
                <select name="type" defaultValue="all">
                  <option value="all">{c.queueAllTypes}</option>
                </select>
              </label>
              <label>
                <span className="sr-only">{c.state}</span>
                <select name="state" defaultValue="all">
                  <option value="all">{c.queueAllStates}</option>
                </select>
              </label>
              <label>
                <span className="sr-only">{c.languages}</span>
                <select name="lang" defaultValue="all">
                  <option value="all">{c.queueAllLanguages}</option>
                </select>
              </label>
              <Link href={`/${locale}/franchise/actions${query}`} className="client-soft-link">
                {c.resetFilters}
              </Link>
            </form>
          </article>
        </aside>
      </section>
    </main>
  );
}

export function FranchiseLibraryOverviewBoard({ locale, query, workspace }: { locale: Locale; query: string; workspace: FranchiseLibraryWorkspace }) {
  const c = libraryCopy(locale);
  const ar = locale === "ar";
  const published = workspace.counts.published;
  const groups = workspace.serverPage?.groups;
  const services = groups?.SERVICE.total ?? workspace.services.length;
  const questionnaires = groups?.QUESTIONNAIRE.total ?? workspace.questionnaires.length;
  const rules = groups?.RULE.total ?? workspace.rules.length;
  const toFinish = workspace.counts.returns + workspace.counts.drafts;
  const translation = libraryTranslationCoverage(workspace);
  const base = `/${locale}/franchise`;
  return (
    <main className="client-page">
      <WorkspaceFigures
        title={ar ? "مكتبتكم" : "Votre bibliothèque"}
        items={[
          { id: "services", label: c.servicesTitle, value: <bdi>{services}</bdi>, tone: "violet", Icon: Layers, href: `${base}/services${query}` },
          { id: "questionnaires", label: ar ? "استبيانات" : "Questionnaires", value: <bdi>{questionnaires}</bdi>, tone: "peach", Icon: ClipboardList, href: `${base}/questionnaires${query}` },
          { id: "rules", label: ar ? "قواعد" : "Règles", value: <bdi>{rules}</bdi>, tone: "mint", Icon: Scale, href: `${base}/regles${query}` },
          {
            id: "todo",
            label: ar ? "للإنهاء" : "À terminer",
            value: <bdi>{toFinish}</bdi>,
            note: ar ? "مسودات وتصحيحات" : "Brouillons et corrections",
            tone: toFinish ? "coral" : "mint",
            Icon: FileText,
            href: `${base}/validations${query}`,
          },
        ]}
      />
      <div className="ws-split" data-side="end">
        <section className="client-card" aria-labelledby="library-tree">
          <WorkspaceHeading id="library-tree" Icon={BookOpen} title={workspace.mandate.libraryName} detail={ar ? "فئات خدماتكم." : "Les catégories de vos services."}>
            <Link href={`${base}/bibliotheque/categories${query}`} className="client-ghost-link">
              {ar ? "إدارة الفئات" : "Gérer les catégories"}
            </Link>
          </WorkspaceHeading>
          {workspace.categories.length === 0 ? (
            <p className="client-access-note">{c.emptyCategories}</p>
          ) : (
            <ul className="client-feed">
              {workspace.categories.map((category) => (
                <li key={category.id}>
                  <span>
                    <strong>
                      <Link href={`${base}/services${query ? `${query}&` : "?"}category=${category.id}`}>{category.title}</Link>
                    </strong>
                    {category.children.length > 0 ? <small>{category.children.map((child) => child.title).join(" · ")}</small> : null}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="client-stack">
          <section className="client-card" aria-labelledby="library-version">
            <WorkspaceHeading
              id="library-version"
              Icon={Lock}
              tone="mint"
              title={published === 0 ? c.libraryNoPublishedVersion : c.libraryPublishedVersion}
              detail={published === 0 ? c.libraryNoPublishedVersionHint : c.publishedImmutable}
            />
            {/* A version only exists once something is published: no « version 1 » holding 0 elements. */}
            {published > 0 ? (
              <dl className="ws-lines">
                <div>
                  <dt>{ar ? "الإصدار" : "Version"}</dt>
                  <dd dir="ltr">{workspace.mandate.libraryRowVersion || 1}</dd>
                </div>
                <div>
                  <dt>{ar ? "عناصر منشورة" : "Éléments publiés"}</dt>
                  <dd dir="ltr">{published}</dd>
                </div>
              </dl>
            ) : null}
            <div className="ws-actions">
              <Link href={`${base}/bibliotheque/version${query}`} className="client-cta">
                {c.libraryPrepareVersion}
              </Link>
              <Link href={`${base}/bibliotheque/historique${query}`} className="client-ghost-link">
                {ar ? "السجل" : "Historique"}
              </Link>
            </div>
          </section>
          <section className="client-card" aria-labelledby="library-translation">
            <WorkspaceHeading
              id="library-translation"
              Icon={Globe}
              tone="peach"
              title={ar ? "الفرنسية والعربية" : "Français et arabe"}
              detail={ar ? "نصوص مكتوبة بكل لغة." : "Textes écrits dans chaque langue."}
            />
            {translation.total === 0 ? (
              <p className="client-access-note">{c.libraryCoverageEmpty}</p>
            ) : (
              <>
                <ul className="ws-bars">
                  {(
                    [
                      [ar ? "الفرنسية" : "Français", translation.french],
                      [ar ? "العربية" : "Arabe", translation.arabic],
                    ] as const
                  ).map(([name, done]) => (
                    <li key={name}>
                      <span>{name}</span>
                      <strong>
                        <bdi dir="ltr">
                          {done}/{translation.total}
                        </bdi>
                      </strong>
                      <i style={{ inlineSize: `${coveragePercent(done, translation.total)}%` }} />
                    </li>
                  ))}
                </ul>
                {translation.complete ? (
                  <p className="client-access-note">{c.libraryCoverageOk}</p>
                ) : (
                  <details className="ws-more">
                    <summary>
                      {plural(
                        translation.arabicGapCount,
                        locale,
                        { one: "{n} texte à traduire en arabe", other: "{n} textes à traduire en arabe" },
                        { one: "نص واحد يحتاج ترجمة عربية", two: "نصان يحتاجان ترجمة عربية", few: "{n} نصوص تحتاج ترجمة عربية", other: "{n} نصاً يحتاج ترجمة عربية" },
                      )}
                    </summary>
                    <ul className="client-feed">
                      {translation.arabicGaps.map((gap) => (
                        <li key={gap.id}>
                          {gap.href ? (
                            <Link href={gap.href}>
                              <bdi>{gap.title}</bdi>
                            </Link>
                          ) : (
                            <bdi>{gap.title}</bdi>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
