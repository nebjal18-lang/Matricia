import { CatalogServerPagination } from "./server-pagination";
import Link from "@/modules/shared/ui/intent-link";
import { franchiseAnswerTypeLabel } from "@/modules/franchise/data/labels/codes";
import { Beaker,ClipboardList,GitBranch,Layers,PencilLine,Plus,RotateCcw,Send,type LucideIcon } from "lucide-react";
import { PagedList } from "@/modules/shared/ui/paged-rows";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { getFranchiseBuilderMessages } from "@/modules/franchise/data/library/builder-messages";
import { QuestionBuilder } from "@/modules/shared/catalogue-builders/question-builder";
import { QuestionnaireBuilder } from "@/modules/shared/catalogue-builders/questionnaire-builder";
import { RuleBuilder } from "@/modules/shared/catalogue-builders/rule-builder";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import type { FranchiseCatalogRow,FranchiseLibraryWorkspace } from "@/modules/franchise/data/library/workspace-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { StatusChip,nextAction } from "./library-boards";
import { FranchiseServiceDraftForm,FranchiseServiceCommandForms } from "./service-builder";
import { FranchiseQuestionnaireSandbox } from "./sandbox-form";
import { FranchiseArchiveServiceForm,FranchiseCatalogSubmitForm,FranchiseCloneQuestionnaireForm,FranchiseDuplicateServiceForm,FranchisePublishReleaseForm } from "./catalog-commands";
import { Suspense } from "react";
import { ServicesCatalogPanel } from "./services-catalog-panel";

/** Where the library stands, on every library page: the same four figures, each opening its queue. */
function LibraryFigures({ locale, query, workspace, total, label, Icon }: { locale: Locale; query: string; workspace: FranchiseLibraryWorkspace; total: number; label: string; Icon: LucideIcon }) {
  const ar = locale === "ar";
  const queue = `/${locale}/franchise/validations`;
  const { drafts, inReview, returns } = workspace.counts;
  return (
    <WorkspaceFigures
      title={label}
      items={[
        { id: "total", label, value: <bdi>{total}</bdi>, tone: "violet", Icon },
        { id: "returns", label: ar ? "للتصحيح" : "À corriger", value: <bdi>{returns}</bdi>, note: ar ? "كل المكتبة" : "Toute la bibliothèque", tone: returns ? "coral" : "mint", Icon: RotateCcw, href: `${queue}${query}` },
        { id: "drafts", label: ar ? "مسودات" : "Brouillons", value: <bdi>{drafts}</bdi>, note: ar ? "كل المكتبة" : "Toute la bibliothèque", tone: "peach", Icon: PencilLine, href: `${queue}${query}` },
        { id: "review", label: ar ? "لدى ماتريسيا" : "Chez Matricia", value: <bdi>{inReview}</bdi>, note: ar ? "في انتظار القرار" : "En attente de décision", tone: "mint", Icon: Send, href: `${queue}${query}` },
      ]}
    />
  );
}

function completeness(item: FranchiseCatalogRow) {
  return Math.round(([item.nameFr, item.nameAr, item.description].filter((value) => Boolean(value?.trim())).length / 3) * 100);
}

function answerTypeLabel(type: string | null, locale: Locale) {
  return franchiseAnswerTypeLabel(type, locale);
}

