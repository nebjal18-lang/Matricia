import { renderToStaticMarkup } from "react-dom/server";
import { describe,expect,it } from "vitest";
import { onlyFranchise,type AdminGovernanceDashboard } from "@/modules/admin/data/governance-disputes/model";
import { RecordControlsPicker } from "./record-controls-picker";

const texts = { title: "Contrôler une franchise", detail: "Choisissez.", label: "Franchise", choose: "Choisir une franchise", submit: "Ouvrir ses contrôles" };
const options = [{ id: "b", name: "Rabat" }, { id: "a", name: "Agadir" }];

describe("controls opened for one record at a time", () => {
  it("proposes every record in order, chooses none, and keeps the filters", () => {
    const html = renderToStaticMarkup(<RecordControlsPicker locale="fr" action="/fr/administration/franchises" query="?demo=0&vue=ACTIVE&franchise=zzz" param="franchise" options={options} {...texts} />);
    expect(html.indexOf("Agadir")).toBeLessThan(html.indexOf("Rabat"));
    expect(html).toContain('<option value="" disabled="" selected="">Choisir une franchise</option>');
    expect(html).toContain('type="hidden" name="vue" value="ACTIVE"');
    expect(html).not.toContain('type="hidden" name="franchise"');
  });

  it("shows nothing when there is nothing to control", () => {
    expect(renderToStaticMarkup(<RecordControlsPicker locale="fr" action="/x" query="" param="franchise" options={[]} {...texts} />)).toBe("");
  });

  it("keeps only the mandate, approvals and books of the chosen franchise", () => {
    const dashboard = { franchise: { franchises: [{ id: "a" }, { id: "b" }], approvals: [{ franchiseId: "a" }, { franchiseId: "b" }], books: [{ franchiseId: "b" }, { franchiseId: null }] }, disputes: [{ id: "d" }] } as unknown as AdminGovernanceDashboard;
    const one = onlyFranchise(dashboard, "b");
    expect([one.franchise?.franchises.length, one.franchise?.approvals.length, one.franchise?.books.length, one.disputes.length]).toEqual([1, 1, 1, 0]);
  });
});
