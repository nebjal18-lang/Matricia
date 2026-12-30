"use client";

import { useState, type ReactNode } from "react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

const PAGE_SIZE = 20;

/** What page `wanted` shows. A filter can shorten the list while a later page is open: the last page is shown then. */
export function pageWindow(total: number, wanted: number, pageSize = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, wanted), pageCount);
  const start = (page - 1) * pageSize;
  return { page, pageCount, start, end: Math.min(total, start + pageSize) };
}

function usePages(items: ReactNode[], pageSize: number) {
  const [wanted, setPage] = useState(1);
  const { page, pageCount, start, end } = pageWindow(items.length, wanted, pageSize);
  return { page, pageCount, setPage, start, visible: items.slice(start, end) };
}

function Pager({ locale, label, page, pageCount, start, shown, total, setPage }: {
  locale: Locale; label: string; page: number; pageCount: number; start: number; shown: number; total: number; setPage: (page: number) => void;
}) {
  // One page needs no pager.
  if (pageCount <= 1) return null;
  const ar = locale === "ar";
  return (
    <nav className="workspace-pager" aria-label={ar ? `صفحات: ${label}` : `Pages : ${label}`}>
      <button type="button" className="client-ghost-link" disabled={page === 1} onClick={() => setPage(page - 1)}>{ar ? "السابق" : "Précédent"}</button>
      <p role="status">
        {ar ? "صفحة" : "Page"} <bdi>{page}</bdi> {ar ? "من" : "sur"} <bdi>{pageCount}</bdi>
        <small><bdi>{start + 1}–{start + shown}</bdi> {ar ? "من" : "sur"} <bdi>{total}</bdi></small>
      </p>
      <button type="button" className="client-ghost-link" disabled={page === pageCount} onClick={() => setPage(page + 1)}>{ar ? "التالي" : "Suivant"}</button>
    </nav>
  );
}

/** A long table shown page by page. `rows` are ready-made `<tr>` elements, so a server page can pass them as is. */
export function PagedTable({ locale, label, head, rows, className = "client-space-table", pageSize = PAGE_SIZE }: {
  locale: Locale; label: string; head: ReactNode; rows: ReactNode[]; className?: string; pageSize?: number;
}) {
  const pages = usePages(rows, pageSize);
  return (
    <>
      <div className="client-table-wrap" role="region" tabIndex={0} aria-label={label}>
        <table className={className}>
          {head}
          <tbody>{pages.visible}</tbody>
        </table>
      </div>
      <Pager locale={locale} label={label} {...pages} shown={pages.visible.length} total={rows.length} />
    </>
  );
}

/** A long list or grid of cards shown page by page. `items` are ready-made elements (`<li>` for a list). */
export function PagedList({ locale, label, items, className, as: Tag = "ul", pageSize = PAGE_SIZE }: {
  locale: Locale; label: string; items: ReactNode[]; className?: string; as?: "ul" | "ol" | "div"; pageSize?: number;
}) {
  const pages = usePages(items, pageSize);
  return (
    <>
      <Tag className={className}>{pages.visible}</Tag>
      <Pager locale={locale} label={label} {...pages} shown={pages.visible.length} total={items.length} />
    </>
  );
}
