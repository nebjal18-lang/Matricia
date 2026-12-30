import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PagedList, PagedTable, pageWindow } from "./paged-rows";

const rows = (count: number) => Array.from({ length: count }, (_, index) => <tr key={index}><td>Dossier {index + 1}</td></tr>);
const count = (html: string, tag: string) => html.split(`<${tag}>`).length - 1;

describe("pageWindow", () => {
  it("covers every row once, whatever the length", () => {
    expect(pageWindow(45, 1)).toEqual({ page: 1, pageCount: 3, start: 0, end: 20 });
    expect(pageWindow(45, 3)).toEqual({ page: 3, pageCount: 3, start: 40, end: 45 });
    expect(pageWindow(40, 2)).toEqual({ page: 2, pageCount: 2, start: 20, end: 40 });
    expect(pageWindow(0, 1)).toEqual({ page: 1, pageCount: 1, start: 0, end: 0 });
  });

  it("comes back to the last page when the list gets shorter", () => {
    expect(pageWindow(4, 3)).toEqual({ page: 1, pageCount: 1, start: 0, end: 4 });
  });
});

describe("PagedTable", () => {
  it("shows a short table whole, without a pager", () => {
    const html = renderToStaticMarkup(<PagedTable locale="fr" label="Dossiers" head={null} rows={rows(3)} />);
    expect(count(html, "tr")).toBe(3);
    expect(html).not.toContain("<nav");
  });

  it("opens a long table on its first page and says where the reader is", () => {
    const html = renderToStaticMarkup(<PagedTable locale="fr" label="Dossiers" head={null} rows={rows(45)} />);
    expect(count(html, "tr")).toBe(20);
    expect(html).toContain("1–20");
    expect(html).toContain('aria-label="Pages : Dossiers"');
  });
});

describe("PagedList", () => {
  it("names its pager in Arabic", () => {
    const html = renderToStaticMarkup(<PagedList locale="ar" label="الملفات" items={Array.from({ length: 21 }, (_, index) => <li key={index}>{index}</li>)} />);
    expect(count(html, "li")).toBe(20);
    expect(html).toContain("صفحات: الملفات");
    expect(html).toContain("التالي");
  });
});