export function FranchiseServicesWorkbench({
  locale,
  query,
  workspace,
  selectedId,
  createMode,
  commandIdentity,
  organizationId,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  selectedId: string | null;
  createMode: boolean;
  commandIdentity: { idempotencyKey: string; correlationId: string };
  organizationId: string | null;
}) {
  const c = libraryCopy(locale);
  const selected = createMode ? null : (workspace.services.find((item) => item.id === selectedId) ?? null);
  return (
    <main className="client-page">
      <LibraryFigures locale={locale} query={query} workspace={workspace} total={workspace.serverPage?.groups.SERVICE.total ?? workspace.services.length} label={c.servicesTitle} Icon={Layers} />
      {createMode ? (
        <section className="client-card" aria-labelledby="new-service">
          <WorkspaceHeading id="new-service" Icon={Plus} tone="coral" title={c.newService} />
          <FranchiseServiceDraftForm locale={locale} workspace={workspace} commandIdentity={commandIdentity} organizationId={organizationId} />
        </section>
      ) : selected ? (
        <section className="client-card" aria-labelledby="selected-service">
          <ServiceProperties locale={locale} workspace={workspace} service={selected} commandIdentity={commandIdentity} organizationId={organizationId} />
        </section>
      ) : null}
      <Suspense fallback={<p role="status">{locale === "ar" ? "جارٍ تحميل الكتالوج…" : "Chargement du catalogue…"}</p>}>
        <ServicesCatalogPanel
          serverPage={workspace.serverPage}
          createHref={`/${locale}/franchise/services/nouveau${query}`}
          locale={locale}
          workspaceName={workspace.mandate.libraryName}
          categories={workspace.categories}
          services={workspace.services}
          selectedId={selected?.id ?? null}
          libraryId={workspace.mandate.libraryId}
          franchiseId={workspace.mandate.franchiseId}
          organizationId={organizationId}
          commandIdentity={commandIdentity}
        />
      </Suspense>
    </main>
  );
}

function ServiceProperties({
  locale,
  workspace,
  service,
  commandIdentity,
  organizationId,
}: {
  locale: Locale;
  workspace: FranchiseLibraryWorkspace;
  service: FranchiseCatalogRow;
  commandIdentity: { idempotencyKey: string; correlationId: string };
  organizationId: string | null;
}) {
  const c = libraryCopy(locale);
  const ar = locale === "ar";
  const score = completeness(service);
  const contentChecks = [service.nameFr, service.nameAr, service.description].map((value) => Boolean(value?.trim()));
  const reviewComment = service.reviewEvents?.[0]?.comment?.trim() || c.noMatriciaReturn;
  return (
    <>
      <WorkspaceHeading id="selected-service" Icon={Layers} title={service.title} detail={[service.category, service.subcategory].filter(Boolean).join(" · ") || workspace.mandate.libraryName}>
        <StatusChip status={service.status} locale={locale} />
      </WorkspaceHeading>
      {service.description ? <p>{service.description}</p> : null}
      <dl className="ws-lines">
        <div>
          <dt>{c.matriciaReturn}</dt>
          <dd dir="auto">{reviewComment}</dd>
        </div>
        <div>
          <dt>{ar ? "اكتمال الحقول الوصفية" : "Champs descriptifs renseignés"}</dt>
          <dd>
            <bdi dir="ltr">{score} %</bdi>
          </dd>
        </div>
      </dl>
      <ul className="franchise-draft-checklist">
        {c.draftChecklist.slice(0, 3).map((item, index) => (
          <li key={item} data-done={contentChecks[index] === true ? "true" : undefined}>
            {item}
          </li>
        ))}
      </ul>
      <div className="ws-actions">
        <Link href={service.href} className="client-cta">
          {ar ? "فتح صفحة الخدمة" : "Ouvrir la page du service"}
        </Link>
        <Link
          href={`/${locale}/franchise/documents?organizationId=${workspace.mandate.operatorOrganizationId ?? organizationId ?? ""}&franchiseId=${workspace.mandate.franchiseId}`}
          className="client-ghost-link"
        >
          {ar ? "فتح خزنة الوثائق" : "Ouvrir le coffre documentaire"}
        </Link>
      </div>
      {service.command ? (
        <>
          <details className="ws-more">
            <summary>{ar ? "تعديل الخدمة" : "Modifier le service"}</summary>
            <FranchiseServiceCommandForms locale={locale} workspace={workspace} service={service} commandIdentity={commandIdentity} organizationId={organizationId} />
          </details>
          <details className="ws-more">
            <summary>{ar ? "نسخ أو أرشفة" : "Dupliquer ou archiver"}</summary>
            <FranchiseDuplicateServiceForm locale={locale} workspace={workspace} service={service} commandIdentity={commandIdentity} organizationId={organizationId} />
            <FranchiseArchiveServiceForm locale={locale} workspace={workspace} service={service} commandIdentity={commandIdentity} organizationId={organizationId} />
          </details>
        </>
      ) : null}
      {service.status === "APPROVED" ? <FranchisePublishReleaseForm locale={locale} workspace={workspace} commandIdentity={commandIdentity} organizationId={organizationId} /> : null}
    </>
  );
}

