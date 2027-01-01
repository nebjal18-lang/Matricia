import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderSectionAdvice } from "@/modules/provider/screens/home/section-advice";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { loadProviderDocumentVault } from "@/modules/provider/data/qualification/document-vault";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { ProviderEntryDocuments } from "@/modules/provider/screens/qualification/entry-documents";
import { casablancaToday } from "@/modules/client/data/documents/expiry";
import { ProviderDocumentsBoard } from "@/modules/provider/screens/documents/documents-board";
import { ProviderActions,ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Documents", ar: "المستندات" });
}

export default async function ProviderDocumentsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string; q?: string; vue?: string; page?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/documents` }));
  const contextState = providerContextReadState(space, query.organizationId);
  const result = contextState
    ? { status: "error" as const, reason: "NO_PROVIDER_ORGANIZATION" as const }
    : await loadProviderDocumentVault(
      space.selectedOrganizationId ?? undefined,
      /^\d{1,6}$/.test(query.page ?? "") ? Number(query.page) : 1,
      {
        search: (query.q ?? "").slice(0, 120),
        kinds: query.vue === "qualification" ? ["LEGAL", "FISCAL", "INSURANCE", "CERTIFICATION", "LICENSE", "ACCREDITATION"] : [],
      },
    );
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/documents` }));
  const c = providerCopy(locale);
  const view = query.vue === "qualification" ? "qualification" as const : "all" as const;
  const failureReason = space.readError ?? (result.status === "error" ? result.reason : undefined);
  const readState = contextState ?? (result.status === "error" && result.reason === "NO_PROVIDER_ORGANIZATION" ? "forbidden" : "unavailable");
  const unavailableMessage =
    readState !== "unavailable"
      ? undefined
      : failureReason === "DOCUMENTS_QUERY_FAILED" || failureReason === "DOCUMENTS_SHAPE_INVALID"
        ? c.docsLoadError
        : failureReason === "MEMBERSHIP_QUERY_FAILED" || failureReason === "AUTH_QUERY_FAILED"
          ? (locale === "ar" ? "تعذر التحقق من صلاحيات الوثائق لهذه المؤسسة." : "Impossible de vérifier les droits documentaires pour cette organisation.")
          : c.docsLoadError;
  return (
    <ProviderAppShell locale={locale} organizations={space.organizations} selectedQuery={space.selectedQuery} selectedOrganizationId={space.selectedOrganizationId} userEmail={space.userEmail} active="documents" title={c.docsTitle} lead={c.docsLead} actions={<ProviderActions href={`/${locale}/sous-traitant/qualification${space.selectedQuery}#documents`} label={c.addPiece} />}>
      <ProviderSectionAdvice section="documents" locale={locale} organizationId={space.selectedOrganizationId ?? null} query={space.selectedQuery} />
      {result.status === "success" ? <ProviderEntryDocuments locale={locale} query={space.selectedQuery} documents={result.entryDocuments} today={casablancaToday()} /> : null}
      {result.status === "success" ? (
        <ProviderDocumentsBoard
          page={result.page}
          hasMore={result.hasMore}
          locale={locale}
          query={space.selectedQuery}
          documents={result.documents}
          today={casablancaToday()}
          search={query.q ?? ""}
          view={view}
        />
      ) : (
        <ProviderReadState
          locale={locale}
          state={readState}
          retryHref={`/${locale}/sous-traitant/documents${space.selectedQuery}`}
          unavailableMessage={unavailableMessage}
          reason={failureReason}
        />
      )}
    </ProviderAppShell>
  );
}
