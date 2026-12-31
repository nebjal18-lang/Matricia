import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { ProviderQuotePagination } from "@/modules/provider/screens/devis/pagination";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { loadProviderQuotes,loadProviderQuoteTotals } from "@/modules/provider/data/quotes/repository";
import { providerSearchQuery,quoteRowsFromInvitations } from "@/modules/provider/data/spaces/list-rows";
import { QuotesBoard } from "@/modules/provider/screens/spaces/boards";
import { getProviderQuoteMessages } from "@/modules/provider/screens/devis/messages";
import { ProviderActions,ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Mes devis", ar: "عروضي" });
}

export default async function ProviderQuotesPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; q?: string; tab?: string; page?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/devis` }));
  const contextState = providerContextReadState(space, query.organizationId);
  const result = contextState
    ? { status: "error" as const, reason: "NO_ORGANIZATION" as const }
    : await loadProviderQuotes(space.selectedOrganizationId ?? undefined, { page: Number(query.page) || 1, query: query.q, mode: "quotes", tab: query.tab });
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/devis` }));
  const m = getProviderQuoteMessages(locale);
  const c = providerCopy(locale);
  const totals = result.status === "success" && !query.q && result.dashboard.invitations.length > 0 ? await loadProviderQuoteTotals(result.dashboard.organizationId, "quotes") : null;
  const boardQuery = providerSearchQuery(space.selectedQuery, { q: query.q, tab: query.tab, page: query.page });
  // "Créer un devis" is offered only when an accepted consultation still waits for a quote.
  const awaiting = result.status === "success" ? await loadProviderQuotes(result.dashboard.organizationId, { page: 1, mode: "consultations" }) : null;
  const canCreateQuote = awaiting?.status === "success" && awaiting.dashboard.invitations.some((item) => item.status === "ACCEPTED" && !item.quote);
  const rows = result.status === "success" ? quoteRowsFromInvitations(result.dashboard.invitations, locale, space.selectedQuery) : [];
  return (
    <ProviderAppShell
      languagePath={`/${locale}/sous-traitant/devis${boardQuery}`}
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="quotes"
      title={c.quotesTitle}
      lead={c.quotesLead}
      actions={
        canCreateQuote ? (
          <ProviderActions href={`/${locale}/sous-traitant/devis/nouveau${space.selectedQuery}`} label={c.createQuote} />
        ) : (
          <ProviderActions href={`/${locale}/sous-traitant/consultations${space.selectedQuery}`} label={locale === "ar" ? "عرض الطلبات" : "Voir les demandes"} />
        )
      }
    >
      {result.status === "success" ? (
        <QuotesBoard locale={locale} query={boardQuery} rows={rows} tab={query.tab} totals={totals} />
      ) : (
        <ProviderReadState
          locale={locale}
          organizations={space.organizations}
          state={contextState ?? (result.status === "error" && result.reason === "NO_ORGANIZATION" ? "forbidden" : "unavailable")}
          retryHref={`/${locale}/sous-traitant/devis${space.selectedQuery}`}
          unavailableMessage={m.loadError}
          reason={space.readError ?? (result.status === "error" ? result.reason : undefined)}
        />
      )}
      {result.status === "success" ? <ProviderQuotePagination locale={locale} path="devis" query={boardQuery} pagination={result.dashboard.pagination} /> : null}
    </ProviderAppShell>
  );
}
