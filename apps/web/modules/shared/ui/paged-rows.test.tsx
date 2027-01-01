import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it } from "vitest";
import { pageNumber,pageWindow } from "@/modules/shared/lib/page-window";
import { LinkPagedTable } from "./link-paged-table";
import { PagedList,PagedTable } from "./paged-rows";

const rows = (count: number) => Array.from({ length: count }, (_, index) => <tr key={index}><td>Dossier {index + 1}</td></tr>);
const count = (html: string, tag: string) => html.split(`<${tag}>`).length - 1;

describe("LinkPagedTable", () => {
  const table = (page: number, total = 45) => renderToStaticMarkup(
    <LinkPagedTable locale="fr" label="Devis" head={<thead><tr><th>Devis</th></tr></thead>} items={Array.from({ length: total }, (_, index) => index + 1)} page={page} href={(next) => `/fr/devis?page=${next}`} row={(item) => <tr key={item}><td>Dossier {item}</td></tr>} />,
  );

  it("builds the open page only, whatever the length of the list", () => {
    expect(count(table(1, 3000), "td")).toBe(20);
    expect(table(3)).toContain("Dossier 45");
    expect(count(table(3), "td")).toBe(5);
  });

  it("links to the neighbours, and to nothing past the ends", () => {
    expect(table(1)).toContain('href="/fr/devis?page=2"');
    expect(table(1)).not.toContain('rel="prev"');
    expect(table(99)).toContain('href="/fr/devis?page=2"');
    expect(table(99)).not.toContain('rel="next"');
    expect(table(1, 20)).not.toContain("workspace-pager");
  });

  it("reads a page number from an address without trusting it", () => {
    expect(["3", "0", "-1", "1e9", "abc", undefined, ["4", "5"]].map((value) => pageNumber(value))).toEqual([3, 1, 1, 1, 1, 1, 4]);
  });
});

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