export function FranchiseQuestionnairesWorkbench({
  locale,
  query,
  workspace,
  selectedId,
  createMode,
  commandIdentity,
  search = "",
  organizationId = null,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  selectedId: string | null;
  createMode: boolean;
  commandIdentity: { idempotencyKey: string; correlationId: string };
  search?: string;
  organizationId?: string | null;
}) {
  const c = libraryCopy(locale);
  const ar = locale === "ar";
  const listed = workspace.questionnaires;
  const selected = createMode ? null : (listed.find((item) => item.id === selectedId) ?? null);
  const questions = selected ? workspace.questions.filter((item) => item.questionnaireId === selected.id) : [];
  const firstService = workspace.services[0] ?? null;
  const messages = getFranchiseBuilderMessages(locale);
  const base = `/${locale}/franchise/questionnaires`;
  return (
    <main className="client-page">
      <LibraryFigures locale={locale} query={query} workspace={workspace} total={workspace.serverPage?.groups.QUESTIONNAIRE.total ?? listed.length} label={c.questionnairesTitle} Icon={ClipboardList} />
      {selected ? (
        <section className="client-card" aria-labelledby="selected-questionnaire">
          <WorkspaceHeading id="selected-questionnaire" Icon={ClipboardList} title={selected.title} detail={ar ? `${questions.length} أسئلة` : `${questions.length} question${questions.length > 1 ? "s" : ""}`}>
            <StatusChip status={selected.status} locale={locale} />
          </WorkspaceHeading>
          {questions.length === 0 ? (
            <p className="client-access-note">{c.emptyQuestions}</p>
          ) : (
            <ol className="ws-steps">
              {questions.map((item) => (
                <li key={item.id}>
                  <strong>{item.label}</strong> <small>{answerTypeLabel(item.answerType, locale)}</small>
                </li>
              ))}
            </ol>
          )}
          <FranchiseCatalogSubmitForm locale={locale} workspace={workspace} item={selected} commandIdentity={commandIdentity} organizationId={organizationId} />
          <details className="ws-more">
            <summary>{ar ? "نسخ الاستبيان" : "Dupliquer ce questionnaire"}</summary>
            <FranchiseCloneQuestionnaireForm locale={locale} workspace={workspace} item={selected} commandIdentity={commandIdentity} organizationId={organizationId} />
          </details>
        </section>
      ) : null}
      <section className="client-card" aria-labelledby="library-questionnaires">
        <WorkspaceHeading id="library-questionnaires" Icon={ClipboardList} title={c.questionnairesTitle} detail={ar ? "افتحوا الاستبيان لترتيب أسئلته، أو جرّبوه كما يراه العميل." : "Ouvrez un questionnaire pour ordonner ses questions, ou testez-le comme un client."}>
          <Link href={`/${locale}/franchise/questions${query}`} className="client-ghost-link">
            {ar ? "بنك الأسئلة" : "Banque de questions"}
          </Link>
          <Link href={`${base}/nouveau${query}`} className="client-cta">
            {c.createQuestionnaire}
          </Link>
        </WorkspaceHeading>
        <LibrarySearch locale={locale} query={query} action={base} search={search} placeholder={c.searchQuestionnaire} franchiseId={workspace.mandate.franchiseId} />
        {listed.length === 0 ? (
          <p className="client-access-note">{search ? (ar ? "لا توجد نتيجة لهذا البحث." : "Aucun résultat pour cette recherche.") : c.emptyQuestionnaires}</p>
        ) : (
          <PagedList
            locale={locale}
              pageSize={25}
            label={c.questionnairesTitle}
            className="client-feed"
            items={listed.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>
                    <Link href={item.href}>{item.title}</Link>
                  </strong>
                </span>
                <span className="ws-actions">
                  <StatusChip status={item.status} locale={locale} />
                  <Link href={`${base}/${item.id}/simulation${query}`} className="client-text-link" aria-label={`${ar ? "تجربة" : "Tester"} — ${item.title}`}>
                    {ar ? "تجربة" : "Tester"}
                  </Link>
                  <Link href={item.href} className="client-ghost-link" aria-label={`${ar ? "فتح" : "Ouvrir"} — ${item.title}`}>
                    {ar ? "فتح" : "Ouvrir"}
                  </Link>
                </span>
              </li>
            ))}
          />
        )}
        <CatalogServerPagination page={workspace.serverPage} locale={locale} query={query} />
      </section>
      {createMode ? (
        <section className="client-card" id="nouveau" aria-labelledby="new-questionnaire">
          <WorkspaceHeading id="new-questionnaire" Icon={Plus} tone="coral" title={c.createQuestionnaire} />
          <QuestionnaireBuilder
            locale={locale}
            library={{ id: workspace.mandate.libraryId, code: workspace.mandate.libraryName, currentReleaseId: workspace.mandate.currentReleaseId }}
            messages={messages}
            commandIdentity={commandIdentity}
          />
        </section>
      ) : null}
      {firstService ? (
        <WorkspaceDisclosure id="question" Icon={Plus} tone="coral" title={c.addQuestion} detail={ar ? "تُحفظ في بنك الأسئلة ثم تضاف إلى الاستبيان." : "Elle est gardée dans la banque de questions, puis ajoutée à un questionnaire."}>
          <QuestionBuilder
            locale={locale}
            library={{ id: workspace.mandate.libraryId, code: workspace.mandate.libraryName }}
            service={{ id: firstService.id, code: firstService.code }}
            messages={messages}
            commandIdentity={commandIdentity}
          />
        </WorkspaceDisclosure>
      ) : null}
      <WorkspaceDisclosure id="questionnaire-cycle" Icon={GitBranch} tone="mint" title={ar ? "كيف ينشر الاستبيان" : "Comment un questionnaire est publié"} detail={c.versionWarning}>
        <ol className="ws-steps">
          {c.questionnaireCycle.map(([title, text]) => (
            <li key={title}>
              <strong>{title}</strong> <span>{text}</span>
            </li>
          ))}
        </ol>
      </WorkspaceDisclosure>
    </main>
  );
}

