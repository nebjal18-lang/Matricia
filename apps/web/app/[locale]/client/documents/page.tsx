import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import Link from "@/modules/shared/ui/intent-link";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AdminReusePanel } from "@/modules/client/screens/documents/admin-reuse-panel";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveClientOrganizationContext } from "@/modules/shared/client-organization-context";
import { loadClientDocumentVault } from "@/modules/client/data/documents/server-repository";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { buildDocumentRows, dossierFilter } from "@/modules/client/data/spaces/documents-view";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { DocumentVaultPanel } from "@/modules/client/screens/documents/document-vault-panel";
import { DocumentsBoard, SpaceActions } from "@/modules/client/screens/spaces/boards";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Documents", ar: "المستندات" });
}

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; page?:string; q?:string; dossier?:string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/documents` }));
  const page=Math.max(1,Number.parseInt(query.page??"1",10)||1);
  const result = await loadClientDocumentVault(space.selectedOrganizationId,page,{...(query.q === undefined ? {} : {query:query.q}),includePending:true,withTitles:true});
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/documents` }));
  const reuseResult = await (await getSupabaseServerClient()).rpc("list_my_admin_document_reuse_requests_v1", { p_organization_id: space.selectedOrganizationId });
  const reuse = z.object({ requests: z.array(z.object({ id: z.string().uuid(), document_id: z.string().uuid(), target_type: z.string(), target_id: z.string().uuid(), purpose: z.string(), status: z.string(), created_at: z.string() }).passthrough()) }).passthrough().safeParse(reuseResult.data);
  const pendingReuse = reuse.success ? reuse.data.requests.filter(request => request.status === "AWAITING_OWNER_CONSENT") : [];
  const c = spaceCopy(locale);
  const context = result.status === "success" ? resolveClientOrganizationContext(result.value.organizations.map((organization) => ({ organization_id: organization.id })), space.selectedOrganizationId) : null;
  const selectedId = context?.status === "success" ? context.membership.organization_id : null;
  const value = result.status === "success" && selectedId ? {
    organizations: result.value.organizations.filter((organization) => organization.id === selectedId),
    documents: result.value.documents.filter((document) => document.organizationId === selectedId),
    targets: result.value.targets.filter((target) => target.organizationId === selectedId),
    bindings: result.value.bindings.filter((binding) => binding.organizationId === selectedId),
  } : null;
  const documents = value ? buildDocumentRows(value, locale, space.selectedQuery) : [];
  const filter = dossierFilter(query.dossier);
  const pageHref = (next: number) => `?${new URLSearchParams({ organizationId: space.selectedOrganizationId, q: query.q ?? "", page: String(next), ...(filter ? { dossier: filter } : {}) })}`;
  const hasNext = result.status === "success" && Boolean(result.value.hasNext);
  return (
    <ClientAppShell languagePath={`/${locale}/client/documents?${new URLSearchParams({organizationId:space.selectedOrganizationId,q:query.q??"",page:String(page)})}`} locale={locale} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} organizationName={space.organizationName} organizations={space.organizations} active="documents" title={c.docsTitle} lead={c.docsLead} kicker={c.kicker} actions={<SpaceActions href={`/${locale}/client/onboarding${space.selectedQuery}`} label={c.addDoc} />}>
      {result.status==='error'?<p role="alert" className="client-card">{locale==='fr'?(result.reason==='FORBIDDEN'?'Vous ne disposez pas des droits pour ce coffre.':'Le coffre est momentanément indisponible. Réessayez.'):(result.reason==='FORBIDDEN'?'لا تملكون صلاحية الوصول إلى الخزنة.':'الخزنة غير متاحة مؤقتاً. حاولوا مجدداً.')}</p>:<>
      {reuseResult.error || !reuse.success ? <p role="alert" className="client-card">{locale === "fr" ? "Les demandes d’autorisation sont momentanément indisponibles. Vérifiez vos droits et votre authentification renforcée." : "طلبات الإذن غير متاحة مؤقتاً. تحققوا من الصلاحيات والمصادقة المعززة."}</p> : null}
      {/* The panel stays mounted when nothing is pending so an answer's confirmation is never lost. */}
      <div id="autorisations-partage" className="client-page" hidden={pendingReuse.length === 0}>
        <AdminReusePanel locale={locale} requests={pendingReuse} keys={Object.fromEntries(pendingReuse.map(request => [request.id, randomUUID()]))} />
      </div>
      <DocumentsBoard locale={locale} query={space.selectedQuery} organizationName={space.organizationName} documents={documents} total={result.value.total ?? documents.length} search={query.q?.trim()} filter={filter} sharingRequests={pendingReuse.length} pages={page > 1 || hasNext ? (
        <nav className="workspace-pager" aria-label={locale === "fr" ? "Pages des documents" : "صفحات المستندات"}>
          {page > 1 ? <Link className="client-rq-open" href={pageHref(page - 1)}>{locale === "fr" ? "Précédent" : "السابق"}</Link> : null}
          {hasNext ? <Link className="client-rq-open" href={pageHref(page + 1)}>{locale === "fr" ? "Suivant" : "التالي"}</Link> : null}
        </nav>
      ) : null}>
        {value ? <DocumentVaultPanel locale={locale} data={value} keys={{ link: randomUUID(), revoke: Object.fromEntries(value.bindings.map((binding) => [binding.id, randomUUID()])) }} /> : null}
      </DocumentsBoard></>}
    </ClientAppShell>
  );
}
