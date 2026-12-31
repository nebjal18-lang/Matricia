import { accord } from "@/modules/shared/lib/format/accord";
import { LinkPagedTable } from "@/modules/shared/ui/link-paged-table";
import { randomUUID } from "node:crypto";
import { loadDisputeDecisionContext } from "@/modules/shared/lib/dispute-economics/server";
import { AdminDecisionHistory } from "@/modules/admin/screens/history/panel";
import { adminFixturesHiddenLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { adminPillCode,filterAdminRows } from "@/modules/admin/data/spaces/filters";
import Link from "@/modules/shared/ui/intent-link";
import { AdminConversationMessages } from "@/modules/admin/screens/conversations/messages";
import { ArrowRight,Download,Eye,MoreHorizontal,ListChecks,Plus,Search,ShieldAlert,FileText,MessagesSquare,Route,Scale,History } from "lucide-react";
import type { ReactNode } from "react";
import type { AdminSpaceId } from "@/modules/admin/data/spaces/admin-nav";
import {
dataColumns,
detailNote,
spaceLayoutFamily,
spaceSectionCards,
} from "@/modules/admin/data/spaces/layout-blueprint";
import type { HubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import { spaceCreateHref,spaceHref,spaceSpec,statusTone,type SpaceSpec } from "@/modules/admin/data/spaces/screen-catalog";
import { spaceNextStep } from "@/modules/admin/data/spaces/space-journey";
import { administrationDecides,recordActions,recordRule } from "@/modules/admin/data/spaces/record-authority";
import type { SpaceRow } from "@/modules/admin/data/spaces/space-data";
import { columnLooksLikeStatus as statusColumnLooksLikeStatus } from "@/modules/admin/data/spaces/queue-status-column";
import { cellText,localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { WorkspaceHeading,WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import { HubKpiStrip } from "./hub-charts";
import { PipelineGlyph } from "./pipeline-step";
import {
CompanyDecisionForm,
DocumentDecisionForm,
DisputeDecisionForm,
GovernanceDecisionForm,
QualificationDecisionForm,
} from "./space-forms";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}

function Cta({ href, children, tone = "ghost", download = false }: { href: string; children: ReactNode; tone?: "ghost" | "primary" | "soft" | "white"; download?: boolean }) {
  const className = tone === "primary" ? "admin-primary-cta" : tone === "soft" ? "admin-soft-cta" : tone === "white" ? "admin-dir-action" : "client-ghost-link";
  if (download) return <a href={href} className={className} data-tone={tone === "white" ? "white" : undefined}>{children}</a>;
  return <Link href={href} className={className} data-tone={tone === "white" ? "white" : undefined}>{children}</Link>;
}

function columnLooksLikeProgress(column: string): boolean {
  const normalized = column.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  return /(progress|progression|score|resultat|نتيجة|تقدم)/u.test(normalized);
}

/** The bar only appears when the share is known: an empty bar would read as « nothing done ». */
function QueueProgress({ label, percent }: { label: string; percent: string | undefined }) {
  if (!percent) return <>{label}</>;
  return (
    <div className="admin-queue-progress" title={label}>
      <div className="admin-queue-progress__track" aria-hidden>
        <span style={{ width: `${Math.max(0, Math.min(100, Number.parseFloat(percent) || 0))}%` }} />
      </div>
      <span>{label}</span>
    </div>
  );
}

export function SpaceQueueBoard({
  locale,
  query,
  space,
  rows,
  treat,
  search,
  vue,
  includeFixtures = false,
  page = 1,
  metrics,
  children,
}: {
  locale: Locale;
  query: string;
  space: AdminSpaceId;
  rows: SpaceRow[];
  treat: SpaceRow[];
  search?: string;
  vue?: string;
  includeFixtures?: boolean;
  page?: number;
  metrics?: HubMetrics;
  children?: ReactNode;
}) {
  const spec = spaceSpec(space);
  const family = spaceLayoutFamily(space);
  const pills = spec.pills(locale);
  const pipeline = spec.pipeline(locale);
  const allColumns = dataColumns(spec.columns(locale));
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  const orgId = params.get("organizationId");
  const operationalRows = includeFixtures ? rows : rows.filter((row) => !row.fixture);
  const hiddenFixtures = rows.length - operationalRows.length;
  const statuses = [...new Set(operationalRows.map((row) => row.status).filter(Boolean))];
  // Annuaire franchises = actifs par défaut ; vue=all pour tout voir
  const effectiveVue = space === "franchises" && (vue === undefined || vue === "") ? "ACTIVE" : vue === "all" && space === "franchises" ? undefined : vue;
  const filteredRows = filterAdminRows(operationalRows, space, effectiveVue, search);
  // Requests and disputes: the ones waiting for an answer come before the closed ones.
  const answered = (row: SpaceRow) => /DECIDED|DECISION_ISSUED|RESOLVED|CLOSED|ARCHIVED|APPROVED|AUTHORIZED|REJECTED/u.test(row.status);
  const visibleRows = space === "gouvernance" || space === "litiges" ? [...filteredRows].sort((a, b) => Number(answered(a)) - Number(answered(b))) : filteredRows;
  const visibleTreat = filterAdminRows(
    (includeFixtures ? treat : treat.filter((row) => !row.fixture)),
    space,
    effectiveVue,
    search,
  );
  const fixturesHref = (() => {
    const next = new URLSearchParams(params);
    next.set("fixtures", "1");
    if (search) next.set("q", search);
    if (vue) next.set("vue", vue);
    const qs = next.toString();
    return `/${locale}/administration/${space}${qs ? `?${qs}` : ""}`;
  })();
  const pageHref = (next: number) => {
    const target = new URLSearchParams(params);
    if (search) target.set("q", search);
    if (vue) target.set("vue", vue);
    if (next > 1) target.set("page", String(next)); else target.delete("page");
    return `/${locale}/administration/${space}${target.size ? `?${target.toString()}` : ""}`;
  };
  const resetHref = (() => {
    const next = new URLSearchParams();
    if (orgId) next.set("organizationId", orgId);
    if (includeFixtures) next.set("fixtures", "1");
    const qs = next.toString();
    return `/${locale}/administration/${space}${qs ? `?${qs}` : ""}`;
  })();
  // One pill at most is lit: the one asked for, or the first « everything » pill. Preferences is another page.
  const currentPill = vue ? pills.findIndex((_, index) => adminPillCode(space, index) === vue) : pills.findIndex((_, index) => !adminPillCode(space, index) && !(space === "messagerie" && index === 6));
  const pillHref = (_pill: string, index: number) => {
    if(space==="messagerie"&&index===6)return spaceHref(locale,space,query,"preferences");
    const next = new URLSearchParams(params);
    void _pill;
    const code = adminPillCode(space, index);
    if (!code) next.delete("vue");
    else next.set("vue", code);
    if(search)next.set("q",search);
    if (includeFixtures) next.set("fixtures", "1");
    else next.delete("fixtures");
    const qs = next.toString();
    return `/${locale}/administration/${space}${qs ? `?${qs}` : ""}`;
  };
  const createHref = spaceCreateHref(locale, spec, query);
  const allDemoFilm = visibleRows.every((row) => row.demoFilm);
  // A column that says « — » on every line, or repeats the title on every line, only pushes the useful ones off the screen.
  const columns = allColumns
    .map((label, index) => ({ label, index }))
    .filter(({ index }) => index === 0 || visibleRows.some((row) => { const text = cellText(row.cells[index], locale); return text !== "—" && text !== row.title; }));
  return (
    <div className="client-page admin-space-queue" data-admin-layout="queue" data-admin-space={space} data-admin-family={family.list}>
      {metrics?.kpis.length ? (
        <HubKpiStrip kpis={metrics.kpis} label={t(locale, "Indicateurs de la page", "مؤشرات الصفحة")} />
      ) : null}
      <section className="admin-two">
        <article className="client-card admin-queue-panel">
          {pills.length ? (
            <nav className="admin-pills admin-queue-pills" aria-label={spec.title(locale)}>
              {pills.map((pill, index) => (
                <Link key={pill} href={pillHref(pill, index)} aria-current={index === currentPill ? "page" : undefined}>{pill}</Link>
              ))}
            </nav>
          ) : null}
          <form key={`queue:${space}:${vue ?? ""}:${search ?? ""}:${orgId ?? ""}:${includeFixtures ? "fx" : "op"}`} className="admin-filters" method="get" action={`/${locale}/administration/${space}`}>
            {orgId ? <input type="hidden" name="organizationId" value={orgId} /> : null}
            {includeFixtures ? <input type="hidden" name="fixtures" value="1" /> : null}
            {statuses.length > 0 ? (
              <label>{t(locale, "Statut", "الحالة")}
                <select name="vue" defaultValue={effectiveVue ?? (space === "franchises" ? "ACTIVE" : "")}>
                  <option value={space === "franchises" ? "all" : ""}>{t(locale, "Tous", "الكل")}</option>
                  {vue&&!statuses.includes(vue)?<option value={vue}>{pills.find((_,index)=>adminPillCode(space,index)===vue)??vue}</option>:null}
                  {statuses.map((status) => <option key={status} value={status}>{localizeStatus(status, locale)}</option>)}
                </select>
              </label>
            ) : vue ? <input type="hidden" name="vue" value={vue} /> : null}
            <label className="client-top-search admin-filter-search">
              <Search className="size-4" aria-hidden />
              <input name="q" defaultValue={search} placeholder={spec.search(locale)} aria-label={spec.search(locale)} />
            </label>
            <button type="submit" className="admin-soft-cta">{t(locale, "Filtrer", "تصفية")}</button>
            <Link href={resetHref} className="client-ghost-link">{t(locale, "Réinitialiser les filtres", "إعادة تعيين عوامل التصفية")}</Link>
          </form>
          {hiddenFixtures > 0 && !includeFixtures ? (
            <p role="status" className="client-access-note">
              {adminFixturesHiddenLabel(hiddenFixtures, locale)}{" "}
              <Link className="client-text-link" href={fixturesHref}>
                {t(locale, "Les afficher", "إظهارها")}
              </Link>
            </p>
          ) : null}
          {visibleRows.some((row) => row.demoFilm) ? (
            <p role="status" className="client-access-note" data-demo-film="true">
              <span className="client-status-chip" data-tone="sky">{t(locale, "Démonstration", "عرض توضيحي")}</span>
              {" "}
              {t(locale, "Ces lignes sont des exemples de démonstration.", "هذه الأسطر أمثلة للعرض فقط.")}
            </p>
          ) : null}
          {space === "messagerie" ? (
            <nav className="client-tabs" aria-label={t(locale, "Messagerie ou notifications", "مراسلة أو إشعارات")}>
              <Link href={pillHref("Conversations", 0)} aria-current={!vue || /OPEN|LOCKED/i.test(vue) ? "page" : undefined}>
                {t(locale, "Messagerie", "المراسلة")}
              </Link>
              <Link href={pillHref("Notifications", 3)} aria-current={/UNREAD|PENDING|QUEUED|SENT|DELIVERED|FAILED|DEAD/i.test(vue ?? "") ? "page" : undefined}>
                {t(locale, "Notifications", "الإشعارات")}
              </Link>
            </nav>
          ) : null}
          <p role="status">{t(locale,accord(`${visibleRows.length} résultat(s)`),`${visibleRows.length} نتيجة`)}</p>
          {visibleRows.length === 0 ? null : (
            <LinkPagedTable
              locale={locale}
              label={spec.title(locale)}
              className="client-space-table admin-queue-table"
              head={(
                <thead>
                  <tr>
                    {columns.map((column) => <th key={column.label}>{column.label}</th>)}
                    <th>{t(locale, "Actions", "إجراءات")}</th>
                  </tr>
                </thead>
              )}
              items={visibleRows}
              page={page}
              href={pageHref}
              row={(row) => (
                    <tr key={row.id}>
                      {columns.map(({ label: column, index }) => (
                        <td key={`${row.id}-${column}`}>
                          {index === 0 ? (
                            <div className="admin-queue-title-cell">
                              <Link href={row.href}><strong>{row.cells[1] === row.title && row.cells[0] ? row.cells[0] : row.title}</strong></Link>
                              {row.demoFilm && !allDemoFilm ? <span className="client-status-chip" data-tone="sky">{t(locale, "Démonstration", "عرض توضيحي")}</span> : null}
                            </div>
                          ) : columnLooksLikeStatus(column) ? (
                            <span className="client-status-chip" data-tone={statusTone(row.cells[index] ?? row.status)}>{localizeStatus(row.cells[index] ?? row.status, locale)}</span>
                          ) : columnLooksLikeProgress(column) ? (
                            <QueueProgress
                              label={row.cells[index] ?? "—"}
                              percent={row.extras?.scorePercent || row.extras?.progressPercent}
                            />
                          ) : cellText(row.cells[index], locale)}
                        </td>
                      ))}
                      <td>
                        <RowMenu locale={locale} query={query} space={space} row={row} />
                      </td>
                    </tr>
              )}
            />
          )}
          {visibleRows.length === 0 ? (
            <div className="admin-empty-card">
              <h3>{spec.empty(locale)}</h3>
              <p>{spec.lead(locale)}</p>
              {space === "messagerie" ? (
                <p className="client-access-note">
                  {t(locale, "Basculez vers Messagerie ou Notifications, ou réinitialisez les filtres.", "انتقلوا إلى المراسلة أو الإشعارات، أو أعيدوا تعيين عوامل التصفية.")}
                </p>
              ) : null}
              <div className="admin-empty-actions">
                <Link href={resetHref} className="client-ghost-link">{t(locale, "Réinitialiser les filtres", "إعادة تعيين عوامل التصفية")}</Link>
                {createHref && spec.createLabel ? <Cta href={createHref} tone="primary">{spec.createLabel(locale)}</Cta> : null}
              </div>
            </div>
          ) : null}
        </article>
        <aside className="client-stack">
          {visibleTreat.length === 0 ? null : <article className="client-card admin-treat-rail">
            <WorkspaceHeading id="treat-list" Icon={ShieldAlert} tone="coral" title={spec.treatTitle(locale)} />
              <ul className="admin-treat">
                {visibleTreat.slice(0, 6).map((row) => (
                  <li key={row.id}>
                    <span>
                      <strong>{row.title}</strong>
                      <small>{localizeStatus(row.status, locale)}</small>
                    </span>
                    <Link href={examineHref(locale, space, query, row)}>{t(locale, "Examiner", "معاينة")}</Link>
                  </li>
                ))}
              </ul>
            <Cta href={resetHref}>{t(locale, "Voir tout", "عرض الكل")}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Cta>
          </article>}
          {family.list === "parcours-cycle" && pipeline.length ? (
            <WorkspaceDisclosure Icon={Route} title={spec.cycleTitle(locale)}>
              <ol className="admin-cycle">
                {pipeline.map((step, index) => (
                  <li key={step.label}>
                    <PipelineGlyph index={index} tone={step.tone} />
                    <div><strong>{index + 1}. {step.label}</strong><small>{step.hint}</small></div>
                  </li>
                ))}
              </ol>
            </WorkspaceDisclosure>
          ) : null}
        </aside>
      </section>
      {family.list === "actor-pipeline" && pipeline.length ? (
        <WorkspaceDisclosure Icon={Route} title={spec.cycleTitle(locale)}>
          <ol className="admin-pipeline" data-count={String(pipeline.length)}>
            {pipeline.map((step, index) => (
              <li key={step.label}>
                <PipelineGlyph index={index} tone={step.tone} />
                <strong>{step.label}</strong>
                <small>{step.hint}</small>
              </li>
            ))}
          </ol>
        </WorkspaceDisclosure>
      ) : null}
      {children}
    </div>
  );
}

function columnLooksLikeStatus(column: string) {
  return statusColumnLooksLikeStatus(column);
}

function RowMenu({ locale, query, space, row }: { locale: Locale; query: string; space: AdminSpaceId; row: SpaceRow }) {
  const actions = recordActions(locale, space, query, row);
  return (
    <details className="admin-row-menu" suppressHydrationWarning>
      <summary aria-label={t(locale, "Actions", "إجراءات")} suppressHydrationWarning><MoreHorizontal className="size-4" aria-hidden /></summary>
      <div>
        <Link href={row.href}><Eye className="size-3.5" aria-hidden />{t(locale, "Voir le dossier", "عرض الملف")}</Link>
        {row.demoFilm ? null : actions.map((action) => <Link key={action.id} href={action.href}><ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />{action.label}</Link>)}
        {row.chain?.length ? (
          <nav className="admin-row-chain" aria-label={t(locale, "Étapes liées au dossier", "الخطوات المرتبطة بالملف")}>
            <small>{t(locale, "Étapes liées", "الخطوات المرتبطة")}</small>
            {row.chain.map((link) => <Link key={link.key} href={link.href}>{link.label}</Link>)}
          </nav>
        ) : null}
      </div>
    </details>
  );
}

/** Where « Examiner » leads: the decision page when the administration decides, the record otherwise. */
function examineHref(locale: Locale, space: AdminSpaceId, query: string, row: SpaceRow) {
  return administrationDecides(space) ? (recordActions(locale, space, query, row)[0]?.href ?? row.href) : row.href;
}

export function SpaceHeaderActions({
  locale,
  query,
  spec,
  mode = "queue",
}: {
  locale: Locale;
  query: string;
  spec: SpaceSpec;
  /** Sur une fiche, pas d’actions de liste (inviter / exporter). */
  mode?: "queue" | "detail";
}) {
  const createHref = spaceCreateHref(locale, spec, query);
  const listActions = mode === "queue";
  return (
    <>
      {spec.id === "territoires" ? <Cta href={spaceHref(locale, "gouvernance", query)} tone="soft">{t(locale, "Validations", "المصادقات")}</Cta> : null}
      {spec.id === "franchises" ? (
        <>
          <Cta href={`/${locale}/administration/candidatures-franchise${query}`} tone="soft">{t(locale, "Candidatures", "الترشيحات")}</Cta>
          <Cta href={spaceHref(locale, "gouvernance", query)} tone="soft">{t(locale, "Gouvernance", "الحوكمة")}</Cta>
        </>
      ) : null}
      {spec.id === "contrats" ? <Cta href={`/${locale}/administration/signatures${query}`} tone="soft">{t(locale, "Signatures", "التوقيعات")}</Cta> : null}
      {spec.id === "messagerie" ? <Cta href={spaceHref(locale, "messagerie", query, "preferences")} tone="soft">{t(locale, "Préférences", "التفضيلات")}</Cta> : null}
      {listActions && createHref && spec.createLabel ? (
        spec.id === "providers"
          ? <Cta href={createHref} tone="primary"><Plus className="size-4" aria-hidden />{spec.createLabel(locale)}</Cta>
          : <Cta href={createHref} tone="soft"><ListChecks className="size-4" aria-hidden />{spec.createLabel(locale)}</Cta>
      ) : null}
      {listActions && spec.exportable ? (
        <Cta href={`/${locale}/administration/export/${spec.id}${query}`} tone="white" download><Download className="size-4" aria-hidden />{t(locale, "Exporter les résultats filtrés", "تصدير النتائج المصفاة")}</Cta>
      ) : null}
      {listActions && spec.id === "devis" ? <Cta href={spaceHref(locale, spec.id, query, "comparer")} tone="soft">{t(locale, "Comparer", "مقارنة")}</Cta> : null}
    </>
  );
}

/** Every column of the list, with its name: the record says at least as much as the line that led to it. */
function rowFacts(locale: Locale, space: AdminSpaceId, row: SpaceRow): Array<{ label: string; value: string }> {
  return dataColumns(spaceSpec(space).columns(locale))
    .map((label, index) => ({ label, value: columnLooksLikeStatus(label) ? localizeStatus(row.cells[index] ?? row.status, locale) : cellText(row.cells[index], locale) }))
    .filter((fact, index, all) => fact.value !== "—" && fact.value !== "" && all.findIndex((other) => other.value === fact.value && other.label === fact.label) === index);
}

function Facts({ items }: { items: ReadonlyArray<{ label: string; value: string }> }) {
  return <dl className="admin-facts">{items.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>;
}

/** What can be done with the record, in one place: who decides, the real actions, then the linked steps. */
function RecordActions({ locale, query, space, row, complianceCaseId }: { locale: Locale; query: string; space: AdminSpaceId; row: SpaceRow; complianceCaseId?: string | null }) {
  const rule = recordRule(locale, space);
  const actions = row.demoFilm ? [] : recordActions(locale, space, query, row, complianceCaseId);
  const next = space === "providers" ? null : spaceNextStep(locale, space, query);
  return (
    <section className="client-card client-stack" aria-labelledby="record-actions">
      <WorkspaceHeading id="record-actions" Icon={ListChecks} tone="coral" title={rule?.title ?? t(locale, "Que voulez-vous faire ?", "ماذا تريدون أن تفعلوا؟")} detail={rule?.detail} />
      {actions.length || next ? (
        <div className="client-actions">
          {actions.map((action) => <Cta key={action.id} href={action.href} tone={action.primary ? "primary" : "soft"}>{action.label}</Cta>)}
          {next ? <Cta href={next.href} tone="soft">{next.label}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Cta> : null}
        </div>
      ) : null}
      {row.chain?.length ? (
        <nav className="client-actions" aria-label={t(locale, "Étapes liées au dossier", "الخطوات المرتبطة بالملف")}>
          <span>{t(locale, "Voir aussi :", "انظروا أيضاً:")}</span>
          {row.chain.map((link) => <Link key={link.key} className="client-text-link" href={link.href}>{link.label}</Link>)}
        </nav>
      ) : null}
    </section>
  );
}

export function SpaceDetailBoard({ locale, query, space, row, complianceCaseId, children }: { locale: Locale; query: string; space: AdminSpaceId; row: SpaceRow; complianceCaseId?: string | null; children?: ReactNode }) {
  const family = spaceLayoutFamily(space);
  const actor = space === "providers" || space === "franchises";
  const sections = actor ? spaceSectionCards(locale, space, row).slice(0, 2).map((card) => ({ ...card, items: card.items.filter((item) => cellText(item.value, locale) !== "—") })).filter((card) => card.items.length) : [];
  const providerOrgId = space === "providers" ? (row.organizationId ?? row.id) : null;
  return (
    <div className="client-page" data-admin-layout="detail" data-admin-space={space} data-admin-family={family.detail}>
      {row.demoFilm ? <p className="client-access-note" role="status"><span className="client-status-chip" data-tone="sky">{t(locale, "Démonstration", "عرض توضيحي")}</span> {t(locale, "Ce dossier est un exemple : rien n’y est enregistré.", "هذا الملف مثال: لا يُحفظ فيه شيء.")}</p> : null}
      {family.detail === "thread" ? (
        <ConversationLayout locale={locale} query={query} row={row} />
      ) : (
        <section className="client-card client-stack" aria-labelledby="record-facts">
          <WorkspaceHeading id="record-facts" Icon={FileText} title={t(locale, "L’essentiel du dossier", "أهم معطيات الملف")} />
          <Facts items={rowFacts(locale, space, row)} />
          {sections.map((card) => (
            <div key={card.title} className="client-stack">
              <h3>{card.title}</h3>
              <Facts items={card.items.map((item) => ({ label: item.label, value: cellText(item.value, locale) }))} />
            </div>
          ))}
          {space === "litiges" || space === "diagnostics" || space === "matching" ? <p>{detailNote(locale, space)}</p> : null}
        </section>
      )}
      {providerOrgId ? (
        <section className="client-card client-stack admin-dossier-next" aria-labelledby="provider-next">
          <WorkspaceHeading id="provider-next" Icon={ShieldAlert} tone="peach" title={t(locale, "Contrôler ce sous-traitant", "مراقبة هذا المقاول")} detail={t(locale, "Il dépose les preuves, vous décidez.", "هو يودع الأدلة وأنتم تقررون.")} />
          <div className="client-actions">
            <Cta href={`/${locale}/administration/qualification${query}`} tone="soft">{t(locale, "Ses services", "خدماته")}</Cta>
            <Cta href={`/${locale}/administration/providers/${providerOrgId}/identite${query}`} tone="soft">{t(locale, "Son identité", "هويته")}</Cta>
            <Cta href={`/${locale}/administration/capacite${query}`} tone="soft">{t(locale, "Ses documents", "وثائقه")}</Cta>
          </div>
        </section>
      ) : null}
      {/* What waits for a decision comes first: replacing a provider is the next step of a decided dispute. */}
      {children}
      <RecordActions locale={locale} query={query} space={space} row={row} complianceCaseId={complianceCaseId} />
    </div>
  );
}

function ConversationLayout({ locale, query, row }: { locale: Locale; query: string; row: SpaceRow }) {
  if (row.extras?.kind === "NOTIFICATION") return (
    <section className="client-card client-stack" aria-labelledby="record-notification">
      <WorkspaceHeading id="record-notification" Icon={FileText} title={t(locale, "Message envoyé par la plateforme", "رسالة أرسلتها المنصة")} />
      <Facts items={[{ label: t(locale, "État", "الحالة"), value: localizeStatus(row.status, locale) }, { label: t(locale, "Essais d’envoi", "محاولات الإرسال"), value: row.extras.attemptCount || "0" }, ...(row.extras.errorCode ? [{ label: t(locale, "Raison de l’échec", "سبب الفشل"), value: localizeStatus(row.extras.errorCode, locale) }] : [])]} />
    </section>
  );
  return (
    <section className="client-card client-stack" aria-labelledby="record-thread">
      <WorkspaceHeading id="record-thread" Icon={MessagesSquare} title={t(locale, "Conversation du dossier", "محادثة الملف")} detail={[row.cells[1], row.cells[2]].filter((text) => text && text !== "—").join(" · ") || undefined}>
        {row.organizationId ? <Cta href={`/${locale}/administration/entreprises/${row.organizationId}${query}`} tone="soft">{t(locale, "Fiche de l’entreprise", "بطاقة المؤسسة")}</Cta> : null}
      </WorkspaceHeading>
      {row.demoFilm && !row.conversation ? <p>{t(locale, "Les messages d’un exemple ne sont pas enregistrés.", "رسائل المثال غير محفوظة.")}</p> : <AdminConversationMessages threadId={row.id} locale={locale} initial={row.conversation} />}
    </section>
  );
}

export async function SpaceDecisionBoard({ locale, query, space, row }: { locale: Locale; query: string; space: AdminSpaceId; row: SpaceRow }) {
  const family = spaceLayoutFamily(space);
  const dispute = family.decision === "dispute";
  const decisionContext = dispute ? await loadDisputeDecisionContext(row.id) : null;
  const closed = recordActions(locale, space, query, row).length === 0;
  return (
    <div className="client-page" data-admin-layout="decision" data-admin-space={space} data-admin-family={family.decision}>
      <section className="client-card client-stack" aria-labelledby="decision-facts">
        <WorkspaceHeading id="decision-facts" Icon={FileText} title={t(locale, "Ce que vous jugez", "ما ستقررون فيه")}>
          <Cta href={row.href} tone="soft">{t(locale, "Voir le dossier", "عرض الملف")}</Cta>
        </WorkspaceHeading>
        <Facts items={rowFacts(locale, space, row)} />
      </section>
      <section className="admin-form-layout">
        <div className="client-stack">
          {closed ? (
            <section className="client-card client-stack" aria-labelledby="decision-done">
              <WorkspaceHeading id="decision-done" Icon={ListChecks} tone="mint" title={t(locale, "Décision déjà prise", "القرار متخذ سابقاً")} detail={localizeStatus(row.status, locale)} />
              <div className="client-actions"><Cta href={row.href}>{t(locale, "Voir la suite dans le dossier", "عرض البقية في الملف")}</Cta><Cta href={`/${locale}/administration/${space}${query}`} tone="soft">{t(locale, "Retour à la liste", "العودة إلى القائمة")}</Cta></div>
            </section>
          ) : dispute ? (
            <section className="client-card client-stack" aria-labelledby="dispute-decision">
              <WorkspaceHeading id="dispute-decision" Icon={Scale} tone="coral" title={t(locale, "Votre décision", "قراركم")} detail={t(locale, "Lisez les preuves avant de trancher. Chaque partie peut ensuite faire un recours.", "اقرؤوا الأدلة قبل الفصل. يمكن لكل طرف الطعن بعد ذلك.")} />
              <DisputeDecisionForm locale={locale} query={query} caseId={row.id} context={decisionContext!} commandKey={randomUUID()} />
            </section>
          ) : space === "qualification" ? (
            <QualificationDecisionForm locale={locale} query={query} qualificationId={row.id} rowVersion={row.extras?.rowVersion ?? "1"} />
          ) : space === "gouvernance" ? (
            <GovernanceDecisionForm locale={locale} query={query} approvalRequestId={row.id} rowVersion={row.extras?.rowVersion ?? "1"} />
          ) : space === "providers" ? (
            <CompanyDecisionForm locale={locale} organizationId={row.organizationId ?? row.id} rowVersion={row.extras?.rowVersion ?? "1"} partnerStatus={row.extras?.partner ?? "PENDING"} />
          ) : (
            <DocumentDecisionForm locale={locale} documentVersionId={row.id} />
          )}
        </div>
        <aside className="client-stack">
          <article className="client-card">
            <WorkspaceHeading id="decision-guards" Icon={ShieldAlert} tone="peach" title={t(locale, "Avant de décider", "قبل القرار")} />
            <ul className="ws-lines ws-lines--list">
              <li>{t(locale, "Vous ne pouvez pas décider pour votre propre entreprise.", "لا يمكنكم القرار بشأن مؤسستكم.")}</li>
              <li>{t(locale, "Votre nom, la date et le motif sont gardés.", "يُحفظ اسمكم والتاريخ والسبب.")}</li>
              {dispute ? <li>{t(locale, "Si le travail n’est pas conforme, la mission est annulée et vous proposez un remplaçant.", "إذا كان العمل غير مطابق، تُلغى المهمة وتقترحون بديلاً.")}</li> : null}
            </ul>
          </article>
          <article className="client-card">
            <WorkspaceHeading id="decision-history" Icon={History} tone="peach" title={t(locale, "Historique des décisions", "تاريخ القرارات")} />
            <AdminDecisionHistory resourceId={row.id} organizationId={row.organizationId} locale={locale} initial={row.historyPage} />
          </article>
        </aside>
      </section>
    </div>
  );
}
