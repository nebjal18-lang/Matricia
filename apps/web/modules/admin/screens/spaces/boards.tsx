import { knownResourceLabel } from "@/modules/admin/data/command-center/view-model";
import { readableRowTitle } from "@/modules/admin/data/spaces/code-labels";
import { adminFixturesHiddenLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { filterAdminOrgRows,localizePlanCode,localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { PagedTable } from "@/modules/shared/ui/paged-rows";
import Link from "@/modules/shared/ui/intent-link";
import {
Archive,
ArrowRight,
BadgeCheck,
BookOpen,
Check,
ChevronRight,
Download,
Eye,
FileText,
FolderKanban,
Info,
Landmark,
MoreHorizontal,
Pencil,
Plus,
Power,
Route,
Search,
Settings2,
Shield,
ShieldAlert,
TrendingUp,
Users,
type LucideIcon, Building2, ListChecks } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import { adminCopy } from "@/modules/admin/data/spaces/copy";
import { adminDirectoryGroups,ORG_TYPE_NONE,orgTypeFilterCodes,orgTypeOptionLabel,type AdminDirectoryGroup } from "@/modules/admin/data/spaces/directory";
import { type AdminOrgRow,type AdminTreatItem } from "@/modules/admin/data/spaces/view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { DirectoryLink } from "./directory-link";

function Cta({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="client-ghost-link">
      {children}
      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
    </Link>
  );
}

const GROUP_ICONS: Record<AdminDirectoryGroup["id"], LucideIcon> = {
  actors: Users,
  parcours: Route,
  catalog: BookOpen,
  finance: Landmark,
  growth: TrendingUp,
  ops: Settings2,
};

function DirectoryCard({ group }: { group: AdminDirectoryGroup }) {
  const Icon = GROUP_ICONS[group.id];
  return (
    <article className="admin-dir-card" data-tone={group.tone}>
      <header>
        <span className="admin-dir-card-icon" aria-hidden>
          <Icon className="size-4" />
        </span>
        {group.title}
      </header>
      <ul>
        {group.links.map((link) => (
          <li key={`${group.id}-${link.label}`}>
            <DirectoryLink href={link.href} label={link.label} summary={link.summary} />
          </li>
        ))}
      </ul>
    </article>
  );
}

function HubToolbar({ locale, query, showOrgActions = false }: { locale: Locale; query: string; showOrgActions?: boolean }) {
  const c = adminCopy(locale);
  const items = showOrgActions
    ? [
        { href: `/${locale}/administration/entreprises/nouvelle${query}`, label: c.create, tone: "violet" as const, icon: Plus },
        { href: `/${locale}/administration/entreprises${query}`, label: c.edit, tone: "peach" as const, icon: Pencil },
        { href: `/${locale}/administration/entreprises${query ? `${query}&` : "?"}archives=1`, label: c.archiveRestore, tone: "mint" as const, icon: Archive },
        { href: `/${locale}/administration/entreprises/export${query}`, label: c.export, tone: "sky" as const, icon: Download },
      ]
    : [];
  return (
    <section className="admin-home-toolbar">
      {items.length ? (
        <div className="admin-dir-actions">
          {items.map((item) => {
            const Icon = item.icon;
            const content = (
              <>
                <Icon className="size-4" aria-hidden />
                {item.label}
                <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
              </>
            );
            return item.href.includes("/export") ? (
              <a key={item.label} href={item.href} className="admin-dir-action" data-tone={item.tone}>
                {content}
              </a>
            ) : (
              <Link key={item.label} href={item.href} className="admin-dir-action" data-tone={item.tone}>
                {content}
              </Link>
            );
          })}
        </div>
      ) : null}
      <article className="admin-sensitive">
        <h3>
          <Shield className="size-4" aria-hidden /> {c.sensitive}
        </h3>
        <ul>
          {[c.s1, c.s2, c.s3, c.s4, c.s5].map((item) => (
            <li key={item}>
              <Check className="size-3.5 admin-sensitive-check" aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

export function AdminDirectoryBoard({ locale, query, embedded = false }: { locale: Locale; query: string; embedded?: boolean }) {
  const c = adminCopy(locale);
  const groups = adminDirectoryGroups(locale, query);
  const Frame = embedded ? "div" : "main";
  return (
    <Frame className={embedded ? "admin-home-page admin-home-page--embedded" : "client-page admin-home-page"}>
      <h2 className="admin-home-title">{c.homeTitle}</h2>
      <HubToolbar locale={locale} query={query} showOrgActions />
      <section className="admin-dir-grid" aria-label={c.homeTitle}>
        {groups.map((group) => (
          <DirectoryCard key={group.id} group={group} />
        ))}
      </section>
      <p className="admin-foot-note">
        <Info className="size-4 shrink-0" aria-hidden />
        {c.foot}
      </p>
    </Frame>
  );
}

export function OrganizationsBoard({
  locale,
  query,
  rows,
  treat,
  search,
  archives,
  filters,
  includeFixtures = false,
}: {
  locale: Locale;
  query: string;
  rows: AdminOrgRow[];
  treat: AdminTreatItem[];
  search?: string;
  archives?: boolean;
  filters?: { type?: string; status?: string; compliance?: string; plan?: string };
  includeFixtures?: boolean;
}) {
  const c = adminCopy(locale);
  const showFixtures = includeFixtures || Boolean(search?.trim());
  const directory = showFixtures ? rows : rows.filter((row) => !row.fixture);
  const hiddenFixtures = rows.length - directory.length;
  const types = [...new Set(directory.flatMap((row) => orgTypeFilterCodes(row.typeCodes ?? [])))].sort();
  const statuses = [...new Set(directory.map((row) => row.statusCode ?? row.status).filter(Boolean))].sort();
  const compliances = [...new Set(directory.map((row) => row.complianceCode ?? row.compliance).filter(Boolean))].sort();
  const plans = [...new Set(directory.map((row) => row.planCode).filter((code): code is string => Boolean(code)))].sort();
  const filtered = filterAdminOrgRows(directory, filters ?? {}, search, archives);
  const orgParams = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  const organizationId = orgParams.get("organizationId");
  const activeFilters = Boolean(
    (filters?.type && filters.type !== "all") ||
    (filters?.status && filters.status !== "all") ||
    (filters?.compliance && filters.compliance !== "all") ||
    (filters?.plan && filters.plan !== "all") ||
    archives ||
    search?.trim(),
  );
  const resetHref = `/${locale}/administration/entreprises${organizationId ? `?organizationId=${organizationId}` : ""}`;
  const fixturesHref = (() => {
    const params = new URLSearchParams(organizationId ? { organizationId } : undefined);
    params.set("fixtures", "1");
    if (search?.trim()) params.set("q", search.trim());
    return `/${locale}/administration/entreprises?${params.toString()}`;
  })();
  const ar = locale === "ar";
  const select = (name: "type" | "status" | "compliance" | "plan", label: string, value: string, options: ReadonlyArray<readonly [string, string]>) => (
    <WorkspaceField id={`orgs-${name}`} label={label}>
      <select id={`orgs-${name}`} name={name} defaultValue={value}>
        <option value="all">{c.all}</option>
        {options.map(([code, text]) => (
          <option key={code} value={code}>
            {text}
          </option>
        ))}
      </select>
    </WorkspaceField>
  );
  const toVerify = directory.filter((row) => row.complianceCode !== "CURRENT").length;
  const suspended = directory.filter((row) => row.statusCode === "SUSPENDED").length;
  const withPlan = directory.filter((row) => row.planCode).length;
  return (
    <div className="client-page client-stack">
      <WorkspaceFigures
        title={ar ? "المؤسسات بالأرقام" : "Les organisations en chiffres"}
        items={[
          { id: "total", label: c.orgs, value: directory.length, tone: "violet", Icon: Building2 },
          { id: "verify", label: ar ? "لم يكتمل التحقق منها" : "Pas encore vérifiées", value: toVerify, tone: toVerify ? "coral" : "mint", Icon: ShieldAlert },
          { id: "suspended", label: ar ? "حسابات موقوفة" : "Comptes suspendus", value: suspended, tone: suspended ? "coral" : "mint", Icon: Power },
          { id: "plans", label: ar ? "لديها عرض" : "Avec une offre", value: withPlan, tone: "peach", Icon: BadgeCheck },
        ]}
      />
      <section className="admin-org-layout">
        <article className="client-card">
          <WorkspaceHeading id="all-organizations" Icon={Building2} title={c.allOrgs} detail={c.allOrgsLead}>
            {filtered.length > 0 ? (
              <p className="admin-result-count" role="status">
                {locale === "ar" ? `${filtered.length} نتيجة` : `${filtered.length} résultat${filtered.length > 1 ? "s" : ""}`}
                {activeFilters ? (locale === "ar" ? " · مصفّاة" : " · filtrés") : null}
              </p>
            ) : null}
          </WorkspaceHeading>
          <form
            key={`org-filters:${filters?.type ?? "all"}:${filters?.status ?? "all"}:${filters?.compliance ?? "all"}:${filters?.plan ?? "all"}:${search ?? ""}:${archives ? "1" : "0"}:${includeFixtures ? "1" : "0"}`}
            className="ws-form"
            data-layout="orgs"
            method="get"
            action={`/${locale}/administration/entreprises`}
          >
            {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
            {includeFixtures ? <input type="hidden" name="fixtures" value="1" /> : null}
            <WorkspaceField id="orgs-search" label={ar ? "الاسم" : "Nom"}>
              <input id="orgs-search" name="q" type="search" defaultValue={search} />
            </WorkspaceField>
            {select("type", c.type, filters?.type === "Non renseigné" || filters?.type === "غير محدد" ? ORG_TYPE_NONE : (filters?.type ?? "all"), types.map((type) => [type, orgTypeOptionLabel(type, locale)] as const))}
            {select("status", c.state, filters?.status ?? "all", statuses.map((status) => [status, localizeStatus(status, locale)] as const))}
            {select("compliance", c.compliance, filters?.compliance ?? "all", compliances.map((compliance) => [compliance, compliance === "CURRENT" ? c.complianceOk : compliance === "REVIEW" ? c.complianceReview : ar ? "غير متحقق" : "Non vérifié"] as const))}
            {plans.length ? select("plan", c.plan, filters?.plan ?? "all", plans.map((plan) => [plan, localizePlanCode(plan, locale)] as const)) : null}
            <label className="ws-check">
              <input type="checkbox" name="archives" value="1" defaultChecked={Boolean(archives)} />
              {c.includeArchived}
            </label>
            <div className="ws-form__foot">
              <button type="submit" className="admin-primary-cta">
                <Search className="size-4" aria-hidden />
                {ar ? "بحث" : "Rechercher"}
              </button>
              {activeFilters ? (
                <Link href={resetHref} className="admin-soft-cta">
                  {ar ? "عرض الكل" : "Tout afficher"}
                </Link>
              ) : null}
            </div>
          </form>
          {hiddenFixtures > 0 && !showFixtures ? (
            <p role="status" className="client-access-note">
              {adminFixturesHiddenLabel(hiddenFixtures, locale)}{" "}
              <Link className="client-text-link" href={fixturesHref}>
                {locale === "ar" ? "إظهارها" : "Les afficher"}
              </Link>
            </p>
          ) : null}
          {filtered.length === 0 ? null : (
            <PagedTable
              locale={locale}
              label={c.allOrgs}
              className="client-space-table admin-org-table"
              head={
                <thead>
                  <tr>
                    <th>{c.orgs}</th>
                    <th>{c.type}</th>
                    <th>{c.state}</th>
                    <th>{c.compliance}</th>
                    <th>{c.plan}</th>
                    <th>{c.lastAction}</th>
                    <th>{c.actions}</th>
                  </tr>
                </thead>
              }
              rows={filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <span className="client-doc-cell">
                      <span className="client-avatar" data-tone={row.statusTone}>
                        {row.name.slice(0, 1)}
                      </span>
                      <span>
                        <strong>{row.name}</strong>
                        {row.legalName && row.legalName !== row.name ? <small>{row.legalName}</small> : null}
                      </span>
                    </span>
                  </td>
                  <td>
                    <span className="client-status-chip" data-tone={row.typeTone ?? "violet"}>
                      {row.type}
                    </span>
                  </td>
                  <td>
                    <span className="client-status-chip" data-tone={row.statusTone}>
                      {row.status}
                    </span>
                  </td>
                  <td>
                    <span className="client-status-chip" data-tone={row.complianceTone}>
                      {row.compliance}
                    </span>
                  </td>
                  <td>
                    {row.planCode ? (
                      <span className="client-status-chip" data-tone="violet">
                        {row.plan}
                      </span>
                    ) : (
                      row.plan
                    )}
                  </td>
                  <td>{row.lastAction}</td>
                  <td>
                    <details className="admin-row-menu" suppressHydrationWarning>
                      <summary aria-label={c.actions} suppressHydrationWarning>
                        <MoreHorizontal className="size-4" aria-hidden />
                      </summary>
                      <div>
                        <Link href={`/${locale}/administration/entreprises/${row.id}${query}`}>
                          <Eye className="size-3.5" aria-hidden />
                          {c.consult}
                        </Link>
                        <Link href={`/${locale}/administration/entreprises/${row.id}/modifier${query}`}>
                          <Pencil className="size-3.5" aria-hidden />
                          {c.edit}
                        </Link>
                        <Link href={`/${locale}/administration/entreprises/${row.id}/archiver${query ? `${query}&mode=disable` : "?mode=disable"}`}>
                          <Power className="size-3.5" aria-hidden />
                          {c.disable}
                        </Link>
                        <Link href={`/${locale}/administration/entreprises/${row.id}/archiver${query}`} data-tone="peach">
                          <Archive className="size-3.5" aria-hidden />
                          {c.archive}
                        </Link>
                      </div>
                    </details>
                  </td>
                </tr>
              ))}
            />
          )}
          {filtered.length === 0 ? (
            <WorkspaceEmpty Icon={FolderKanban} title={c.emptyOrgs} detail={c.emptyOrgsLead}>
              <Link href={resetHref} className="admin-soft-cta">
                {c.reset}
              </Link>
              <Link href={`/${locale}/administration/entreprises/nouvelle${query}`} className="admin-primary-cta">
                {c.createOrg}
              </Link>
            </WorkspaceEmpty>
          ) : null}
          {archives ? <p className="client-access-note">{c.archivesNote}</p> : null}
        </article>
        <aside className="client-card admin-treat-rail">
          <WorkspaceHeading id="organizations-to-treat" Icon={ListChecks} tone="coral" title={c.toTreat} detail={c.toTreatLead} />
          <ul className="client-feed">
            {treat.length === 0 ? (
              <li>
                <span>{c.emptyTreatLead}</span>
              </li>
            ) : (
              treat.map((item) => (
                <li key={item.id}>
                  <span className="client-feed-icon" data-tone={item.tone}>
                    <FileText className="size-4" aria-hidden />
                  </span>
                  <span>
                    <strong>{readableRowTitle(item.title, locale)}</strong>
                    <small>{knownResourceLabel(item.detail, locale) ?? readableRowTitle(item.detail, locale)}</small>
                  </span>
                  <Cta href={item.href}>{c.open}</Cta>
                </li>
              ))
            )}
          </ul>
          <Cta href={`/${locale}/administration/parcours${query}`}>{c.seeQueue}</Cta>
          <p className="client-access-note">{c.controlNote}</p>
        </aside>
      </section>
    </div>
  );
}