/** Search of a library list; the chosen mandate stays selected. */
function LibrarySearch({ locale, query, action, search, placeholder, franchiseId }: { locale: Locale; query: string; action: string; search: string; placeholder: string; franchiseId: string }) {
  const organizationId = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query).get("organizationId");
  return (
    <form className="ws-search" method="get" action={action} role="search">
      {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
      <input type="hidden" name="franchiseId" value={franchiseId} />
      <input type="search" name="q" defaultValue={search} placeholder={placeholder} aria-label={placeholder} />
      <button type="submit" className="client-ghost-link">
        {locale === "ar" ? "بحث" : "Rechercher"}
      </button>
    </form>
  );
}

export function FranchiseRulesWorkbench({
  locale,
  query,
  workspace,
  selectedId,
  createMode,
  commandIdentity,
  search = "",
  organizationId = null,
}: {
  locale: Locale;
  query: string;
  workspace: FranchiseLibraryWorkspace;
  selectedId: string | null;
  createMode: boolean;
  commandIdentity: { idempotencyKey: string; correlationId: string };
  search?: string;
  organizationId?: string | null;
}) {
  const c = libraryCopy(locale);
  const ar = locale === "ar";
  const listed = workspace.rules;
  const selected = createMode ? null : (listed.find((item) => item.id === selectedId) ?? null);
  const messages = getFranchiseBuilderMessages(locale);
  const base = `/${locale}/franchise/regles`;
  return (
    <main className="client-page">
      <LibraryFigures locale={locale} query={query} workspace={workspace} total={workspace.serverPage?.groups.RULE.total ?? listed.length} label={c.libraryRules} Icon={GitBranch} />
      {selected ? (
        <section className="client-card" aria-labelledby="selected-rule">
          <WorkspaceHeading id="selected-rule" Icon={GitBranch} title={selected.title}>
            <StatusChip status={selected.status} locale={locale} />
          </WorkspaceHeading>
          <FranchiseCatalogSubmitForm locale={locale} workspace={workspace} item={selected} commandIdentity={commandIdentity} organizationId={organizationId} />
        </section>
      ) : null}
      <section className="client-card" aria-labelledby="library-rules">
        <WorkspaceHeading id="library-rules" Icon={GitBranch} title={c.libraryRules} detail={c.ruleGuidedLead}>
          <Link href={`${base}/nouvelle${query}`} className="client-cta">
            {c.newRule}
          </Link>
        </WorkspaceHeading>
        {listed.length > 5 || search ? <LibrarySearch locale={locale} query={query} action={base} search={search} placeholder={c.searchRule} franchiseId={workspace.mandate.franchiseId} /> : null}
        {listed.length === 0 ? (
          <p className="client-access-note">{search ? (ar ? "لا توجد نتيجة لهذا البحث." : "Aucun résultat pour cette recherche.") : c.emptyRules}</p>
        ) : (
          <PagedList
            locale={locale}
              pageSize={25}
            label={c.libraryRules}
            className="client-feed"
            items={listed.map((item) => (
              <li key={item.id}>
                <span>
                  <strong>
                    <Link href={item.href}>{item.title}</Link>
                  </strong>
                  <small>{nextAction(item.status, locale)}</small>
                </span>
                <span className="ws-actions">
                  <StatusChip status={item.status} locale={locale} />
                  <Link href={item.href} className="client-ghost-link" aria-label={`${ar ? "فتح" : "Ouvrir"} — ${item.title}`}>
                    {ar ? "فتح" : "Ouvrir"}
                  </Link>
                </span>
              </li>
            ))}
          />
        )}
        <CatalogServerPagination page={workspace.serverPage} locale={locale} query={query} />
        <p className="client-access-note">{c.goodPractices}</p>
      </section>
      {workspace.questionnaires.length > 0 && listed.length > 0 ? (
        <WorkspaceDisclosure id="simulation" Icon={Beaker} tone="peach" title={c.sandbox} detail={c.sandboxHelp}>
          <FranchiseQuestionnaireSandbox locale={locale} workspace={workspace} organizationId={organizationId} selectedQuestionnaireId={workspace.questionnaires[0]?.id ?? null} />
        </WorkspaceDisclosure>
      ) : null}
      <WorkspaceDisclosure id="rule-process" Icon={Send} tone="mint" title={c.validationProcess} detail={c.conflictsNote}>
        <ol className="ws-steps">
          {c.validationSteps.map(([title, text]) => (
            <li key={title}>
              <strong>{title}</strong> <span>{text}</span>
            </li>
          ))}
        </ol>
        <ul className="franchise-can">
          {c.validationGuarantees.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </WorkspaceDisclosure>
      <WorkspaceDisclosure id="nouveau" Icon={Plus} title={c.ruleExpertMode} detail={ar ? "لمن يعرف صيغة القواعد. المساعد المرشد أعلاه يكفي في أغلب الحالات." : "Pour qui connaît la syntaxe des règles. L’assistant guidé suffit dans la plupart des cas."}>
        <RuleBuilder locale={locale} library={{ id: workspace.mandate.libraryId, code: workspace.mandate.libraryName }} messages={messages} commandIdentity={commandIdentity} />
      </WorkspaceDisclosure>
    </main>
  );
}
