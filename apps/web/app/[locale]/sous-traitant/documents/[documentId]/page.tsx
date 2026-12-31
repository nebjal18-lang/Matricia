import { formatCivilDay,formatDateCasablanca } from "@/modules/shared/lib/format/display";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import Link from "@/modules/shared/ui/intent-link";
import { BadgeCheck,CalendarClock,FileText,History } from "lucide-react";
import { casablancaToday } from "@/modules/client/data/documents/expiry";
import { renewalState } from "@/modules/provider/screens/documents/documents-board";
import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import { WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { getProviderStatusLabel } from "@/modules/provider/screens/qualification/messages";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
const uuid=z.string().uuid();
const document=z.object({id:uuid,family_id:uuid,version_number:z.number().int(),status:z.string(),issued_on:z.string().nullable(),expires_on:z.string().nullable(),storage_object_path:z.string(),change_reason:z.string(),created_at:z.string(),provider_document_families:z.object({code:z.string(),document_kind:z.string()})});
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Document", ar: "مستند" });
}

export default async function ProviderDocumentVersionPage({params,searchParams}:{params:Promise<{locale:string;documentId:string}>;searchParams:Promise<{organizationId?:string;page?:string}>}){
 const {locale,documentId}=await params,query=await searchParams;if(!isLocale(locale)||!uuid.safeParse(documentId).success)notFound();
 const space=await resolveProviderSpace({locale,organizationId:query.organizationId});if(space.status==="unauthenticated")redirect(connexionHref(locale,{next:`/${locale}/sous-traitant/documents/${documentId}`}));
 const contextState=providerContextReadState(space,query.organizationId),ar=locale==="ar",selfHref=`/${locale}/sous-traitant/documents/${documentId}${space.selectedQuery}`;
 const shell=(content:React.ReactNode,title:string)=><ProviderAppShell locale={locale}organizations={space.organizations}selectedQuery={space.selectedQuery}selectedOrganizationId={space.selectedOrganizationId}userEmail={space.userEmail}active="documents" record title={title} lead={ar?"حالة هذه الوثيقة ونسخها.":"L’état de ce document et ses versions."}>{content}</ProviderAppShell>;
 if(contextState)return shell(<ProviderReadState locale={locale}organizations={space.organizations}state={contextState}retryHref={selfHref}/>,ar?"وثيقة التأهيل":"Document de qualification");
 const client=await getSupabaseServerClient(),result=await client.from("provider_document_versions").select("id,family_id,version_number,status,issued_on,expires_on,storage_object_path,change_reason,created_at,provider_document_families!inner(code,document_kind)").eq("id",documentId).eq("provider_organization_id",space.selectedOrganizationId).maybeSingle();
 if(result.error)return shell(<ProviderReadState locale={locale}state="unavailable"retryHref={selfHref}/>,ar?"وثيقة التأهيل":"Document de qualification");
 const doc=document.safeParse(result.data);if(!doc.success)notFound();
 const page=/^[1-9]\d{0,4}$/.test(query.page??"")?Number(query.page):1;
 const [scan,historyResult]=await Promise.all([
  client.from("provider_document_scan_jobs").select("scan_status").eq("storage_object_path",doc.data.storage_object_path).eq("provider_organization_id",space.selectedOrganizationId).maybeSingle(),
  client.from("provider_document_versions").select("id,version_number,status,created_at,change_reason").eq("family_id",doc.data.family_id).eq("provider_organization_id",space.selectedOrganizationId).order("version_number",{ascending:false}).range((page-1)*30,page*30)
 ]);
 const scanStatus=z.object({scan_status:z.enum(["PENDING","CLEAN","INFECTED","ERROR"])}).safeParse(scan.data),history=z.array(z.object({id:uuid,version_number:z.number().int().positive(),status:z.string(),created_at:z.string(),change_reason:z.string()})).max(31).safeParse(historyResult.data);
 const kind = doc.data.provider_document_families.document_kind;
  const label = providerDocumentLabel(doc.data.provider_document_families.code, locale);
  const scanned = !scan.error && scanStatus.success ? scanStatus.data.scan_status : null;
  const clean = scanned === "CLEAN";
  const renewal = renewalState(doc.data.expires_on, casablancaToday());
  const pager = `${space.selectedQuery ? `${space.selectedQuery}&` : "?"}page=`;
  return shell(
    <main className="client-page client-stack">
      <p className="provider-breadcrumb"><Link className="client-text-link" href={`/${locale}/sous-traitant/documents${space.selectedQuery}`}>{ar ? "العودة إلى الوثائق" : "Retour aux documents"}</Link></p>
      <WorkspaceFigures title={label} items={[
        { id: "status", label: ar ? "قرار ماتريسيا" : "Décision de Matricia", value: getProviderStatusLabel(locale, doc.data.status), tone: ["VERIFIED", "APPROVED", "ACTIVE"].includes(doc.data.status) ? "mint" : ["REJECTED", "EXPIRED", "INVALID"].includes(doc.data.status) ? "coral" : "peach", Icon: BadgeCheck },
        { id: "expiry", label: ar ? "صالحة إلى غاية" : "Valable jusqu’au", value: doc.data.expires_on ? formatCivilDay(doc.data.expires_on, locale) : ar ? "بدون تاريخ انتهاء" : "Sans date de fin", ...(renewal ? { note: renewal === "expired" ? (ar ? "انتهت الصلاحية: عوضوها" : "Date dépassée : remplacez-le") : (ar ? "للتجديد قريبا" : "À renouveler bientôt") } : {}), tone: renewal ? "coral" : "violet", Icon: CalendarClock },
        { id: "version", label: ar ? "النسخة" : "Version", value: <bdi>{doc.data.version_number}</bdi>, tone: "peach", Icon: FileText },
      ]} />
      <section className="client-card" aria-labelledby="provider-document-title">
        <WorkspaceHeading id="provider-document-title" Icon={FileText} title={ar ? "الملف" : "Le fichier"} detail={clean ? undefined : ar ? "يمكن فتح الملف بعد انتهاء الفحص الأمني." : "Le fichier s’ouvre après le contrôle de sécurité."}>
          {clean ? <a className="client-cta" href={`/api/provider/documents/${documentId}`}>{ar ? "تنزيل هذه النسخة" : "Télécharger cette version"}</a> : null}
          <HashAwareLink className="client-ghost-link" href={`/${locale}/sous-traitant/qualification${space.selectedQuery}#documents`}>{ar ? "تعويض الوثيقة" : "Remplacer ce document"}</HashAwareLink>
        </WorkspaceHeading>
        <dl className="ws-lines">
          <div><dt>{ar ? "الاستعمال" : "Usage"}</dt><dd>{getProviderStatusLabel(locale, kind)}</dd></div>
          {doc.data.issued_on ? <div><dt>{ar ? "تاريخ الإصدار" : "Émis le"}</dt><dd>{formatCivilDay(doc.data.issued_on, locale)}</dd></div> : null}
          <div><dt>{ar ? "الفحص الأمني" : "Contrôle de sécurité"}</dt><dd>{scanned ? workflowStatusLabel(scanned, locale) : ar ? "الحالة غير متاحة" : "État indisponible"}</dd></div>
          <div><dt>{ar ? "سبب الإيداع" : "Raison du dépôt"}</dt><dd>{doc.data.change_reason}</dd></div>
        </dl>
      </section>
      {historyResult.error || !history.success ? <ProviderReadState locale={locale} state="unavailable" retryHref={selfHref} /> : history.data.length > 1 || page > 1 ? (
        <section className="client-card" aria-labelledby="provider-document-history">
          <WorkspaceHeading id="provider-document-history" Icon={History} tone="peach" title={ar ? "كل النسخ" : "Toutes les versions"} detail={ar ? "النسخ القديمة تبقى محفوظة." : "Les anciennes versions restent conservées."} />
          <ol className="ws-timeline">
            {history.data.slice(0, 30).map((version) => (
              <li key={version.id} data-state={version.id === documentId ? "current" : "done"}>
                <strong><Link className="client-text-link" href={`/${locale}/sous-traitant/documents/${version.id}${space.selectedQuery}`} aria-current={version.id === documentId ? "page" : undefined}>{ar ? "النسخة" : "Version"} <bdi>{version.version_number}</bdi></Link> · {getProviderStatusLabel(locale, version.status)}</strong>
                <small><time dateTime={version.created_at}>{formatDateCasablanca(version.created_at, locale)}</time> · {version.change_reason}</small>
              </li>
            ))}
          </ol>
          {page > 1 || history.data.length > 30 ? (
            <nav className="workspace-pager" aria-label={ar ? "صفحات التاريخ" : "Pages de l’historique"}>
              {page > 1 ? <Link className="client-ghost-link" href={`/${locale}/sous-traitant/documents/${documentId}${pager}${page - 1}`}>{ar ? "السابق" : "Précédente"}</Link> : null}
              <span>{ar ? "الصفحة" : "Page"} <bdi>{page}</bdi></span>
              {history.data.length > 30 ? <Link className="client-ghost-link" href={`/${locale}/sous-traitant/documents/${documentId}${pager}${page + 1}`}>{ar ? "التالي" : "Suivante"}</Link> : null}
            </nav>
          ) : null}
        </section>
      ) : null}
    </main>,
    label,
  );
}
