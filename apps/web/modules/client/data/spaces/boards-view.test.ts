import { describe, expect, it } from "vitest";
import { buildMissionsView } from "./missions-view";
import { buildRequestRow, requestCompareHref } from "./requests-view";

type Mission = Parameters<typeof buildMissionsView>[0]["missions"][number];

const request = (id: string, status: Parameters<typeof buildRequestRow>[0]["status"], quoteCount = 0) =>
  buildRequestRow({ id, status, quoteCount, description: "Marque : identité visuelle.", createdAt: "2026-12-03T10:00:00Z" }, { locale: "fr", query: "?organizationId=o", statusLabel: status });

describe("client request rows", () => {
  it.each([
    ["DRAFT", 0, "Compléter la demande", "complete"],
    ["INFORMATION_REQUIRED", 0, "Compléter la demande", "complete"],
    ["RFQ_OPEN", 0, "Attendre les offres", null],
    ["RFQ_OPEN", 2, "Comparer les offres", "compare"],
    ["QUOTES_RECEIVED", 3, "Comparer les offres", "compare"],
    ["CONTRACT_PENDING", 3, "Finaliser le contrat", null],
    ["CONTRACTED", 1, "Suivre le projet", null],
    ["CANCELLED", 1, "Aucune action", null],
  ] as const)("announces the real next step of %s with %i offer(s)", (status, quotes, next, todo) => {
    expect(request("r", status, quotes)).toMatchObject({ title: "Marque", detail: "Identité visuelle.", next, todo });
  });

  it("opens the comparison of the first request that has offers, not of the first row", () => {
    const rows = [request("draft", "DRAFT"), request("signed", "CONTRACTED", 1), request("offers", "QUOTES_RECEIVED", 3)];
    expect(requestCompareHref(rows, "fr", "?organizationId=o")).toBe("/fr/client/demandes/offers/offres?organizationId=o");
    expect(requestCompareHref(rows.slice(0, 2), "fr", "")).toBeNull();
  });
});

const mission = (id: string, patch: Partial<Mission> = {}): Mission => ({
  id, title: `Projet ${id}.`, contractId: "c", contractVersionId: `v-${id}`, status: "ACTIVE", startedAt: "2026-10-01T00:00:00Z", completedAt: null,
  contractSnapshot: { version: 2 } as Mission["contractSnapshot"], milestones: [], deliverables: [], ...patch,
});
const milestone = (id: string, status: string, patch = {}) => ({ id, key: id, title: id, status, dueAt: null, rowVersion: 1, ...patch });
const deliverable = (id: string, status: string, milestoneId: string | null, patch = {}) => ({ id, milestoneId, key: id, label: id, status, currentVersion: 1, proofScanStatus: "CLEAN" as const, criteria: [], ...patch });
const view = (missions: Mission[], options: Partial<Parameters<typeof buildMissionsView>[0]> = {}) => buildMissionsView({ missions, amendments: [], locale: "fr", query: "?organizationId=o", ...options });

describe("client missions view", () => {
  const active = mission("b", {
    milestones: [milestone("m1", "ACCEPTED"), milestone("m2", "SUBMITTED", { dueAt: "2026-12-29T10:00:00Z" }), milestone("m3", "PENDING")],
    deliverables: [deliverable("d2", "SUBMITTED", "m2"), deliverable("d3", "PENDING", "m3")],
  });
  const closed = mission("a", { status: "COMPLETED", milestones: [milestone("x", "ACCEPTED")] });

  it("asks once per review and never for work that was not submitted", () => {
    expect(view([active]).validations.map((item) => [item.kind, item.id])).toEqual([["deliverable", "d2"]]);
  });

  it("keeps a submitted milestone without deliverable, a pending amendment, and ignores retired work", () => {
    const retired = mission("r", { milestones: [milestone("old", "SUBMITTED", { retired: true }), milestone("solo", "SUBMITTED")] });
    const result = view([retired], { amendments: [{ id: "am", status: "PENDING_SIGNATURE", reason: "Délai" }, { id: "done", status: "ACTIVE" }] });
    expect(result.validations.map((item) => item.id)).toEqual(["solo", "am"]);
    expect(result.steps.map((step) => step.id)).toEqual(["solo"]);
  });

  it("follows the first open project, or the chosen one when it belongs to the list", () => {
    expect(view([closed, active]).projects.map((project) => project.selected)).toEqual([false, true]);
    expect(view([closed, active], { selectedId: "a" }).projects.map((project) => project.selected)).toEqual([true, false]);
    expect(view([closed, active], { selectedId: "unknown" }).projects[1]).toMatchObject({ selected: true, title: "Projet b", href: "/fr/client/missions?organizationId=o&projet=b" });
  });

  it("derives the journey and the steps from real states", () => {
    expect(view([active]).journey.map((step) => step.state)).toEqual(["done", "done", "done", "done", "current", "upcoming"]);
    expect(view([closed]).journey.every((step) => step.state === "done")).toBe(true);
    expect(view([mission("n", { startedAt: null })]).journey[3]).toEqual({ id: "mission", state: "current" });
    expect(view([active]).steps.map((step) => step.state)).toEqual(["done", "current", "upcoming"]);
  });

  it("links the decision to its review page with its due date and following step", () => {
    expect(view([active]).decision).toEqual({ title: "m2", count: 1, due: "29 déc. 2026", next: "m3", href: "/fr/client/missions/b/jalons?organizationId=o" });
    expect(view([closed]).decision).toBeNull();
  });

  it("counts the validations it does not list", () => {
    const many = mission("many", { deliverables: Array.from({ length: 6 }, (_, index) => deliverable(`d${index}`, "SUBMITTED", null)) });
    expect(view([many])).toMatchObject({ moreValidations: 2 });
    expect(view([]).projects).toEqual([]);
  });
});
