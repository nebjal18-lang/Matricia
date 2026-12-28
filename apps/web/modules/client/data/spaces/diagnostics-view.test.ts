import { describe, expect, it } from "vitest";
import { openFindings, scoreLabel, toDiagnosticPriorities } from "./diagnostics-view";

type Detail = Parameters<typeof toDiagnosticPriorities>[0];
const finding = (id: string, over: Partial<Detail["anomalies"][number]> = {}): Detail["anomalies"][number] => ({ id, code: "X", severity: "WARNING", blocking: false, status: "OPEN", titleFr: `Constat ${id}`, titleAr: `ملاحظة ${id}`, explanation: { metadata: { client_text_fr: `Texte ${id}`, client_text_ar: `نص ${id}` } }, ruleSnapshot: {}, ...over });
const recommendation = (id: string, anomalyId: string | null, priority: number | null): Detail["recommendations"][number] => ({ id, anomalyId, key: "R", priority, titleFr: `Action ${id}`, titleAr: `إجراء ${id}`, textFr: `Raison ${id}`, textAr: `سبب ${id}`, solutionLevel: null, serviceId: null, ruleSnapshot: {} });
const opportunity = (id: string, over: Partial<Detail["opportunities"][number]>) => ({ id, status: "DETECTED", anomalyId: null, recommendationId: null, serviceRequestId: null, ...over }) as Detail["opportunities"][number];
const query = "?organizationId=own";

describe("diagnostic priorities", () => {
  it("ranks by published priority, then by severity, without information or closed findings", () => {
    const detail: Detail = { id: "run", anomalies: [finding("a"), finding("b"), finding("c", { severity: "CRITICAL" }), finding("info", { severity: "INFO" }), finding("done", { status: "RESOLVED" }), finding("ignored", { status: "IGNORED" })], recommendations: [recommendation("r1", "b", 80)], opportunities: [] };
    expect(toDiagnosticPriorities(detail, "fr", query).map((item) => item.id)).toEqual(["b", "c", "a"]);
    expect(openFindings(detail)).toHaveLength(3);
  });

  it("keeps a recommendation without finding and never invents a missing text", () => {
    const [free, bare] = toDiagnosticPriorities({ id: "run", anomalies: [finding("a", { explanation: {} })], recommendations: [recommendation("r", null, 10)], opportunities: [] }, "ar", query);
    expect(free).toMatchObject({ id: "r", title: "إجراء r", finding: null, severity: null, action: null, why: "سبب r" });
    expect(bare).toMatchObject({ id: "a", finding: null, action: null, why: null, cta: "plan" });
  });

  it("opens the plan, the need or the existing request, always in the selected organization", () => {
    const detail: Detail = {
      id: "run", anomalies: [finding("a"), finding("b"), finding("c"), finding("d")], recommendations: [recommendation("r1", "a", 90), recommendation("r2", "b", 80), recommendation("r3", "c", 70), recommendation("r4", "d", 60)],
      opportunities: [opportunity("o1", { recommendationId: "r1" }), opportunity("o2", { anomalyId: "b", status: "CONVERTED", serviceRequestId: "request" }), opportunity("o3", { anomalyId: "c", status: "CLOSED" })],
    };
    const rows = toDiagnosticPriorities(detail, "fr", query);
    expect(rows.map((item) => item.cta)).toEqual(["need", "request", "plan", "plan"]);
    expect(rows[0]!.href).toContain("/fr/client/diagnostics/besoin?organizationId=own&runId=run&priority=Constat");
    expect(rows[1]!.href).toBe("/fr/client/demandes/request?organizationId=own");
    expect(rows[2]!.href).toBe("/fr/client/diagnostics/run?organizationId=own&anomalyId=c");
  });

  it("drops only the useless zeros of a score", () => {
    expect([scoreLabel("72.00", "fr"), scoreLabel("48.50", "fr"), scoreLabel("48.25", "fr")]).toEqual(["72", "48,5", "48,25"]);
  });
});
