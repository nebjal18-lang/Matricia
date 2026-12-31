import { readableDate } from "@/modules/shared/lib/format/readable";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { BadgeCheck,CalendarClock,FileText,FileX2,History } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { evidenceReference } from "@/modules/franchise/data/documents/model";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { MissingFranchiseReferenceContext } from "@/modules/franchise/screens/missing-reference-context";
import { requireFranchiseMandate } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("documents");

const ACCESS: Record<string, readonly [string, string]> = { VIEW: ["Fiche consultée", "تم الاطلاع على البطاقة"], PREVIEW: ["Fichier ouvert", "تم فتح الملف"], DOWNLOAD: ["Fichier téléchargé", "تم تنزيل الملف"] };
const accessLabel = (action: string, locale: "fr" | "ar") => ACCESS[action]?.[locale === "ar" ? 1 : 0] ?? (locale === "ar" ? "اطلاع" : "Accès");

export default async function EvidencePage({params,searchParams}:{params:Promise<{locale:string;documentId:string}>;searchParams:Promise<{franchiseId?:string;organizationId?:string}>}){
  const[{locale,documentId},query]=await Promise.all([params,searchParams]);
  if(!isLocale(locale)||!z.string().uuid().safeParse(documentId).success)notFound();
  if(!z.string().uuid().safeParse(query.franchiseId).success)return <MissingFranchiseReferenceContext locale={locale} organizationId={query.organizationId}/>;
  const { space } = await requireFranchiseMandate({
    locale,
    organizationId: query.organizationId,
    franchiseId: query.franchiseId,
    returnPath: `/${locale}/franchise/documents/${documentId}`,
    returnQuery: query,
  });
  const client=await getSupabaseServerClient();
  const response=await client.rpc("franchise_document_reference",{p_franchise_id:query.franchiseId,p_document_id:documentId,p_action:"VIEW"});
  const result=evidenceReference.safeParse(response.data);
  const ar=locale==="ar";
  const c=franchiseCopy(locale);
  const suffix=`?franchiseId=${query.franchiseId}${query.organizationId?`&organizationId=${encodeURIComponent(query.organizationId)}`:""}`;
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="documents" title={result.success ? (ar ? `وثيقة ${result.data.providerName}` : `Document de ${result.data.providerName}`) : c.docsTitleRich} lead={c.docsLeadRich}>
      <main className="client-page" dir={ar?"rtl":"ltr"}>
        <Link className="client-text-link" href={`/${locale}/franchise/documents${suffix}`}>{ar ? "العودة إلى الوثائق" : "Retour aux documents"}</Link>
        {response.error || !result.success ? (
          <WorkspaceEmpty Icon={FileX2} title={ar ? "هذه الوثيقة غير متاحة" : "Ce document n’est pas disponible"} detail={ar ? "ربما سُحبت الوثيقة أو انتهت صلاحية وصولكم." : "Il a pu être retiré, ou votre accès a expiré."} />
        ) : (
          <>
            <WorkspaceFigures
              title={ar ? "الوثيقة باختصار" : "Le document en bref"}
              items={[
                { id: "status", label: ar ? "حالة الوثيقة" : "État du document", value: workflowStatusLabel(result.data.status, locale), note: `${ar ? "النسخة" : "Version"} ${result.data.version}`, tone: "mint", Icon: BadgeCheck },
                { id: "until", label: ar ? "صالحة إلى" : "Valable jusqu’au", value: result.data.expiresOn ? readableDate(result.data.expiresOn, locale) : (ar ? "دون تاريخ" : "Sans date"), tone: "peach", Icon: CalendarClock },
                { id: "size", label: ar ? "حجم الملف" : "Taille du fichier", value: <bdi>{new Intl.NumberFormat(ar ? "ar-MA" : "fr-MA", { style: "unit", unit: "kilobyte", maximumFractionDigits: 1 }).format(Number(result.data.sizeBytes) / 1024)}</bdi>, tone: "violet", Icon: FileText },
              ]}
            />
            <section className="client-card" aria-labelledby="evidence-file">
              <WorkspaceHeading id="evidence-file" Icon={FileText} title={ar ? "الملف" : "Le fichier"} detail={ar ? "يُسجَّل كل اطلاع على هذا الملف." : "Chaque ouverture de ce fichier est enregistrée."}>
                <a className="client-ghost-link" href={`/${locale}/franchise/documents/${documentId}/telecharger${suffix}&mode=inline`} target="_blank" rel="noopener noreferrer">{ar ? "معاينة" : "Voir"}</a>
                <a className="client-cta" href={`/${locale}/franchise/documents/${documentId}/telecharger${suffix}`}>{ar ? "تنزيل" : "Télécharger"}</a>
              </WorkspaceHeading>
              <details className="ws-more"><summary>{ar ? "بصمة التحقق" : "Empreinte de vérification"}</summary><p dir="ltr" className="break-all font-mono text-xs">{result.data.contentHash}</p></details>
            </section>
            <section className="client-card" aria-labelledby="evidence-access">
              <WorkspaceHeading id="evidence-access" Icon={History} tone="peach" title={ar ? "آخر عمليات الاطلاع" : "Derniers accès"} detail={result.data.accessHistory.length ? undefined : (ar ? "لم يفتح أحد هذه الوثيقة بعد." : "Personne n’a encore ouvert ce document.")} />
              {result.data.accessHistory.length ? (
                <ul className="ws-lines ws-lines--list">
                  {result.data.accessHistory.map((event, index) => (
                    <li key={index}>
                      <span><strong>{accessLabel(event.action, locale)}</strong><small><time dateTime={event.at}>{formatDateTimeCasablanca(event.at, locale)}</time></small></span>
                      <span className="client-status-chip" data-tone={event.outcome === "ALLOWED" ? "mint" : "coral"}>{event.outcome === "ALLOWED" ? (ar ? "مسموح" : "Autorisé") : (ar ? "مرفوض" : "Refusé")}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          </>
        )}
      </main>
    </FranchiseAppShell>
  );
}
