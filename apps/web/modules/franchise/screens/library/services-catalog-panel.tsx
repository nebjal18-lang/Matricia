"use client";

import { usePinnedCommandIdentity } from "@/modules/shared/ui/stable-idempotency-field";
import Link from "@/modules/shared/ui/intent-link";
import { usePathname,useRouter,useSearchParams } from "next/navigation";
import type { CatalogServerPage } from "@/modules/franchise/data/library/server-page";
import { useState } from "react";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import type { FranchiseCatalogRow,FranchiseCategoryNode } from "@/modules/franchise/data/library/workspace-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { FranchiseCategoryCreateForm,FranchiseSubcategoryCreateForm } from "./catalog-commands";
import { LanguageMarks,StatusChip } from "./library-boards";
import { FolderTree,Layers } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

function completeness(item: FranchiseCatalogRow) {
  return Math.round(([item.nameFr, item.nameAr, item.description].filter(Boolean).length / 3) * 100);
}

export function ServicesCatalogPanel({
  locale,
  workspaceName,
  categories,
  services,
  selectedId,
  libraryId,
  franchiseId,
  organizationId,
  commandIdentity: initialCommandIdentity,
  serverPage,
  createHref,
}: {
  createHref: string;
  serverPage?: CatalogServerPage | undefined;
  locale: Locale;
  workspaceName: string;
  categories: FranchiseCategoryNode[];
  services: FranchiseCatalogRow[];
  selectedId: string | null;
  libraryId: string;
  franchiseId?: string | undefined;
  organizationId: string | null;
  commandIdentity: { idempotencyKey: string; correlationId: string };
}) {
  const commandIdentity = usePinnedCommandIdentity(initialCommandIdentity);
  const c = libraryCopy(locale);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(serverPage?.search ?? "");
  const status = serverPage?.status ?? "ALL";
  const complete = serverPage?.completeness ?? "ALL";
  const categoryId = serverPage?.categoryId ?? null;
  function navigate(values: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (value && value !== "ALL") params.set(key, value);
      else params.delete(key);
    }
    router.push(`${pathname}?${params}`);
  }
  const ar = locale === "ar";
  const pageCount = Math.max(1, Math.ceil((serverPage?.groups.SERVICE.total ?? services.length) / 25));
  const safePage = serverPage?.page ?? 1;
  const filtered = Boolean(serverPage?.search) || status !== "ALL" || complete !== "ALL" || categoryId !== null;

  return (
    <>
      <section className="client-card" aria-labelledby="library-services">
        <WorkspaceHeading id="library-services" Icon={Layers} title={c.catalogTree} detail={ar ? `${workspaceName} · افتحوا الخدمة لتعديلها أو محاكاتها أو إرسالها.` : `${workspaceName} · ouvrez un service pour le modifier, le tester ou le soumettre.`}>
          <Link href={createHref} className="client-cta">
            {c.newService}
          </Link>
        </WorkspaceHeading>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            navigate({ q: query });
          }}
          className="ws-search"
          role="search"
        >
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={c.searchService} aria-label={c.searchService} />
          {categories.length > 0 ? (
            <select value={categoryId ?? "ALL"} onChange={(event) => navigate({ category: event.target.value })} aria-label={c.category}>
              <option value="ALL">{ar ? "كل الفئات" : "Toutes les catégories"}</option>
              {categories.map((category) => (
                <optgroup key={category.id} label={category.title}>
                  <option value={category.id}>{ar ? `${category.title} (الكل)` : `${category.title} (tout)`}</option>
                  {category.children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.title}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          ) : null}
          <select value={status} onChange={(event) => navigate({ status: event.target.value })} aria-label={c.state}>
            <option value="ALL">{c.allStatuses}</option>
            <option value="DRAFT">{c.drafts}</option>
            <option value="IN_REVIEW">{c.inReview}</option>
            <option value="PUBLISHED">{c.published}</option>
          </select>
          <select value={complete} onChange={(event) => navigate({ completeness: event.target.value })} aria-label={c.completeness}>
            <option value="ALL">{ar ? "كل النصوص" : "Tous les textes"}</option>
            <option value="FULL">{ar ? "نصوص مكتملة" : "Textes complets"}</option>
            <option value="PARTIAL">{ar ? "نصوص ناقصة" : "Textes à compléter"}</option>
          </select>
          <button type="submit" className="client-ghost-link">
            {ar ? "بحث" : "Rechercher"}
          </button>
          {filtered ? (
            <button
              type="button"
              className="client-text-link"
              onClick={() => {
                setQuery("");
                navigate({ q: null, status: null, language: null, completeness: null, validation: null, category: null });
              }}
            >
              {c.resetFilters}
            </button>
          ) : null}
        </form>
        {services.length === 0 ? (
          <p className="client-access-note">{filtered ? (ar ? "لا توجد خدمة لهذه التصفية." : "Aucun service pour ce filtre.") : c.emptyServices}</p>
        ) : (
          <div className="client-table-wrap" role="region" aria-label={c.filterServices} tabIndex={0}>
            <table className="client-space-table">
              <thead>
                <tr>
                  <th>{c.serviceKind}</th>
                  <th>{c.category}</th>
                  <th>{c.languages}</th>
                  <th>{c.state}</th>
                  <th>
                    <span className="sr-only">{c.next}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {services.map((item) => (
                  <tr key={item.id} data-selected={selectedId === item.id ? "true" : undefined}>
                    <td>
                      <strong>{item.title}</strong>
                      {completeness(item) < 100 ? <small className="ws-cell-note">{ar ? "نصوص ناقصة" : "Textes à compléter"}</small> : null}
                    </td>
                    <td>
                      {item.category ?? (ar ? "بدون فئة" : "Sans catégorie")}
                      {item.subcategory ? <small className="ws-cell-note">{item.subcategory}</small> : null}
                    </td>
                    <td>
                      <LanguageMarks item={item} />
                    </td>
                    <td>
                      <StatusChip status={item.status} locale={locale} />
                    </td>
                    <td>
                      <Link href={item.href} className="client-ghost-link" aria-label={`${ar ? "فتح" : "Ouvrir"} — ${item.title}`}>
                        {ar ? "فتح" : "Ouvrir"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pageCount > 1 ? (
          <nav className="workspace-pager" aria-label={c.page}>
            <span>{ar ? `الصفحة ${safePage} من ${pageCount}` : `Page ${safePage} sur ${pageCount}`}</span>
            {safePage > 1 ? (
              <button type="button" onClick={() => navigate({ page: String(safePage - 1) })}>
                {ar ? "السابق" : "Précédent"}
              </button>
            ) : null}
            {safePage < pageCount ? (
              <button type="button" onClick={() => navigate({ page: String(safePage + 1) })}>
                {ar ? "التالي" : "Suivant"}
              </button>
            ) : null}
          </nav>
        ) : null}
        <p className="client-access-note">{c.clientsNote}</p>
      </section>
      <WorkspaceDisclosure
        id="library-categories"
        Icon={FolderTree}
        tone="peach"
        title={ar ? "الفئات" : "Catégories"}
        detail={ar ? "ترتيب خدماتكم: فئة، ثم فئة فرعية." : "Pour ranger vos services : une catégorie, puis une sous-catégorie."}
        open={categories.length === 0}
      >
        <div className="ws-pair">
          <section>
            <h3>{c.createCategory}</h3>
            <FranchiseCategoryCreateForm locale={locale} libraryId={libraryId} franchiseId={franchiseId} organizationId={organizationId} commandIdentity={commandIdentity} />
          </section>
          <section>
            <h3>{c.createSubcategory}</h3>
            <FranchiseSubcategoryCreateForm
              locale={locale}
              libraryId={libraryId}
              franchiseId={franchiseId}
              organizationId={organizationId}
              commandIdentity={commandIdentity}
              categories={categories}
            />
          </section>
        </div>
      </WorkspaceDisclosure>
    </>
  );
}
