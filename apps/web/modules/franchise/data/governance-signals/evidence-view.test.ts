import { describe,expect,it } from "vitest";
import { evidenceLines } from "./evidence-view";

const mission = "1a15326e-0922-5783-aef8-7b6682df7010";

describe("evidenceLines", () => {
  it("writes recorded facts in words, references last", () => {
    const lines = evidenceLines({ missionId: mission, status: "ACTIVE", createdAt: "2026-12-01T10:00:00Z", blockingConditionCount: 2, providerIds: [mission] }, "fr");
    expect(lines.map((line) => line.label)).toEqual(["État", "Créé le", "Conditions bloquantes", "Mission", "Professionnels proposés"]);
    expect(lines[1]).toMatchObject({ kind: "text", value: expect.stringContaining("2026") });
    expect(lines[2]).toMatchObject({ value: "2" });
    expect(lines[3]).toMatchObject({ kind: "references", values: [mission] });
    expect(JSON.stringify(lines)).not.toContain("ACTIVE");
  });

  it("speaks Arabic and never shows an unknown machine name as is", () => {
    expect(evidenceLines({ reason: "سبب", newMachineField: "SOME_CODE" }, "ar")).toEqual([
      { key: "reason", label: "السبب", kind: "text", value: "سبب" },
      { key: "newMachineField", label: "New machine field", kind: "text", value: "Some code" },
    ]);
  });
});
