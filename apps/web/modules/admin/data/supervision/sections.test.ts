import { describe,expect,it,vi } from "vitest";
import { buildDemoSupervisionDashboard } from "@/modules/admin/data/spaces/demo-supervision";
import { buildSpaceHubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import * as rows from "@/modules/admin/data/spaces/parcours-space-rows";
import type { AdminSpaceId } from "@/modules/admin/data/spaces/admin-nav";
import { guardUnreadSections,SPACE_LIST_SECTIONS,SUPERVISION_SECTIONS } from "./sections";

vi.mock("server-only", () => ({}));

type Mapper = (locale: "fr", query: string, dash: ReturnType<typeof buildDemoSupervisionDashboard>, demoFilm: boolean) => unknown[];
const mappers: Partial<Record<AdminSpaceId, Mapper>> = {
  diagnostics: rows.mapDiagnosticsRows, demandes: rows.mapDemandesRows, matching: rows.mapMatchingRows, devis: rows.mapDevisRows,
  contrats: rows.mapContratsRows, avenants: rows.mapAvenantsRows, missions: rows.mapMissionsRows, jalons: rows.mapJalonsRows,
  documents: rows.mapDocumentsRows, messagerie: rows.mapMessagerieRows,
};

describe("supervision sections", () => {
  it.each(Object.keys(SPACE_LIST_SECTIONS) as AdminSpaceId[])("%s shows the same rows and figures from its own sections as from everything", (space) => {
    // Real rows: the demonstration film links its few dozen rows itself and is never read by sections.
    const everything = { ...buildDemoSupervisionDashboard(), demoCatalogue: undefined };
    const only = guardUnreadSections(everything, SPACE_LIST_SECTIONS[space] ?? []);
    const mapper = mappers[space];
    expect(mapper, space).toBeTypeOf("function");
    const list = mapper!("fr", "", only, false);
    expect(list).toEqual(mapper!("fr", "", everything, false));
    expect(buildSpaceHubMetrics(space, only, "fr", list as never)).toEqual(buildSpaceHubMetrics(space, everything, "fr", list as never));
  });

  it("names the section instead of showing an empty list when a page reads what it did not ask for", () => {
    const only = guardUnreadSections(buildDemoSupervisionDashboard(), ["quotes"]);
    expect(() => only.requests).toThrow("requests");
    expect(only.quotes.length).toBeGreaterThan(0);
    vi.stubEnv("NODE_ENV", "production");
    const report = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(guardUnreadSections({ ...buildDemoSupervisionDashboard(), requests: [] }, ["quotes"]).requests).toEqual([]);
    expect(report).toHaveBeenCalledOnce();
    vi.unstubAllEnvs();
  });

  it("only asks for sections that exist", () => {
    for (const sections of Object.values(SPACE_LIST_SECTIONS)) for (const section of sections) expect(SUPERVISION_SECTIONS).toContain(section);
  });
});
