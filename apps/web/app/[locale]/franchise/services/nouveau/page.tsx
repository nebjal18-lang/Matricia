import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { loadFranchiseWizardDrafts } from "@/modules/franchise/data/wizard/repository";
import { ServiceWizard } from "@/modules/franchise/screens/wizard/service-wizard";
import { FranchiseAccessState } from "@/modules/franchise/ui/franchise-access-state";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { FranchiseServiceConstructor } from "@/modules/franchise/screens/library/constructors";
import { requireFranchiseLibrary } from "@/modules/franchise/screens/library/page-helper";
import { FranchiseAppShell } from "@/modules/franchise/ui/franchise-app-shell";
import { franchiseRouteMetadata } from "@/modules/franchise/ui/franchise-page-titles";

export const generateMetadata = franchiseRouteMetadata("services/nouveau");

export default async function FranchiseNewServicePage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; franchiseId?:string; mode?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const { space, result } = await requireFranchiseLibrary({ returnPath: `/${locale}/franchise/services/nouveau`, returnQuery: query, locale, organizationId: query.organizationId, franchiseId:query.franchiseId });
  const c = libraryCopy(locale);
  const returnPath = `/${locale}/franchise/services/nouveau${space.selectedQuery}`;
  const ar = locale === "ar";
  const expert = query.mode === "expert";
  const separator = space.selectedQuery ? "&" : "?";
  const drafts = result.status === "success" && !expert ? await loadFranchiseWizardDrafts(result.workspace.mandate.franchiseId) : null;
  const draft = drafts?.status === "success" ? drafts.drafts.find((item) => item.kind === "SERVICE") ?? null : null;
  const subcategories = result.status === "success" ? result.workspace.categories.flatMap((category) => category.children.map((child) => ({ value: child.id, label: `${category.title} › ${child.title}` }))) : [];
  return (
    <FranchiseAppShell languagePath={space.currentPath} locale={locale} selectedQuery={space.selectedQuery} mandates={space.mandates} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="services" title={c.serviceConstructorTitle} lead={c.serviceConstructorLead} kicker={c.scope} mandateName={result.status === "success" ? result.workspace.mandate.libraryName : null}>
      {result.status === "error" ? (
        <FranchiseAccessState locale={locale} reason={result.reason} returnPath={returnPath} />
      ) : expert ? (
        <>
          <p className="client-access-note"><Link href={returnPath} className="underline">{ar ? "العودة إلى المساعد الموجَّه" : "Revenir à l'assistant guidé"}</Link></p>
          <FranchiseServiceConstructor locale={locale} query={space.selectedQuery} workspace={result.workspace} service={null} createMode commandIdentity={{ idempotencyKey: randomUUID(), correlationId: randomUUID() }} organizationId={space.selectedOrganizationId} />
        </>
      ) : subcategories.length === 0 ? (
        <main className="client-page"><p className="client-access-note" role="status">{c.emptySubcategories}</p></main>
      ) : (
        <main className="client-page">
          {drafts?.status === "error" ? <p className="client-access-note" role="status">{ar ? "تعذّر تحميل مسودتكم المحفوظة؛ يمكنكم البدء من جديد." : "Votre brouillon enregistré n'a pas pu être chargé ; vous pouvez recommencer."}</p> : null}
          {draft ? <p className="client-access-note" role="status">{ar ? "استأنفتم مسودتكم من حيث توقفتم." : "Vous reprenez votre brouillon là où vous l'aviez laissé."}</p> : null}
          <ServiceWizard locale={locale} query={space.selectedQuery} franchiseId={result.workspace.mandate.franchiseId} libraryId={result.workspace.mandate.libraryId} subcategories={subcategories} idempotencyKey={randomUUID()} draft={draft ? { id: draft.id, stepIndex: draft.stepIndex, payload: draft.payload, rowVersion: draft.rowVersion } : null} />
          <p className="franchise-dash-note"><Link href={`${returnPath}${separator}mode=expert`} className="underline">{ar ? "الوضع المتقدم: النموذج الكامل" : "Mode expert : formulaire complet"}</Link></p>
        </main>
      )}
    </FranchiseAppShell>
  );
}
