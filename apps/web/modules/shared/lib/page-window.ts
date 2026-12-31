export const PAGE_SIZE = 20;

/** What page `wanted` shows. A filter can shorten the list while a later page is open: the last page is shown then. */
export function pageWindow(total: number, wanted: number, pageSize = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, wanted), pageCount);
  const start = (page - 1) * pageSize;
  return { page, pageCount, start, end: Math.min(total, start + pageSize) };
}

/** The page number written in an address; anything else means the first page. */
export function pageNumber(value: string | string[] | null | undefined): number {
  const first = Array.isArray(value) ? value[0] : value;
  return first && /^[1-9]\d{0,5}$/u.test(first) ? Number(first) : 1;
}
