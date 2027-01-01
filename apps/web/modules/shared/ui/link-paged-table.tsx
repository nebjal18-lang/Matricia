import Link from "@/modules/shared/ui/intent-link";
import type { ReactNode } from "react";
import { PAGE_SIZE,pageWindow } from "@/modules/shared/lib/page-window";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

/**
 * A long table of which only the open page is built and sent. The page number is in the address, so a page can be
 * shared, reloaded and reached with the back button. Use it when the list can hold hundreds of rows; `PagedTable`
 * builds every row and suits short lists.
 */
export function LinkPagedTable<Row>({ locale, label, head, items, page: wanted, href, row, className = "client-space-table", pageSize = PAGE_SIZE }: {
  locale: Locale; label: string; head: ReactNode; items: readonly Row[]; page: number; href: (page: number) => string; row: (item: Row) => ReactNode; className?: string; pageSize?: number;
}) {
  const { page, pageCount, start, end } = pageWindow(items.length, wanted, pageSize);
  const ar = locale === "ar";
  const previous = ar ? "السابق" : "Précédent", next = ar ? "التالي" : "Suivant";
  return (
    <>
      <div className="client-table-wrap" role="region" tabIndex={0} aria-label={label}>
        <table className={className}>
          {head}
          <tbody>{items.slice(start, end).map(row)}</tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <nav className="workspace-pager" aria-label={ar ? `صفحات: ${label}` : `Pages : ${label}`}>
          {page > 1 ? <Link scroll={false} href={href(page - 1)} rel="prev">{previous}</Link> : <span aria-disabled="true">{previous}</span>}
          <p role="status">
            {ar ? "صفحة" : "Page"} <bdi>{page}</bdi> {ar ? "من" : "sur"} <bdi>{pageCount}</bdi>
            <small><bdi>{start + 1}–{end}</bdi> {ar ? "من" : "sur"} <bdi>{items.length}</bdi></small>
          </p>
          {page < pageCount ? <Link scroll={false} href={href(page + 1)} rel="next">{next}</Link> : <span aria-disabled="true">{next}</span>}
        </nav>
      ) : null}
    </>
  );
}
