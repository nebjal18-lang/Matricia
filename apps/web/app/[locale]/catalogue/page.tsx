import { ArrowRight,BookOpen,Layers3,Search } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale,type Locale } from "@/modules/shared/lib/i18n/locale";
import { encodeCatalogCursor,parseCatalogQuery } from "@/modules/shared/lib/catalogue/model";
import { listPublishedLibraries,searchPublishedCatalog } from "@/modules/shared/lib/catalogue/repository";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { getCatalogMessages } from "./messages";

function queryHref(locale: string, librarySlug: string, releaseId: string, search: string, cursor?: string) {
  const params = new URLSearchParams({ bibliotheque: librarySlug, release: releaseId });
  if (search) params.set("q", search);
  if (cursor) params.set("cursor", cursor);
  return `/${locale}/catalogue?${params.toString()}`;
}

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ bibliotheque?: string | string[]; release?: string | string[]; q?: string | string[]; cursor?: string | string[] }>;
}) {
  const [{ locale }, rawQuery] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const query = parseCatalogQuery({ ...(rawQuery.release !== undefined && { releaseId: rawQuery.release }), ...(rawQuery.bibliotheque !== undefined && { librarySlug: rawQuery.bibliotheque }), ...(rawQuery.q !== undefined && { search: rawQuery.q }), ...(rawQuery.cursor !== undefined && { cursor: rawQuery.cursor }) });
  const libraryResult = await listPublishedLibraries(locale);
  if (libraryResult.status === "error" && libraryResult.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/catalogue` }));
  const copy = getCatalogMessages(locale);

  if (libraryResult.status === "error")
    return (
      <ConnectedAppShell locale={locale} currentPath={`/${locale}/catalogue`} title={copy.title} lead={copy.description} clientActive="needs" providerActive="services" franchiseActive="library">
        <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={`/${locale}/catalogue`} />
      </ConnectedAppShell>
    );

  const selectedLibrary = query.librarySlug && query.releaseId
    ? libraryResult.libraries.find((library) => library.slug === query.librarySlug && library.releaseId === query.releaseId) ?? null
    : null;
  const searchResult = selectedLibrary
    ? query.cursorInvalid
      ? { status: "error" as const, reason: "INVALID_RESPONSE" as const }
      : await searchPublishedCatalog({ locale, releaseId: selectedLibrary.releaseId, search: query.search, cursor: query.cursor })
    : null;
  if (searchResult?.status === "error" && searchResult.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/catalogue` }));

  return (
    <ConnectedAppShell locale={locale} currentPath={`/${locale}/catalogue${selectedLibrary ? `?bibliotheque=${encodeURIComponent(selectedLibrary.slug)}&release=${encodeURIComponent(selectedLibrary.releaseId)}` : ""}`} title={copy.title} lead={copy.description} kicker={copy.eyebrow} clientActive="needs" providerActive="services" franchiseActive="library">
      <main className="client-page client-stack">
        {selectedLibrary ? null : (
          <section className="client-card" aria-labelledby="libraries-heading">
            <WorkspaceHeading id="libraries-heading" Icon={BookOpen} title={copy.librariesTitle} detail={libraryResult.libraries.length ? copy.librariesDescription : copy.emptyLibrariesDescription} />
            {libraryResult.libraries.length ? (
              <ul className="ws-cards">
                {libraryResult.libraries.map((library) => (
                  <li key={library.id}>
                    <h3>{library.name}</h3>
                    <p>{library.description}</p>
                    <p className="client-access-note">{copy.libraryContents(library.categoryCount, library.serviceCount)}</p>
                    <Link href={queryHref(locale, library.slug, library.releaseId, "")} className="client-ghost-link min-h-11">
                      {copy.explore}
                      <ArrowRight aria-hidden="true" size={16} className="rtl:rotate-180" />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        )}
        {(query.librarySlug || query.releaseId) && !selectedLibrary ? (
          <p role="status" className="client-access-note">
            {copy.libraryNotFoundDescription}
          </p>
        ) : null}
        {searchResult?.status === "error" ? (
          <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={`/${locale}/catalogue`} />
        ) : searchResult?.status === "success" && !searchResult.page ? (
          <WorkspaceEmpty Icon={BookOpen} title={copy.libraryNotFoundTitle} detail={copy.libraryNotFoundDescription} />
        ) : searchResult?.status === "success" && searchResult.page ? (
          <LibraryServices page={searchResult.page} locale={locale} copy={copy} search={query.search} searchTooLong={query.searchTooLong} />
        ) : null}
      </main>
    </ConnectedAppShell>
  );
}

type LibraryPage = NonNullable<Extract<Awaited<ReturnType<typeof searchPublishedCatalog>>, { status: "success" }>["page"]>;

/** One library: a search, then its services grouped by category. */
function LibraryServices({ page, locale, copy, search, searchTooLong }: { page: LibraryPage; locale: Locale; copy: ReturnType<typeof getCatalogMessages>; search: string; searchTooLong: boolean }) {
  const { library } = page;
  return (
    <>
      <p className="provider-breadcrumb">
        <Link className="client-text-link" href={`/${locale}/catalogue`}>
          {copy.allLibraries}
        </Link>
      </p>
      <section className="client-card" aria-labelledby="selected-library-heading">
        <WorkspaceHeading id="selected-library-heading" Icon={BookOpen} title={library.name} detail={library.description}>
          <span className="client-status-chip" data-tone="violet">
            {copy.resultCount(page.total)}
          </span>
        </WorkspaceHeading>
        <form action={`/${locale}/catalogue`} method="get" role="search" className="ws-form">
          <input type="hidden" name="bibliotheque" value={library.slug} />
          <input type="hidden" name="release" value={library.releaseId} />
          <div className="ws-field ws-form__wide">
            <label htmlFor="catalog-search">{copy.searchLabel}</label>
            <input id="catalog-search" name="q" type="search" defaultValue={search} maxLength={80} placeholder={copy.searchHint} />
          </div>
          {searchTooLong ? (
            <p role="alert" className="ws-form__status ws-form__wide">
              {copy.searchTooLong}
            </p>
          ) : null}
          <div className="ws-form__foot">
            <button type="submit" className="client-cta min-h-11">
              <Search aria-hidden="true" size={16} />
              {copy.searchAction}
            </button>
            {search ? (
              <Link href={queryHref(locale, library.slug, library.releaseId, "")} className="client-ghost-link">
                {copy.clearSearch}
              </Link>
            ) : null}
          </div>
        </form>
      </section>
      {library.serviceCount === 0 ? (
        <WorkspaceEmpty Icon={Layers3} title={copy.noPublishedServicesTitle} detail={copy.noPublishedServicesDescription} />
      ) : page.total === 0 ? (
        <WorkspaceEmpty Icon={Search} title={copy.noServicesTitle} detail={copy.noServicesDescription} />
      ) : (
        page.categories.map((category) => (
          <section key={category.id} className="client-card" aria-labelledby={`category-${category.id}`}>
            <WorkspaceHeading id={`category-${category.id}`} Icon={Layers3} tone="peach" title={category.name} />
            <ul className="ws-cards">
              {category.subcategories.flatMap((subcategory) =>
                subcategory.services.map((service) => (
                  <li key={service.id}>
                    <h3>{service.name}</h3>
                    <p className="client-access-note">{subcategory.name}</p>
                    <p>{service.shortDescription}</p>
                    <Link href={`/${locale}/catalogue/${library.slug}/${service.slug}?release=${encodeURIComponent(library.releaseId)}`} className="client-ghost-link min-h-11">
                      {copy.serviceDetails}
                      <ArrowRight aria-hidden="true" size={16} className="rtl:rotate-180" />
                    </Link>
                  </li>
                )),
              )}
            </ul>
          </section>
        ))
      )}
      {page.hasMore && page.nextCursor ? (
        <nav aria-label={copy.moreResults} className="workspace-pager">
          <Link href={queryHref(locale, library.slug, library.releaseId, search, encodeCatalogCursor(page.nextCursor))} className="client-ghost-link">
            {copy.next}
          </Link>
        </nav>
      ) : null}
    </>
  );
}
