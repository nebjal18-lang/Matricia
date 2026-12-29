import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { demoRegionalIds } from "@/app/[locale]/connexion/demo-regional-ensure";
import { listAllDemoRegionalActors } from "@/app/[locale]/connexion/demo-regional-directory";
import { demoClientCases, demoComplianceCases } from "./demo-overlay";
import { isDemoOnlyRecordId } from "./demo-records";

function demoMode(on: boolean) {
  vi.stubEnv("MATRICIA_DEMO_ACCESS_ENABLED", on ? "true" : "false");
  vi.stubEnv("APP_ENV", "development");
}

describe("example records of the demo mode", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("gives every example compliance file a well-formed identifier", () => {
    demoMode(true);
    const ids = [...demoClientCases(), ...demoComplianceCases()].map((item) => item.id);
    expect(ids.length).toBeGreaterThan(20);
    for (const id of ids) expect(z.string().uuid().safeParse(id).success, id).toBe(true);
    expect(isDemoOnlyRecordId(demoClientCases().at(-1)!.id)).toBe(true);
  });

  it("recognises example companies and users, and nothing else", () => {
    demoMode(true);
    const ids = demoRegionalIds(listAllDemoRegionalActors()[0]!);
    expect(isDemoOnlyRecordId(ids.organizationId)).toBe(true);
    expect(isDemoOnlyRecordId(ids.userIdSeed)).toBe(true);
    expect(isDemoOnlyRecordId("3f8a1c2e-9b4d-4e6a-8c1f-2a7b5d9e0f13")).toBe(false);
  });

  it("recognises nothing when the demo mode is off", () => {
    demoMode(false);
    expect(isDemoOnlyRecordId(demoRegionalIds(listAllDemoRegionalActors()[0]!).organizationId)).toBe(false);
  });
});
