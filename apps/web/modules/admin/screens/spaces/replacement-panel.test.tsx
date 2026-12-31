import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
vi.mock("./replacement-actions", () => ({ proposeReplacement: vi.fn(), activateReplacement: vi.fn() }));
import type { Replacement } from "@/modules/admin/data/spaces/replacement";
import { ReplacementPanel } from "./replacement-panel";

const id = "11111111-1111-4111-8111-111111111111";
const base: Replacement = { id, status: "OPEN", rowVersion: 1, originalCostMinor: "120000", proposedCostMinor: null, currency: "MAD", appealClosed: true, appealDueAt: null, candidates: [], quotes: [], missions: [] };
const render = (over: Partial<Replacement>, locale: "fr" | "ar" = "fr") => renderToStaticMarkup(<ReplacementPanel locale={locale} caseId={id} commandKey={id} replacement={{ ...base, ...over }} />);

describe("replacing a provider after a confirmed non-conformity", () => {
  it.each(["fr", "ar"] as const)("offers the qualified candidates and asks for a price (%s)", (locale) => {
    const html = render({ candidates: [{ id, name: "Atelier Anfa" }] }, locale);
    expect(html).toContain("Atelier Anfa");
    expect(html).toContain('name="providerId"');
    expect(html).toContain('name="cost"');
    expect(html).not.toContain("FRAMEWORK_RATE<");
  });
  it("shows no form when nobody can take over", () => {
    const html = render({});
    expect(html).not.toContain("<form");
    expect(html).toContain("Aucun remplaçant disponible");
  });
  it("waits for the client when the replacement costs more", () => {
    const html = render({ status: "AWAITING_CLIENT_APPROVAL", proposedCostMinor: "150000" });
    expect(html).not.toContain("<form");
    expect(html).toContain("Le client doit accepter la différence");
    expect(html).toMatch(/1\.500,00\sMAD/u);
  });
  it("finishes only once the appeal period is over and the new mission exists", () => {
    const mission = { id, contractId: id, createdAt: "2026-12-01T10:00:00Z" };
    expect(render({ status: "APPROVED", appealClosed: false, missions: [mission] })).not.toContain("<form");
    expect(render({ status: "APPROVED" })).not.toContain("<form");
    expect(render({ status: "APPROVED", missions: [mission] })).toContain('name="missionId"');
  });
});
