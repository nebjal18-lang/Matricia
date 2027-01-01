import Link from "@/modules/shared/ui/intent-link";
import { FileCheck2,ListChecks,SearchX } from "lucide-react";
import { WorkspaceField } from "@/modules/shared/ui/workspace-field";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { sensitivePageContext } from "@/modules/admin/ui/sensitive-page-context";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { financeCostReadRoles,loadAdminFinanceCostTargets } from "@/modules/admin/data/finance-cost-proofs/repository";
import { FinanceCostProofPanel } from "@/modules/admin/screens/pnl/finance-cost-proof-panel";
import { financeCostProofCopy } from "@/modules/admin/screens/pnl/finance-cost-proof-copy";

export const dynamic = "force-dynamic";

export default async function FinanceCostReconciliationPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar", c = financeCostProofCopy[locale], path = "finance/rapprochements-couts";
  const parameters = new URLSearchParams();
  if (typeof query.q === "string") parameters.set("q", query.q);
  if (typeof query.page === "string" && /^\d{1,5}$/.test(query.page)) parameters.set("page", query.page);
  const self = `/${locale}/administration/${path}${parameters.size ? `?${parameters}` : ""}`;
  const context = await sensitivePageContext({ locale, active: "finance", path: `${path}${parameters.size ? `?${parameters}` : ""}`, title: c.routeTitle, lead: c.lead, roles: financeCostReadRoles });
  if (context.status === "blocked") return context.view;
  const result = await loadAdminFinanceCostTargets({ locale, page: query.page, search: query.q }, context.access);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: self }));
  const href = (page: number) => {
    const selected = new URLSearchParams();
    if (typeof query.q === "string" && query.q.trim()) selected.set("q", query.q.trim());
    selected.set("page", String(page));
    return `/${locale}/administration/${path}?${selected}`;
  };
  const searching = typeof query.q === "string" && query.q.trim() !== "";
  const nothing = result.status === "success" && !result.value.targets.length && !searching && result.value.page <= 1;
  return context.wrap(<div className="client-page">
    {nothing ? null : <form method="get" action={`/${locale}/administration/${path}`} role="search" className="client-card ws-form">
      <input type="hidden" name="page" value="1" />
      <WorkspaceField wide id="finance-cost-target-search" label={c.searchTargets}><input id="finance-cost-target-search" name="q" type="search" defaultValue={typeof query.q === "string" ? query.q : ""} maxLength={100}/></WorkspaceField>
      <div className="ws-form__foot"><button type="submit" className="admin-primary-cta">{c.search}</button></div>
    </form>}
    {result.status === "error" ? result.reason === "VALIDATION" ? <WorkspaceEmpty Icon={SearchX} title={c.invalidQuery}><Link href={`/${locale}/administration/${path}`} className="admin-primary-cta">{c.resetQuery}</Link></WorkspaceEmpty> : <WorkspaceFailure locale={locale} reason={result.reason} returnPath={self} supportReference="FINANCE_COST_TARGETS"/> : <>
      {result.value.targets.length ? <FinanceCostProofPanel locale={locale} workspace={{ status: "success", targets: result.value.targets, canUpload: result.value.canUpload }} returnPath={self}/>
        : searching || !nothing ? <WorkspaceEmpty Icon={SearchX} title={c.emptyTargetPage}><Link href={`/${locale}/administration/${path}`} className="admin-primary-cta">{c.resetQuery}</Link></WorkspaceEmpty>
        : <>
          <WorkspaceEmpty Icon={FileCheck2} title={c.emptyTitle} detail={c.emptyPageNoSearch}><Link href={`/${locale}/administration/finance`} className="admin-primary-cta">{c.seeFinance}</Link></WorkspaceEmpty>
          <section className="client-card" aria-labelledby="cost-steps"><WorkspaceHeading id="cost-steps" Icon={ListChecks} tone="mint" title={c.stepsTitle}/><ol className="ws-steps">{c.steps.map((step) => <li key={step}>{step}</li>)}</ol></section>
        </>}
      {result.value.page > 1 || result.value.hasMore ? <nav className="workspace-pager" aria-label={c.targetPages}>
        {result.value.page > 1 ? <Link className="client-soft-link" rel="prev" href={href(result.value.page - 1)}>{c.previous}</Link> : null}
        <span>{ar ? "الصفحة" : "Page"} {result.value.page}</span>
        {result.value.hasMore && result.value.page < 10000 ? <Link className="client-soft-link" rel="next" href={href(result.value.page + 1)}>{c.next}</Link> : null}
      </nav> : null}
      {result.value.hasMore && result.value.page >= 10000 ? <p role="status">{c.refineSearch}</p> : null}
    </>}
    <Link href={`/${locale}/administration/finance`} className="client-ghost-link justify-self-start">{c.backFinance}</Link>
  </div>);
}
