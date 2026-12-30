import { PagedTable } from "@/modules/shared/ui/paged-rows";
import { ShortReference } from "@/modules/shared/ui/short-reference";
import { randomUUID } from "node:crypto";
import { loadDisputeDecisionContext } from "@/modules/shared/lib/dispute-economics/server";
import{AdminDecisionHistory}from"@/modules/admin/screens/history/panel";
import { adminFixturesHiddenLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { adminPillCode, filterAdminRows } from "@/modules/admin/data/spaces/filters";
import Link from "next/link";
import{AdminConversationMessages}from"@/modules/admin/screens/conversations/messages";
import {
  ArrowRight, Download, Eye, MoreHorizontal, Pencil, Plus, Search, ShieldAlert,
} from "lucide-react";
import type { ReactNode } from "react";
import { ActorIntentForm } from "@/modules/admin/screens/spaces/actor-forms";
import type { AdminSpaceId } from "@/modules/admin/data/spaces/admin-nav";
import {
  dataColumns,
  decisionChoices,
  decisionGuards,
  detailNote,
  spaceDetailCards,
  spaceLayoutFamily,
  spaceSectionCards,
  wizardFields,
} from "@/modules/admin/data/spaces/layout-blueprint";
import type { HubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import { spaceCreateHref, spaceHref, spaceSpec, statusTone, type SpaceSpec } from "@/modules/admin/data/spaces/screen-catalog";
import { governedMutationSpaces, spaceNextStep } from "@/modules/admin/data/spaces/space-journey";
import type { SpaceRow } from "@/modules/admin/data/spaces/space-data";
import { columnLooksLikeStatus as statusColumnLooksLikeStatus } from "@/modules/admin/data/spaces/queue-status-column";
import { cellText, localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { HubKpiStrip } from "./hub-charts";
import { PipelineGlyph } from "./pipeline-step";
import {
  CompanyDecisionForm,
  DocumentDecisionForm,
  DisputeDecisionForm,
  GovernanceDecisionForm,
  QualificationDecisionForm,
  SpaceMutationForm,
  SpaceSensitiveActions,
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

function QueueProgress({ label, percent }: { label: string; percent: number }) {
  return (
    <div className="admin-queue-progress" title={label}>
      <div className="admin-queue-progress__track" aria-hidden>
        <span style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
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
  metrics?: HubMetrics;
  children?: ReactNode;
}) {
  const spec = spaceSpec(space);
  const family = spaceLayoutFamily(space);
  const pills = spec.pills(locale);
  const pipeline = spec.pipeline(locale);
  const columns = dataColumns(spec.columns(locale));
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  const orgId = params.get("organizationId");
  const operationalRows = includeFixtures ? rows : rows.filter((row) => !row.fixture);
  const hiddenFixtures = rows.length - operationalRows.length;
  const statuses = [...new Set(operationalRows.map((row) => row.status).filter(Boolean))];
  // Annuaire franchises = actifs par défaut ; vue=all pour tout voir
  const effectiveVue = space === "franchises" && (vue === undefined || vue === "") ? "ACTIVE" : vue === "all" && space === "franchises" ? undefined : vue;
  const filteredRows = filterAdminRows(operationalRows, space, effectiveVue, search);
  const visibleRows = filteredRows;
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
  const resetHref = (() => {
    const next = new URLSearchParams();
    if (orgId) next.set("organizationId", orgId);
    if (includeFixtures) next.set("fixtures", "1");
    const qs = next.toString();
    return `/${locale}/administration/${space}${qs ? `?${qs}` : ""}`;
  })();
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
  return (
    <div className="client-page admin-space-queue" data-admin-layout="queue" data-admin-space={space} data-admin-family={family.list}>
      {metrics?.kpis.length ? (
        <details className="client-card mb-4 p-4">
          <summary className="min-h-11 cursor-pointer font-semibold">{t(locale, "Indicateurs de la page", "مؤشرات الصفحة")}</summary>
          <div className="admin-hub-visual mt-3">
            <HubKpiStrip kpis={metrics.kpis} label={t(locale, "Indicateurs de la page", "مؤشرات الصفحة")} />
          </div>
        </details>
      ) : null}
      <section className="admin-two">
        <article className="client-card admin-queue-panel">
          {pills.length ? (
            <nav className="admin-pills admin-queue-pills" aria-label={spec.title(locale)}>
              {pills.map((pill, index) => (
                <Link key={pill} href={pillHref(pill, index)} aria-current={(!adminPillCode(space, index) && !vue) || vue === adminPillCode(space, index) ? "page" : undefined}>{pill}</Link>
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
                {t(locale, "Afficher les données de démo", "إظهار بيانات العرض")}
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
          <p role="status">{visibleRows.length} {t(locale,"résultats filtrés","نتائج مصفاة")}</p>
          {visibleRows.length === 0 ? null : (
            <PagedTable
              locale={locale}
              label={spec.title(locale)}
              className="client-space-table admin-queue-table"
              head={(
                <thead>
                  <tr>
                    {columns.map((column) => <th key={column}>{column}</th>)}
                    <th>{t(locale, "Actions", "إجراءات")}</th>
                  </tr>
                </thead>
              )}
              rows={visibleRows.map((row) => (
                    <tr key={row.id}>
                      {columns.map((column, index) => (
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
                              percent={Number.parseFloat(row.extras?.scorePercent ?? row.extras?.progressPercent ?? "0") || 0}
                            />
                          ) : cellText(row.cells[index], locale)}
                        </td>
                      ))}
                      <td>
                        <RowMenu locale={locale} query={query} space={space} row={row} resourceType={spec.resourceType} />
                      </td>
                    </tr>
                  ))}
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
          <article className="client-card admin-treat-rail">
            <header className="client-priority-head">
              <div>
                <h2><ShieldAlert className="size-4" aria-hidden /> {spec.treatTitle(locale)}</h2>
              </div>
            </header>
            {visibleTreat.length === 0 ? <p className="client-access-note">{t(locale, "Aucun élément prioritaire.", "لا يوجد عنصر ذو أولوية.")}</p> : (
              <ul className="admin-treat">
                {visibleTreat.slice(0, 6).map((row) => (
                  <li key={row.id}>
                    <span>
                      <strong>{row.title}</strong>
                      <small>{localizeStatus(row.status, locale)}</small>
                    </span>
                    <Link href={decisionHref(locale, space, query, row)}>
                      {space === "litiges" || space === "documents"
                        ? t(locale, "Traiter", "معالجة")
                        : t(locale, "Examiner", "معاينة")}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Cta href={resetHref}>{t(locale, "Voir tout", "عرض الكل")}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Cta>
          </article>
          {family.list === "parcours-cycle" && pipeline.length ? (
            <details className="client-card p-4">
              <summary className="min-h-11 cursor-pointer font-semibold">{spec.cycleTitle(locale)}</summary>
              <ol className="admin-cycle mt-3">
                {pipeline.map((step, index) => (
                  <li key={step.label}>
                    <PipelineGlyph index={index} tone={step.tone} />
                    <div><strong>{index + 1}. {step.label}</strong><small>{step.hint}</small></div>
                  </li>
                ))}
              </ol>
            </details>
          ) : null}
          <article className="admin-note">
            <p>{detailNote(locale, space)}</p>
          </article>
        </aside>
      </section>
      {family.list === "actor-pipeline" && pipeline.length ? (
        <details className="client-card p-4">
          <summary className="min-h-11 cursor-pointer font-semibold">{spec.cycleTitle(locale)}</summary>
          <ol className="admin-pipeline mt-3" data-count={String(pipeline.length)}>
            {pipeline.map((step, index) => (
              <li key={step.label}>
                <PipelineGlyph index={index} tone={step.tone} />
                <strong>{step.label}</strong>
                <small>{step.hint}</small>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      {children}
    </div>
  );
}

function columnLooksLikeStatus(column: string) {
  return statusColumnLooksLikeStatus(column);
}

function rowActionLabel(locale: Locale, space: AdminSpaceId) {
  if (space === "litiges" || space === "documents") return t(locale, "Traiter", "معالجة");
  return t(locale, "Examiner", "معاينة");
}

function RowMenu({ locale, query, space, row, resourceType }: { locale: Locale; query: string; space: AdminSpaceId; row: SpaceRow; resourceType: string }) {
  const examineHref = decisionHref(locale, space, query, row);
  const sensitive = space !== "demandes" && space !== "matching" && space !== "devis";
  const allowFreeEdit = !governedMutationSpaces.has(space);
  return (
    <details className="admin-row-menu" suppressHydrationWarning>
      <summary aria-label={t(locale, "Actions", "إجراءات")} suppressHydrationWarning><MoreHorizontal className="size-4" aria-hidden /></summary>
      <div>
        <Link href={row.href}><Eye className="size-3.5" aria-hidden />{t(locale, "Consulter", "عرض")}</Link>
        {allowFreeEdit ? <Link href={spaceHref(locale, space, query, row.id, "modifier")}><Pencil className="size-3.5" aria-hidden />{t(locale, "Modifier", "تعديل")}</Link> : null}
        <Link href={examineHref}><Search className="size-3.5" aria-hidden />{rowActionLabel(locale, space)}</Link>
        {row.chain?.length ? (
          <nav className="admin-row-chain" aria-label={t(locale, "Étapes liées au dossier", "الخطوات المرتبطة بالملف")}>
            <small>{t(locale, "Étapes liées", "الخطوات المرتبطة")}</small>
            {row.chain.map((link) => <Link key={link.key} href={link.href}>{link.label}</Link>)}
          </nav>
        ) : null}
        {sensitive ? (
          <>
            <ActorIntentForm locale={locale} organizationId={row.organizationId} resourceId={row.id} resourceType={resourceType} intent="SUSPEND_ENTITY" reason="Suspension demandée depuis la liste d’administration." label={t(locale, "Suspendre", "تعليق")} />
            <ActorIntentForm locale={locale} organizationId={row.organizationId} resourceId={row.id} resourceType={resourceType} intent="RESTRICT_ENTITY" reason="Restriction / archivage demandé depuis la liste d’administration. Aucune suppression définitive." label={t(locale, "Archiver", "أرشفة")} tone="danger" />
          </>
        ) : null}
      </div>
    </details>
  );
}

function decisionHref(locale: Locale, space: AdminSpaceId, query: string, row: SpaceRow) {
  if (space === "qualification") return spaceHref(locale, space, query, row.id, "decision");
  if (space === "gouvernance") return spaceHref(locale, space, query, row.id, "decision");
  if (space === "diagnostics") return spaceHref(locale, space, query, row.id, "revue");
  if (space === "matching") return spaceHref(locale, space, query, row.id, "consultation");
  if (space === "litiges") return spaceHref(locale, space, query, row.id, "decision");
  if (space === "jalons") return spaceHref(locale, space, query, row.id, "revue");
  if (space === "contrats") return spaceHref(locale, space, query, row.id, "activation");
  if (space === "avenants") return spaceHref(locale, space, query, row.id, "activer");
  if (space === "missions") return spaceHref(locale, space, query, row.id, "cycle");
  if (space === "documents") return spaceHref(locale, space, query, row.id, "reutilisation");
  return row.href;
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
        <Cta href={createHref} tone="primary"><Plus className="size-4" aria-hidden />{spec.createLabel(locale)}</Cta>
      ) : null}
      {listActions && spec.exportable ? (
        <Cta href={`/${locale}/administration/export/${spec.id}${query}`} tone="white" download><Download className="size-4" aria-hidden />{t(locale, "Exporter les résultats filtrés", "تصدير النتائج المصفاة")}</Cta>
      ) : null}
      {listActions && spec.id === "devis" ? <Cta href={spaceHref(locale, spec.id, query, "comparer")} tone="soft">{t(locale, "Comparer", "مقارنة")}</Cta> : null}
      {listActions && spec.id === "diagnostics" ? <Cta href={`/${locale}/administration/operations${query}`} tone="soft">{t(locale, "Archiver / restaurer", "أرشفة / استعادة")}</Cta> : null}
    </>
  );
}

export function SpaceDetailBoard({
  locale,
  query,
  space,
  row,
  children,
}: {
  locale: Locale;
  query: string;
  space: AdminSpaceId;
  row: SpaceRow;
  children?: ReactNode;
}) {
  const spec = spaceSpec(space);
  const family = spaceLayoutFamily(space);
  const tabs = spec.tabs(locale);
  const kpis = spaceDetailCards(locale, space, row);
  const allSections = spaceSectionCards(locale, space, row).map((card, index) => ({ ...card, index }));
  const facts = allSections.filter((card) => card.items.length <= 1);
  const sections = allSections.filter((card) => card.items.length > 1);
  const tabTarget = (index: number) => `detail-onglet-${index + 1}`;
  const providerOrgId = space === "providers" ? (row.organizationId ?? row.id) : null;
  const next = spaceNextStep(locale, space, query);
  const allowFreeEdit = !governedMutationSpaces.has(space);
  return (
    <div className="client-page" data-admin-layout="detail" data-admin-space={space} data-admin-family={family.detail}>
      {providerOrgId ? (
        <section className="admin-dossier-next mb-4" aria-label={t(locale, "Prochaine étape prestataire", "الخطوة التالية لمقدم الخدمة")}>
          <p className="admin-dossier-next__lead">
            {t(
              locale,
              "Admin décide sur identité, qualification et capacité. Le prestataire dépose les preuves.",
              "تقرر الإدارة الهوية والتأهيل والقدرة. يودع مقدم الخدمة الأدلة.",
            )}
          </p>
          <div className="admin-dossier-next__actions">
            {next ? (
              <Cta href={next.href} tone="primary">
                <ArrowRight className="size-4 rtl-mirror" aria-hidden />
                {next.label}
              </Cta>
            ) : (
              <Cta href={`/${locale}/administration/qualification${query}`} tone="primary">
                {t(locale, "Décider la qualification par service", "تقرير التأهيل حسب الخدمة")}
              </Cta>
            )}
            <Cta href={`/${locale}/administration/providers/${providerOrgId}/identite${query}`} tone="ghost">
              {t(locale, "Revoir l’identité", "مراجعة الهوية")}
            </Cta>
            <Cta href={`/${locale}/administration/capacite${query}`} tone="ghost">
              {t(locale, "Capacité & documents", "القدرة والوثائق")}
            </Cta>
          </div>
        </section>
      ) : next ? (
        <p className="mb-4 client-actions">
          <Cta href={next.href} tone="primary"><ArrowRight className="size-4 rtl-mirror" aria-hidden />{next.label}</Cta>
        </p>
      ) : null}
      <nav className="admin-detail-tabs" aria-label={spec.title(locale)}>
        {tabs.map((tab, index) => (
          <a key={`${tab}-${index}`} href={`#${tabTarget(index)}`} aria-current={index === 0 ? "page" : undefined}>{tab}</a>
        ))}
      </nav>
      {family.detail === "thread" ? (
        <ConversationLayout locale={locale} query={query} space={space} row={row} />
      ) : family.detail === "document" ? (
        <DocumentLayout locale={locale} query={query} space={space} row={row} />
      ) : (
        <>
          <details id={tabTarget(0)} className="client-card scroll-mt-24 p-4">
            <summary className="min-h-11 cursor-pointer font-semibold">{t(locale, "Indicateurs du dossier", "مؤشرات الملف")}</summary>
          <section className="admin-kpi-strip mt-4" data-count={String(kpis.length)}>
            {kpis.map((card) => (
              <article key={card.title} className="client-card" data-tone={card.tone}>
                <header><h2>{card.title}</h2></header>
                <p><strong>{cellText(card.items[0]?.value, locale)}</strong></p>
                {card.items[1] ? <small>{card.items[1].label}</small> : null}
              </article>
            ))}
          </section>
          </details>
          {facts.length ? (
            <article className="client-card">
              <header><h2>{t(locale, "L’essentiel du dossier", "أهم معطيات الملف")}</h2></header>
              <dl className="admin-facts">
                {facts.map((card) => (
                  <div key={card.title} id={tabTarget(Math.min(card.index + 1, Math.max(tabs.length - 1, 1)))} className="scroll-mt-24">
                    <dt>{card.title}</dt>
                    <dd>{card.items[0] ? (card.items[0].label === card.title ? cellText(card.items[0].value, locale) : `${card.items[0].label} : ${cellText(card.items[0].value, locale)}`) : "—"}</dd>
                  </div>
                ))}
              </dl>
            </article>
          ) : null}
          <section className="admin-fiche-lower">
            {sections.map((card) => (
              <article key={card.title} id={tabTarget(Math.min(card.index + 1, Math.max(tabs.length - 1, 1)))} className="client-card scroll-mt-24" data-tone={card.tone}>
                <header className="client-priority-head"><h2>{card.title}</h2></header>
                <dl className="admin-dl">
                  {card.items.map((item) => (
                    <div key={`${card.title}-${item.label}`}><dt>{item.label}</dt><dd>{cellText(item.value, locale)}</dd></div>
                  ))}
                </dl>
              </article>
            ))}
            {tabs.slice(allSections.length + 1).length ? (
              <article id={tabTarget(Math.min(allSections.length + 1, Math.max(tabs.length - 1, 1)))} className="client-card scroll-mt-24">
                <header className="client-priority-head"><h2>{t(locale, "Suite du dossier", "تتمة الملف")}</h2></header>
                <p>{detailNote(locale, space)}</p>
              </article>
            ) : null}
          </section>
        </>
      )}
      <section className="admin-two">
        <article className="client-card">
          <header><h2>{t(locale, "Actions", "إجراءات")}</h2></header>
          <div className="client-offer-actions">
            {allowFreeEdit ? <Cta href={spaceHref(locale, space, query, row.id, "modifier")} tone="soft"><Pencil className="size-4" aria-hidden />{t(locale, "Modifier", "تعديل")}</Cta> : null}
            <Cta href={decisionHref(locale, space, query, row)} tone="primary"><Eye className="size-4" aria-hidden />{t(locale, "Examiner", "معاينة")}</Cta>
          </div>
        </article>
        <SpaceSensitiveActions locale={locale} organizationId={row.organizationId} resourceId={row.id} resourceType={spec.resourceType} />
      </section>
      {family.detail === "thread" || family.detail === "document" || !tabs.slice(allSections.length + 1).length ? <p className="admin-note">{detailNote(locale, space)}</p> : null}
      {children}
    </div>
  );
}

function ConversationLayout({ locale, query, space, row }: { locale: Locale; query: string; space: AdminSpaceId; row: SpaceRow }) {
  if(row.extras?.kind==="NOTIFICATION")return <article className="client-card"><h2>{row.title}</h2><p>{localizeStatus(row.status,locale)}</p><p>{t(locale,"Tentatives","المحاولات")} : {row.extras.attemptCount}</p>{row.extras.errorCode?<p>{t(locale,"Erreur de livraison","خطأ التسليم")} : {localizeStatus(row.extras.errorCode,locale)}</p>:null}<p>{row.cells[3]} · {row.cells[4]}</p></article>;
  return (
    <section className="admin-two">
      <article className="client-card">
        <header><h2>{t(locale, "Conversation du dossier", "محادثة الملف")}</h2></header>
        <AdminConversationMessages threadId={row.id} locale={locale} initial={row.conversation}/>
      </article>
      <aside className="client-stack">
        <article className="client-card">
          <h2>{t(locale, "Participants", "المشاركون")}</h2>
          <p>{row.cells[1] ?? row.title}</p>
          <Cta href={row.organizationId ? `/${locale}/administration/entreprises/${row.organizationId}${query}` : row.href}>{t(locale, "Ouvrir la fiche liée", "فتح البطاقة المرتبطة")}</Cta>
        </article>
        <article className="client-card">
          <h2>{t(locale, "Contexte", "السياق")}</h2>
          <p>{row.cells[2] ?? spaceSpec(space).title(locale)}</p>
        </article>
      </aside>
    </section>
  );
}

function DocumentLayout({ locale, query, space, row }: { locale: Locale; query: string; space: AdminSpaceId; row: SpaceRow }) {
  const spec = spaceSpec(space);
  const columns = dataColumns(spec.columns(locale));
  return (
    <section className="admin-two">
      <article className="client-card">
        <header><h2>{t(locale, "Aperçu et versions", "المعاينة والنسخ")}</h2></header>
        <div className="admin-doc-preview">{row.title}</div>
        <div className="client-table-wrap" role="region" tabIndex={0} aria-label={t(locale, "Aperçu et versions", "المعاينة والنسخ")}>
          <table className="client-space-table">
            <thead>
              <tr>
                <th>{t(locale, "Version", "النسخة")}</th>
                <th>{t(locale, "Type", "النوع")}</th>
                <th>{t(locale, "État", "الحالة")}</th>
                <th>{t(locale, "Expiration", "الانتهاء")}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{row.extras?.version ?? "1"}</td>
                <td>{row.extras?.kind ? localizeStatus(String(row.extras.kind), locale) : (columns[2] ?? "—")}</td>
                <td><span className="client-status-chip" data-tone={row.tone}>{localizeStatus(row.status, locale)}</span></td>
                <td>{row.cells[8] ?? row.cells[6] ?? row.cells[4] ?? "—"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
      <aside className="client-stack">
        <article className="client-card">
          <h2>{t(locale, "Métadonnées", "البيانات")}</h2>
          <dl className="admin-dl">
            {columns.slice(0, 6).map((column, index) => (
              <div key={column}><dt>{column}</dt><dd>{cellText(row.cells[index], locale)}</dd></div>
            ))}
          </dl>
          <Cta href={spaceHref(locale, space, query, row.id, "reutilisation")} tone="soft">{t(locale, "Réutilisation et partage", "إعادة الاستخدام والمشاركة")}</Cta>
        </article>
      </aside>
    </section>
  );
}

export async function SpaceDecisionBoard({
  locale,
  query,
  space,
  row,
}: {
  locale: Locale;
  query: string;
  space: AdminSpaceId;
  row: SpaceRow;
}) {
  const spec = spaceSpec(space);
  const family = spaceLayoutFamily(space);
  const kpis = spaceDetailCards(locale, space, row).slice(0, 3);
  const choices = decisionChoices(locale, space);
  const guards = decisionGuards(locale, space);
  const pipeline = spec.pipeline(locale);
  const decisionContext = family.decision === "dispute" ? await loadDisputeDecisionContext(row.id) : null;
  return (
    <div className="client-page" data-admin-layout="decision" data-admin-space={space} data-admin-family={family.decision}>
      <details className="client-card p-4">
        <summary className="min-h-11 cursor-pointer font-semibold">{t(locale, "Indicateurs du dossier", "مؤشرات الملف")}</summary>
      <section className="admin-kpi-strip mt-4" data-count={String(kpis.length)}>
        {kpis.map((card) => (
          <article key={card.title} className="client-card" data-tone={card.tone}>
            <header><h2>{card.title}</h2></header>
            <dl className="admin-dl">
              {card.items.slice(0, 1).map((item) => (
                <div key={item.label}><dt>{item.label}</dt><dd>{cellText(item.value, locale)}</dd></div>
              ))}
            </dl>
          </article>
        ))}
      </section>
      </details>
      {family.decision === "dispute" ? (
        <section className="admin-two">
          <article className="client-card">
            <header><h2>{t(locale, "Décision sur le litige", "القرار بشأن النزاع")}</h2></header>
            <DisputeDecisionForm locale={locale} query={query} caseId={row.id} context={decisionContext!} commandKey={randomUUID()} />
          </article>
          <aside className="client-stack">
            <article className="admin-banner" data-tone="danger">
              <strong>{t(locale, "Décision irréversible", "قرار غير قابل للتراجع")}</strong>
              <p>{t(locale, "Une fois soumise et approuvée, la décision est immuable.", "بعد الإرسال والمصادقة يصبح القرار غير قابل للتعديل.")}</p>
            </article>
            <details className="client-card p-4">
              <summary className="min-h-11 cursor-pointer font-semibold">{t(locale, "Plan de réaffectation contrôlée", "خطة إعادة التعيين المراقبة")}</summary>
              <ol className="admin-cycle">
                {pipeline.map((step, index) => (
                  <li key={step.label}>
                    <PipelineGlyph index={index} tone={step.tone} />
                    <div><strong>{index + 1}. {step.label}</strong><small>{step.hint}</small></div>
                  </li>
                ))}
              </ol>
            </details>
          </aside>
        </section>
      ) : (
        <section className="admin-form-layout">
          <div className="client-stack">
            {space === "qualification" ? (
              <QualificationDecisionForm locale={locale} query={query} qualificationId={row.id} organizationId={row.organizationId} rowVersion={row.extras?.rowVersion ?? "1"} />
            ) : space === "gouvernance" ? (
              <GovernanceDecisionForm locale={locale} query={query} approvalRequestId={row.id} rowVersion={row.extras?.rowVersion ?? "1"} />
            ) : space === "providers" ? (
              <CompanyDecisionForm locale={locale} organizationId={row.organizationId ?? row.id} rowVersion={row.extras?.rowVersion ?? "1"} partnerStatus={row.extras?.partner ?? "PENDING"} />
            ) : space === "documents" || space === "capacite" ? (
              <DocumentDecisionForm locale={locale} documentVersionId={row.id} />
            ) : (
              <DecisionForm locale={locale} query={query} space={space} row={row} choices={choices} />
            )}
          </div>
          <aside className="client-stack">
            {guards.map((guard) => (
              <article key={guard.title} className="admin-banner" data-tone={guard.tone}>
                <strong>{guard.title}</strong>
                <p>{guard.body}</p>
              </article>
            ))}
            <article className="client-card">
              <h2>{t(locale, "Historique des décisions", "تاريخ القرارات")}</h2>
              <AdminDecisionHistory resourceId={row.id}organizationId={row.organizationId}locale={locale}initial={row.historyPage}/>
            </article>
            <SpaceSensitiveActions locale={locale} organizationId={row.organizationId} resourceId={row.id} resourceType={spec.resourceType} />
          </aside>
        </section>
      )}
    </div>
  );
}

function DecisionForm({
  locale,
  query,
  space,
  row,
  choices,
}: {
  locale: Locale;
  query: string;
  space: AdminSpaceId;
  row: SpaceRow;
  choices: ReturnType<typeof decisionChoices>;
}) {
  const spec = spaceSpec(space);
  return (
    <SpaceMutationForm
      locale={locale}
      query={query}
      space={space}
      itemId={row.id}
      organizationId={row.organizationId}
      resourceType={spec.resourceType}
      title={t(locale, "Votre décision", "قرارك")}
      submitLabel={t(locale, "Soumettre la décision", "إرسال القرار")}
      fields={
        <div className="admin-field" data-span="2">
          <div className="admin-radio-row" data-cards="true">
          {choices.map((choice) => (
            <label key={choice.value} data-tone={choice.tone}>
              <input type="radio" name="decision" value={choice.value} defaultChecked={choice.value === "APPROVE" || choice.value === "START"} />
              <strong>{choice.label}</strong>
              <small>{choice.hint}</small>
            </label>
          ))}
          </div>
        </div>
      }
    />
  );
}

export function SpaceWizardBoard({
  locale,
  query,
  space,
  itemId,
  row,
}: {
  locale: Locale;
  query: string;
  space: AdminSpaceId;
  itemId?: string;
  row?: SpaceRow | null;
}) {
  const spec = spaceSpec(space);
  const steps = spec.pipeline(locale);
  const fields = wizardFields(locale, space);
  const targetId = itemId ?? row?.id;
  if (!targetId) {
    return (
      <div className="client-page">
        <article className="admin-empty-card">
          <h3>{t(locale, "Création non disponible ici", "الإنشاء غير متاح هنا")}</h3>
          <p>{t(locale, "Utilisez la préparation guidée ou ouvrez un dossier existant pour le modifier.", "استخدموا التحضير الموجّه أو افتحوا ملفاً موجوداً لتعديله.")}</p>
          <Cta href={spaceHref(locale, space, query)}>{t(locale, "Retour à la liste", "العودة إلى القائمة")}</Cta>
        </article>
      </div>
    );
  }
  return (
    <div className="client-page" data-admin-layout="wizard" data-admin-space={space}>
        {steps.length ? (
          <ol className="admin-pipeline" data-count={String(steps.length)}>
            {steps.map((step, index) => (
              <li key={step.label} data-current={index === 0 ? "true" : undefined}>
                <PipelineGlyph index={index} tone={step.tone} />
                <strong>{index + 1}. {step.label}</strong>
                <small>{step.hint}</small>
              </li>
            ))}
          </ol>
        ) : null}
      <div className="admin-form-layout">
      <section className="client-stack">
        <SpaceMutationForm
          locale={locale}
          query={query}
          space={space}
          itemId={targetId}
          organizationId={row?.organizationId}
          resourceType={spec.resourceType}
          title={itemId ? t(locale, "Modifier le dossier", "تعديل الملف") : (spec.createLabel?.(locale) ?? spec.title(locale))}
          submitLabel={t(locale, "Soumettre à validation", "إرسال للمصادقة")}
          fields={
            <>
              {fields.map((field) => (
                <div key={field.id} className="admin-field" data-span={field.multiline ? "2" : undefined}>
                  <label htmlFor={field.id}>{field.label}{field.required ? " *" : ""}</label>
                  {field.multiline ? (
                    <textarea id={field.id} name={field.name} required={field.required} minLength={3} defaultValue={field.value ?? row?.title} />
                  ) : (
                    <input id={field.id} name={field.name} required={field.required} minLength={3} defaultValue={field.value ?? (field.name === "title" ? row?.title : undefined)} />
                  )}
                </div>
              ))}
              <div className="admin-field">
                <label htmlFor={`${space}-view`}>{t(locale, "Vue", "العرض")}</label>
                <input id={`${space}-view`} name="view" defaultValue={itemId ? "modifier" : (spec.createView ?? "nouvelle")} readOnly />
              </div>
            </>
          }
        />
      </section>
      <aside className="client-stack">
        <article className="client-card">
          <h2>{t(locale, "Résumé", "ملخص")}</h2>
          <p>{spec.lead(locale)}</p>
          {row ? <p><strong>{row.title}</strong><br /><small dir="ltr"><ShortReference value={row.id}/></small></p> : null}
        </article>
        <article className="admin-note">
          <p>{detailNote(locale, space)}</p>
        </article>
      </aside>
      </div>
    </div>
  );
}

export function SpaceCompareBoard({
  locale,
  query,
  space,
  rows,
}: {
  locale: Locale;
  query: string;
  space: AdminSpaceId;
  rows: SpaceRow[];
}) {
  const spec = spaceSpec(space);
  const offers = rows.slice(0, 3);
  const columns = dataColumns(spec.columns(locale)).slice(0, 8);
  return (
    <div className="client-page" data-admin-layout="compare" data-admin-space={space}>
      <article className="admin-banner" data-tone="sky">
        <strong>{t(locale, "La décision appartient au client.", "القرار يعود للعميل.")}</strong>
        <p>{t(locale, "Cette comparaison est un support d’aide. Vérifiez l’équivalence des périmètres avant de conclure.", "هذه المقارنة أداة مساعدة. تحقق من تكافؤ النطاقات قبل الحسم.")}</p>
      </article>
      <div className="client-table-wrap" role="region" tabIndex={0} aria-label={t(locale, "Résumé", "ملخص")}>
        <table className="client-space-table">
          <thead>
            <tr>
              <th>{t(locale, "Critères de comparaison", "معايير المقارنة")}</th>
              {offers.map((row, index) => <th key={row.id}>{t(locale, `Offre ${String.fromCharCode(65 + index)}`, `العرض ${String.fromCharCode(65 + index)}`)}</th>)}
            </tr>
          </thead>
          <tbody>
            {columns.map((column, index) => (
              <tr key={column}>
                <th>{column}</th>
                {offers.map((row) => <td key={`${row.id}-${column}`}>{cellText(row.cells[index], locale)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="client-offer-actions">
        {offers[0] ? <Cta href={offers[0].href}>{t(locale, "Voir le détail", "عرض التفاصيل")}</Cta> : null}
        <Cta href={spaceHref(locale, space, query)}>{t(locale, "Retour à la liste", "العودة إلى القائمة")}</Cta>
        <Cta href={`/${locale}/client/demandes`} tone="soft">{t(locale, "Ouvrir la comparaison côté Client", "فتح المقارنة لدى العميل")}</Cta>
      </div>
      <p className="admin-note" role="status">{t(locale, "L’administration compare en lecture seule. Le Client habilité confirme le devis retenu dans son parcours.", "الإدارة تقارن للقراءة فقط. يأكد العميل المخوّل العرض المختار في مساره.")}</p>
    </div>
  );
}
